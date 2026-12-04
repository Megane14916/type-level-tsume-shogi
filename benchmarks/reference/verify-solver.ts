#!/usr/bin/env node
/**
 * 詰将棋ソルバーの外部エンジン比較検証（Phase 6-A 改訂版: Section 2.5 & Section 5）
 *
 * `run.ts` と同一の `validateSolveAnswerSchema` および `evaluateBenchmarkResult` を使用し、
 * 初期状態は常に `limit-or-unverified`（未検証）として、すべての必須条件を満たした場合のみ `match` とする。
 */

import fs from "node:fs";
import path from "node:path";

import {
  EngineTimeoutError,
  getEngineInfo,
  validateSolutionExternal,
  verifyTsumeExternal,
} from "./adapter.ts";
import { isCompilerLimitError } from "../scripts/diagnostics.ts";
import {
  evaluateBenchmarkResult,
  validateSolveAnswerSchema,
} from "../scripts/evaluator.ts";
import {
  extractEvaluatedType,
  generateExtractWrapperSource,
  REPO_ROOT,
} from "../scripts/tsc-runner.ts";
import {
  DEFAULT_ALGORITHM,
  isSupportedAlgorithm,
  SUPPORTED_ALGORITHMS,
  type AlgorithmName,
  type DatasetProblem,
  type ExternalVerificationResult,
  type RuleExpectedOutcome,
  type RulesMode,
  type SearchConfig,
  type StageExecutionResult,
} from "../scripts/types.ts";

function parseArgs(argv: string[]) {
  let datasetPath = path.join(REPO_ROOT, "benchmarks", "datasets", "smoke.json");
  let outPath = path.join(REPO_ROOT, "benchmarks", "results", "verify-solver.json");
  let algorithm: AlgorithmName = DEFAULT_ALGORITHM;
  let rules: RulesMode | "both" = "both";
  let maxDepth = 7;
  let maxNodes = 500;
  let timeoutMs = 45_000;
  let limit: number | null = null;
  let variations = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dataset") datasetPath = path.resolve(argv[++i]);
    else if (a === "--out") outPath = path.resolve(argv[++i]);
    else if (a === "--algorithm") {
      const val = argv[++i];
      if (!val || !isSupportedAlgorithm(val)) {
        console.error(
          `[verify:solver] ERROR: Unsupported algorithm '${val ?? ""}'. Supported algorithms: ${SUPPORTED_ALGORITHMS.join(", ")}`,
        );
        process.exit(1);
      }
      algorithm = val;
    } else if (a === "--rules") rules = argv[++i] as RulesMode | "both";
    else if (a === "--max-depth") maxDepth = Number(argv[++i]);
    else if (a === "--max-nodes") maxNodes = Number(argv[++i]);
    else if (a === "--timeout") timeoutMs = Number(argv[++i]);
    else if (a === "--limit") limit = Number(argv[++i]);
    else if (a === "--variations") variations = true;
  }
  return { datasetPath, outPath, algorithm, rules, maxDepth, maxNodes, timeoutMs, limit, variations };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const engineInfo = getEngineInfo();
  let problems = JSON.parse(fs.readFileSync(opts.datasetPath, "utf8")) as DatasetProblem[];
  if (opts.limit !== null) {
    problems = problems.slice(0, opts.limit);
  }

  const ruleModes: RulesMode[] =
    opts.rules === "both" ? ["all-defenses", "tsume"] : [opts.rules];

  const genDir = path.join(REPO_ROOT, "benchmarks", "generated", `verify-solver-${process.pid}`);
  fs.mkdirSync(genDir, { recursive: true });
  const srcImport = path.join(REPO_ROOT, "src").replace(/\\/g, "/");

  const records: Array<Record<string, unknown>> = [];
  let matched = 0;
  let mismatched = 0;
  let limitedOrUnverified = 0;
  let errorOrUncomparable = 0;

  for (const rulesMode of ruleModes) {
    console.log(
      `[verify:solver] Verifying ${problems.length} problems in algorithm="${opts.algorithm}" rules="${rulesMode}" (maxDepth=${opts.maxDepth}, maxNodes=${opts.maxNodes}, variations=${opts.variations})...`,
    );

    const extExpectedList = verifyTsumeExternal(
      problems.map((p) => ({
        sfen: p.sfen,
        rules: rulesMode,
        fillDefenderHand: p.fillDefenderHand ?? true,
        maxDepth: opts.maxDepth,
        maxNodes: 200_000,
      })),
    );

    for (let i = 0; i < problems.length; i++) {
      const prob = problems[i];
      const ext = extExpectedList[i];
      const fillDef = prob.fillDefenderHand ?? true;
      const config: SearchConfig = {
        algorithm: opts.algorithm,
        rules: rulesMode,
        maxDepth: opts.maxDepth,
        maxNodes: opts.maxNodes,
        fillDefenderHand: fillDef,
        variations: opts.variations,
      };

      const tsFile = path.join(genDir, `${rulesMode}_${i}.ts`);
      const outDir = path.join(genDir, `out_${rulesMode}_${i}`);
      fs.writeFileSync(tsFile, generateExtractWrapperSource(prob.sfen, config, srcImport), "utf8");

      const extRes = await extractEvaluatedType(tsFile, outDir, opts.timeoutMs);

      const perfDummy: StageExecutionResult = {
        status: "success",
        exitCode: 0,
        signal: null,
        errorCodes: [],
        timedOut: false,
        outOfMemory: false,
        timeoutMs: opts.timeoutMs,
        elapsedMs: 0,
      };

      let extractionStage: StageExecutionResult;
      let actual = null;
      let schemaErrors: string[] = [];

      if (extRes.exec.timedOut) {
        extractionStage = {
          status: "timeout",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: true,
          outOfMemory: false,
          timeoutMs: opts.timeoutMs,
          elapsedMs: Math.round(extRes.exec.processTimeMs),
        };
      } else if (extRes.exec.outOfMemory) {
        extractionStage = {
          status: "out-of-memory",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: false,
          outOfMemory: true,
          timeoutMs: opts.timeoutMs,
          elapsedMs: Math.round(extRes.exec.processTimeMs),
        };
      } else if (extRes.exec.exitCode !== 0 || extRes.exec.errorCodes.length > 0) {
        extractionStage = {
          status: isCompilerLimitError(extRes.exec.errorCodes) ? "compiler-limit" : "compiler-error",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: false,
          outOfMemory: false,
          timeoutMs: opts.timeoutMs,
          elapsedMs: Math.round(extRes.exec.processTimeMs),
        };
      } else if (!extRes.ok) {
        extractionStage = {
          status: extRes.missingDts ? "missing-dts" : "parse-error",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: false,
          outOfMemory: false,
          timeoutMs: opts.timeoutMs,
          elapsedMs: Math.round(extRes.exec.processTimeMs),
          parseError: extRes.parseError,
        };
      } else {
        const schema = validateSolveAnswerSchema(extRes.value, {
          requireVariations: opts.variations,
          requireCompleteSolvedFields: true,
        });
        if (!schema.ok || !schema.answer) {
          schemaErrors = schema.errors;
          extractionStage = {
            status: "schema-error",
            exitCode: extRes.exec.exitCode,
            signal: extRes.exec.signal,
            errorCodes: extRes.exec.errorCodes,
            timedOut: false,
            outOfMemory: false,
            timeoutMs: opts.timeoutMs,
            elapsedMs: Math.round(extRes.exec.processTimeMs),
            schemaErrors: schema.errors,
          };
        } else {
          actual = schema.answer;
          extractionStage = {
            status: "success",
            exitCode: extRes.exec.exitCode,
            signal: extRes.exec.signal,
            errorCodes: extRes.exec.errorCodes,
            timedOut: false,
            outOfMemory: false,
            timeoutMs: opts.timeoutMs,
            elapsedMs: Math.round(extRes.exec.processTimeMs),
          };
        }
      }

      // Build expected outcome from external engine result
      let expected: RuleExpectedOutcome | null = null;
      if (ext && (ext.status === "solved" || ext.status === "no-mate") && ext.verification) {
        expected = {
          status: ext.status,
          fillDefenderHand: fillDef,
          effectiveSfen: ext.effectiveSfen,
          mateIn: ext.mateIn,
          firstMoves: ext.firstMoves,
          solution: ext.solution,
          verification: ext.verification,
        };
      }

      // Validate TS solved answer independently on cshogi
      let externalVerification: ExternalVerificationResult;
      if (!actual || actual.status !== "solved") {
        externalVerification = {
          status: "not-applicable",
          valid: null,
          checked: false,
          optimalityStatus: "not-applicable",
        };
      } else {
        try {
          const val = validateSolutionExternal({
            sfen: prob.sfen,
            answer: actual,
            fillDefenderHand: fillDef,
            rules: rulesMode,
          });
          const variationsValidation = val.variationsValidation
            ? {
                ...val.variationsValidation,
                unverifiedParts: Array.from(
                  new Set([
                    ...(val.variationsValidation.unverifiedParts ?? []),
                    "solutions/variations intermediate minimax optimality (forced mate / attacker-shortest / defender-longest) is not verified",
                  ]),
                ),
              }
            : null;
          externalVerification = {
            status: val.valid ? "verified" : "mismatch",
            valid: val.valid,
            checked: val.checked,
            optimalityStatus: val.optimalityStatus,
            optimalityUnverifiedReasons: val.optimalityUnverifiedReasons,
            variationsValidation,
            issues: val.issues,
            effectiveSfen: val.effectiveSfen,
          };
        } catch (err) {
          externalVerification = {
            status: err instanceof EngineTimeoutError ? "engine-timeout" : "engine-error",
            valid: null,
            checked: false,
            optimalityStatus: "unverified",
            error: err instanceof Error ? err.message : String(err),
          };
        }
      }

      // Unified evaluation (same logic as run.ts; initial state is NEVER match!)
      const evaluated = evaluateBenchmarkResult({
        performance: perfDummy,
        extraction: extractionStage,
        actual,
        expected,
        externalVerification,
        config,
      });

      const outcome = evaluated.solverVerifyOutcome;
      if (outcome === "match") {
        matched++;
      } else if (outcome === "mismatch") {
        mismatched++;
      } else {
        limitedOrUnverified++;
        if (
          extractionStage.status !== "success" ||
          externalVerification.status === "engine-error" ||
          externalVerification.status === "engine-timeout"
        ) {
          errorOrUncomparable++;
        }
      }

      records.push({
        id: prob.id,
        sfen: prob.sfen,
        rules: rulesMode,
        config,
        outcome,
        category: evaluated.category,
        failureStage: evaluated.failureStage,
        reason: evaluated.reason,
        schemaErrors,
        tsAnswer: actual,
        externalResult: ext,
        externalVerification,
        processTimeMs: extRes.exec.processTimeMs,
      });
    }
  }

  try {
    fs.rmSync(genDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }

  const report = {
    verifiedAt: new Date().toISOString(),
    algorithm: opts.algorithm,
    engine: engineInfo,
    dataset: path.relative(REPO_ROOT, opts.datasetPath),
    totalChecks: records.length,
    matched,
    mismatched,
    limitedOrUnverified,
    errorOrUncomparable,
    records,
  };

  fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
  fs.writeFileSync(opts.outPath, JSON.stringify(report, null, 2), "utf8");

  console.log(
    `[verify:solver] Done: matched=${matched}, mismatched=${mismatched}, limited/unverified=${limitedOrUnverified} (error/uncomparable=${errorOrUncomparable}, total=${records.length}). Saved -> ${opts.outPath}`,
  );

  if (mismatched > 0) {
    for (const r of records.filter((x) => x.outcome === "mismatch")) {
      console.error(`  MISMATCH ${String(r.id)} (${String(r.rules)}): ${String(r.reason)}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
