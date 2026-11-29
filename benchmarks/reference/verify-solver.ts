#!/usr/bin/env node
/**
 * 詰将棋ソルバーの外部エンジン比較検証（Phase 6-A Section 4.3 / 4.4 / 4.5）
 *
 * TypeScript 型レベルソルバー（Solve）の出力を cshogi（独立 AND/OR 検証器 & DfPn）と
 * 比較し、詰みの存在・不詰の証明・最短詰み手数・全最短初手・解答手順の合法性・
 * 連続王手・最終局面の詰み判定を検証する。
 */

import fs from "node:fs";
import path from "node:path";
import {
  getEngineInfo,
  validateSolutionsExternal,
  verifyTsumeExternal,
} from "./adapter.ts";
import {
  extractEvaluatedType,
  generateExtractWrapperSource,
  REPO_ROOT,
} from "../scripts/tsc-runner.ts";
import type {
  DatasetProblem,
  ExtractedSolveAnswer,
  RulesMode,
  SearchConfig,
} from "../scripts/types.ts";

function parseArgs(argv: string[]) {
  let datasetPath = path.join(REPO_ROOT, "benchmarks", "datasets", "smoke.json");
  let outPath = path.join(REPO_ROOT, "benchmarks", "results", "verify-solver.json");
  let rules: RulesMode | "both" = "both";
  let maxDepth = 7;
  let maxNodes = 500;
  let timeoutMs = 45_000;
  let limit: number | null = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dataset") datasetPath = path.resolve(argv[++i]);
    else if (a === "--out") outPath = path.resolve(argv[++i]);
    else if (a === "--rules") rules = argv[++i] as RulesMode | "both";
    else if (a === "--max-depth") maxDepth = Number(argv[++i]);
    else if (a === "--max-nodes") maxNodes = Number(argv[++i]);
    else if (a === "--timeout") timeoutMs = Number(argv[++i]);
    else if (a === "--limit") limit = Number(argv[++i]);
  }
  return { datasetPath, outPath, rules, maxDepth, maxNodes, timeoutMs, limit };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const engineInfo = getEngineInfo();
  let problems = JSON.parse(
    fs.readFileSync(opts.datasetPath, "utf8"),
  ) as DatasetProblem[];
  if (opts.limit !== null) {
    problems = problems.slice(0, opts.limit);
  }

  const ruleModes: RulesMode[] =
    opts.rules === "both" ? ["all-defenses", "tsume"] : [opts.rules];

  const genDir = path.join(REPO_ROOT, "benchmarks", "generated", "verify-solver");
  fs.mkdirSync(genDir, { recursive: true });
  const srcImport = path.join(REPO_ROOT, "src").replace(/\\/g, "/");

  const records: Array<Record<string, unknown>> = [];
  let matched = 0;
  let mismatched = 0;
  let limitedOrUnverified = 0;

  for (const rulesMode of ruleModes) {
    console.log(
      `[verify:solver] Verifying ${problems.length} problems in rules="${rulesMode}" (maxDepth=${opts.maxDepth}, maxNodes=${opts.maxNodes})...`,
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
      const config: SearchConfig = {
        rules: rulesMode,
        maxDepth: opts.maxDepth,
        maxNodes: opts.maxNodes,
        fillDefenderHand: prob.fillDefenderHand ?? true,
        variations: false,
      };

      const safeId = `${rulesMode}_${prob.id}`.replace(/[^A-Za-z0-9_-]/g, "_");
      const tsFile = path.join(genDir, `${safeId}.ts`);
      const outDir = path.join(genDir, `out_${safeId}`);
      fs.writeFileSync(
        tsFile,
        generateExtractWrapperSource(prob.sfen, config, srcImport),
        "utf8",
      );

      const extracted = await extractEvaluatedType(tsFile, outDir, opts.timeoutMs);
      const actual = extracted.ok
        ? (extracted.value as ExtractedSolveAnswer)
        : null;

      let solutionValidation = null;
      if (actual && actual.status === "solved") {
        solutionValidation = validateSolutionsExternal([
          {
            sfen: prob.sfen,
            answer: actual,
            fillDefenderHand: config.fillDefenderHand,
            rules: rulesMode,
          },
        ])[0];
      }

      const issues: string[] = [];
      let outcome: "match" | "mismatch" | "limit-or-unverified" = "match";

      if (!actual) {
        outcome = "limit-or-unverified";
        issues.push(
          `TS evaluation did not complete (exit=${extracted.exec.exitCode}, timedOut=${extracted.exec.timedOut}, codes=${extracted.exec.errorCodes.join(",")})`,
        );
      } else if (
        actual.status === "depth-limit" ||
        actual.status === "node-limit"
      ) {
        // Check if external engine proved mate within maxDepth (depth-limit would be a bug if mate <= maxDepth!)
        if (
          actual.status === "depth-limit" &&
          ext.status === "solved" &&
          ext.mateIn !== undefined &&
          ext.mateIn <= config.maxDepth
        ) {
          outcome = "mismatch";
          issues.push(
            `TS returned depth-limit at maxDepth=${config.maxDepth}, but external engine found mate in ${ext.mateIn}`,
          );
        } else {
          outcome = "limit-or-unverified";
        }
      } else if (actual.status === "internal-error") {
        outcome = "mismatch";
        issues.push(`TS returned internal-error: ${actual.reason}`);
      } else if (actual.status === "solved") {
        if (solutionValidation && !solutionValidation.valid) {
          outcome = "mismatch";
          issues.push(
            `External solution validation failed: ${(solutionValidation.issues ?? []).join("; ")}`,
          );
        }
        if (ext.status === "no-mate" && ext.verification?.noMateProven) {
          outcome = "mismatch";
          issues.push(`External engine proved no-mate, but TS returned solved in ${actual.mateIn}`);
        } else if (ext.status === "solved" && ext.verification?.shortestVerified) {
          if (actual.mateIn !== ext.mateIn) {
            outcome = "mismatch";
            issues.push(`mateIn mismatch: ext=${ext.mateIn}, ts=${actual.mateIn}`);
          }
          if (ext.verification.firstMovesVerified && ext.firstMoves) {
            if (!actual.firstMoves) {
              outcome = "mismatch";
              issues.push(`firstMoves missing in TS output (ext=${JSON.stringify(ext.firstMoves)})`);
            } else {
              const expFM = [...ext.firstMoves].sort();
              const actFM = [...actual.firstMoves].sort();
              if (JSON.stringify(expFM) !== JSON.stringify(actFM)) {
                outcome = "mismatch";
                issues.push(
                  `firstMoves mismatch: ext=${JSON.stringify(expFM)}, ts=${JSON.stringify(actFM)}`,
                );
              }
            }
          }
        } else if (outcome !== "mismatch") {
          outcome = "limit-or-unverified";
          issues.push(
            `External engine did not prove shortest mate (status=${ext.status}, shortestVerified=${ext.verification?.shortestVerified ?? false})`,
          );
        }
      } else if (actual.status === "no-mate") {
        if (ext.status === "solved") {
          outcome = "mismatch";
          issues.push(
            `External engine found mate in ${ext.mateIn} (${JSON.stringify(ext.firstMoves)}), but TS returned no-mate`,
          );
        } else if (ext.status !== "no-mate") {
          outcome = "limit-or-unverified";
          issues.push(`External engine did not prove no-mate (status=${ext.status})`);
        }
      }

      if (outcome === "match") matched++;
      else if (outcome === "mismatch") mismatched++;
      else limitedOrUnverified++;

      records.push({
        id: prob.id,
        sfen: prob.sfen,
        rules: rulesMode,
        config,
        outcome,
        issues,
        tsAnswer: actual,
        externalResult: ext,
        solutionValidation,
        processTimeMs: extracted.exec.processTimeMs,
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
    engine: engineInfo,
    dataset: path.relative(REPO_ROOT, opts.datasetPath),
    totalChecks: records.length,
    matched,
    mismatched,
    limitedOrUnverified,
    records,
  };

  fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
  fs.writeFileSync(opts.outPath, JSON.stringify(report, null, 2), "utf8");

  console.log(
    `[verify:solver] Done: matched=${matched}, mismatched=${mismatched}, limited/unverified=${limitedOrUnverified} (total=${records.length}). Saved -> ${opts.outPath}`,
  );

  if (mismatched > 0) {
    for (const r of records.filter((x) => x.outcome === "mismatch")) {
      console.error(`  MISMATCH [${String(r.rules)}] ${String(r.id)}: ${JSON.stringify(r.issues)}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
