#!/usr/bin/env node
/**
 * 型レベル詰将棋ソルバー ベンチマーク実行 CLI（Phase 6-A 改訂版）
 *
 * - 1問題ごとに独立した一時 TS ファイルおよび独立 `tsc` プロセスで計測
 * - 性能測定（`--noEmit --extendedDiagnostics`）と解答抽出（`--declaration --emitDeclarationOnly`）の
 *   双方の終了コード・エラーコード・タイムアウト・OOM・診断情報・スキーマ検証結果を分離記録
 * - `evaluator.ts` の共通正誤判定・スキーマ検証・残り駒補完一致チェックを使用
 * - `--strict` 厳格検証モードによる CI 退行検出をサポート
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  EngineTimeoutError,
  getEngineInfo,
  validateSolutionExternal,
  verifyTsumeExternal,
} from "../reference/adapter.ts";
import { isCompilerLimitError } from "./diagnostics.ts";
import {
  evaluateBenchmarkResult,
  resolveExpectedOutcome,
  validateSolveAnswerSchema,
} from "./evaluator.ts";
import {
  computeAllBenchmarkHashes,
  computeEvaluatorHash,
  computeMeasurementHash,
  computeReportingHash,
  computeSrcTreeHash,
  computeVerifierHash,
  HASH_SCHEMA_VERSION,
  sha256NormalizedFile,
} from "./hashes.ts";
import {
  BASE_TSC_FLAGS,
  extractEvaluatedType,
  generateExtractWrapperSource,
  generatePerfBenchmarkSource,
  getTypeScriptVersion,
  REPO_ROOT,
  runPerfCompile,
  type TscExecResult,
} from "./tsc-runner.ts";
import {
  DEFAULT_ALGORITHM,
  isSupportedAlgorithm,
  SUPPORTED_ALGORITHMS,
  type AlgorithmName,
  type BenchmarkCategory,
  type BenchmarkRecord,
  type BenchmarkRunMeta,
  type DatasetProblem,
  type ExtractedSolveAnswer,
  type ExternalVerificationResult,
  type RuleExpectedOutcome,
  type RulesMode,
  type SearchConfig,
  type StageExecutionResult,
  type StageStatus,
  type TscDiagnostics,
} from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_DIR = path.resolve(__dirname, "..");
const SRC_IMPORT_PATH = path.join(REPO_ROOT, "src").replace(/\\/g, "/");

export const PRESETS: Record<string, { maxDepth: number; maxNodes: number }> = {
  default: { maxDepth: 7, maxNodes: 500 },
  small: { maxDepth: 9, maxNodes: 1000 },
  medium: { maxDepth: 15, maxNodes: 5000 },
  large: { maxDepth: 25, maxNodes: 10000 },
  stress: { maxDepth: 51, maxNodes: 100000 },
};

export type RunnerOptions = {
  algorithm: AlgorithmName;
  dataset: string;
  ids: string[] | null;
  mateInFilter: string[] | null;
  tagFilter: string | null;
  limit: number | null;
  preset: string;
  rules: RulesMode;
  maxDepth: number;
  maxNodes: number;
  fillDefenderHand: "auto" | boolean;
  variations: boolean;
  timeoutMs: number;
  extractTimeoutMs: number;
  jobs: number;
  repeats: number;
  outDir: string;
  resume: boolean;
  allowEnvResume: boolean;
  retryFailed: boolean;
  skipExtract: boolean;
  skipOverhead: boolean;
  validateWithEngine: boolean;
  strict: boolean;
  quiet: boolean;
};

function parseArgs(argv: string[]): RunnerOptions {
  let algorithm: AlgorithmName = DEFAULT_ALGORITHM;
  let dataset = "smoke";
  let ids: string[] | null = null;
  let mateInFilter: string[] | null = null;
  let tagFilter: string | null = null;
  let limit: number | null = null;
  let preset = "default";
  let rules: RulesMode = "all-defenses";
  let maxDepthOverride: number | null = null;
  let maxNodesOverride: number | null = null;
  let fillDefenderHand: "auto" | boolean = "auto";
  let variations = false;
  let timeoutMs = 30_000;
  let extractTimeoutOverride: number | null = null;
  let jobs = 1;
  let repeats = 1;
  let outDir = "";
  let resume = false;
  let allowEnvResume = false;
  let retryFailed = false;
  let skipExtract = false;
  let skipOverhead = false;
  let validateWithEngine = true;
  let strict = false;
  let quiet = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--algorithm") {
      const val = argv[++i];
      if (!val || !isSupportedAlgorithm(val)) {
        console.error(
          `[bench] ERROR: Unsupported algorithm '${val ?? ""}'. Supported algorithms: ${SUPPORTED_ALGORITHMS.join(", ")}`,
        );
        process.exit(1);
      }
      algorithm = val;
    } else if (a === "--dataset") dataset = argv[++i];
    else if (a === "--id") ids = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--mate-in")
      mateInFilter = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--tag") tagFilter = argv[++i];
    else if (a === "--limit") limit = Number(argv[++i]);
    else if (a === "--preset") preset = argv[++i];
    else if (a === "--rules") rules = argv[++i] as RulesMode;
    else if (a === "--max-depth") maxDepthOverride = Number(argv[++i]);
    else if (a === "--max-nodes") maxNodesOverride = Number(argv[++i]);
    else if (a === "--fill-defender-hand") {
      const v = argv[++i];
      fillDefenderHand = v === "auto" ? "auto" : v === "true";
    } else if (a === "--variations") variations = true;
    else if (a === "--no-variations") variations = false;
    else if (a === "--timeout") timeoutMs = Number(argv[++i]);
    else if (a === "--extract-timeout") extractTimeoutOverride = Number(argv[++i]);
    else if (a === "--jobs") jobs = Math.max(1, Number(argv[++i]));
    else if (a === "--repeats") repeats = Math.max(1, Number(argv[++i]));
    else if (a === "--out") outDir = path.resolve(argv[++i]);
    else if (a === "--resume") resume = true;
    else if (a === "--allow-env-resume") allowEnvResume = true;
    else if (a === "--retry-failed") retryFailed = true;
    else if (a === "--skip-extract") skipExtract = true;
    else if (a === "--skip-overhead") skipOverhead = true;
    else if (a === "--no-engine-validate") validateWithEngine = false;
    else if (a === "--strict") strict = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node benchmarks/scripts/run.ts [options]
  --algorithm <${SUPPORTED_ALGORITHMS.join("|")}> (default: ${DEFAULT_ALGORITHM})
  --dataset <smoke|development|evaluation|stress|standard-dev|standard-eval|path>
  --preset <default|small|medium|large|stress>
  --rules <all-defenses|tsume>
  --max-depth <n>  --max-nodes <n>
  --fill-defender-hand <auto|true|false>
  --variations | --no-variations
  --id <id1,id2>   --mate-in <1,3,5,no-mate>   --tag <tag>   --limit <n>
  --timeout <ms>   --extract-timeout <ms>      --jobs <n>    --repeats <n>
  --out <dir>      --resume  --allow-env-resume  --retry-failed
  --strict         --skip-extract  --skip-overhead  --no-engine-validate`);
      process.exit(0);
    }
  }

  const presetCfg = PRESETS[preset] ?? PRESETS.default;
  const maxDepth = maxDepthOverride ?? presetCfg.maxDepth;
  const maxNodes = maxNodesOverride ?? presetCfg.maxNodes;
  const extractTimeoutMs = extractTimeoutOverride ?? timeoutMs;

  if (!outDir) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const dsName = path.basename(dataset, ".json");
    outDir = path.join(BENCH_DIR, "results", `${stamp}_${dsName}_${algorithm}_${preset}_${rules}`);
  }

  return {
    algorithm,
    dataset,
    ids,
    mateInFilter,
    tagFilter,
    limit,
    preset,
    rules,
    maxDepth,
    maxNodes,
    fillDefenderHand,
    variations,
    timeoutMs,
    extractTimeoutMs,
    jobs,
    repeats,
    outDir,
    resume,
    allowEnvResume,
    retryFailed,
    skipExtract,
    skipOverhead,
    validateWithEngine,
    strict,
    quiet,
  };
}

function resolveDatasetPath(datasetArg: string): string {
  const known = new Set([
    "smoke",
    "development",
    "evaluation",
    "stress",
    "standard-dev",
    "standard-eval",
  ]);
  if (known.has(datasetArg)) {
    return path.join(BENCH_DIR, "datasets", `${datasetArg}.json`);
  }
  return path.resolve(datasetArg);
}

export {
  computeAllBenchmarkHashes,
  computeEvaluatorHash,
  computeMeasurementHash,
  computeReportingHash,
  computeSrcTreeHash,
  computeVerifierHash,
  sha256NormalizedFile,
};

function getGitStatusInfo(): {
  commit: string;
  gitSrcDirty: boolean;
  gitResultsOnlyDirty: boolean;
} {
  try {
    const baseCommit = execSync("git rev-parse --short=12 HEAD", {
      cwd: REPO_ROOT,
      encoding: "utf8",
    }).trim();
    const porcelain = execSync("git status --porcelain", {
      cwd: REPO_ROOT,
      encoding: "utf8",
    })
      .split(/\r?\n/)
      .filter(Boolean);

    if (porcelain.length === 0) {
      return { commit: baseCommit, gitSrcDirty: false, gitResultsOnlyDirty: false };
    }
    const paths = porcelain.map((l) => l.slice(3).trim());
    const srcDirty = paths.some(
      (p) => p.startsWith("src/") || p.startsWith("benchmarks/scripts/") || p.startsWith("benchmarks/reference/"),
    );
    const resultsOnly = paths.every(
      (p) => p.startsWith("benchmarks/results/") || p.startsWith("docs/benchmarks/"),
    );
    return {
      commit: srcDirty ? `${baseCommit}-dirty` : baseCommit,
      gitSrcDirty: srcDirty,
      gitResultsOnlyDirty: !srcDirty && resultsOnly,
    };
  } catch {
    return { commit: "unknown", gitSrcDirty: true, gitResultsOnlyDirty: false };
  }
}

export type FingerprintParts = {
  algorithm?: AlgorithmName;
  gitCommit: string;
  srcHash?: string;
  measurementHash?: string;
  evaluatorHash?: string;
  verifierHash?: string;
  harnessHash?: string;
  tsVersion: string;
  nodeVersion?: string;
  engineVersion?: string | null;
  compilerFlags?: string[];
  datasetSha256: string;
  rules: RulesMode;
  maxDepth: number;
  maxNodes: number;
  fillDefenderHand: "auto" | boolean;
  variations: boolean;
  timeoutMs: number;
  extractTimeoutMs?: number;
  repeats?: number;
  jobs?: number;
  skipExtract?: boolean;
  validateWithEngine?: boolean;
  os?: string;
  cpu?: string;
};

export function computeRunFingerprint(parts: FingerprintParts): string {
  return crypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 24);
}

function toPerfStageResult(res: TscExecResult, timeoutMs: number): StageExecutionResult {
  let status: StageStatus = "success";
  if (res.timedOut) status = "timeout";
  else if (res.outOfMemory) status = "out-of-memory";
  else if (res.exitCode !== 0 || res.errorCodes.length > 0) {
    status = isCompilerLimitError(res.errorCodes) ? "compiler-limit" : "compiler-error";
  }
  return {
    status,
    exitCode: res.exitCode,
    signal: res.signal,
    errorCodes: res.errorCodes,
    timedOut: res.timedOut,
    outOfMemory: res.outOfMemory,
    timeoutMs,
    elapsedMs: Math.round(res.processTimeMs),
    diagnostics: res.diagnostics,
  };
}

export async function measureOverheadBaselines(
  workRoot: string,
  timeoutMs: number,
): Promise<{
  emptyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
  importOnlyFile: { diagnostics: TscDiagnostics; processTimeMs: number };
}> {
  fs.mkdirSync(workRoot, { recursive: true });
  const emptyFile = path.join(workRoot, "_overhead_empty.ts");
  const importFile = path.join(workRoot, "_overhead_import.ts");
  fs.writeFileSync(emptyFile, "export type _Empty = true;\n", "utf8");
  fs.writeFileSync(
    importFile,
    `import type { Solve } from ${JSON.stringify(SRC_IMPORT_PATH)};\nexport type _Loaded = Solve<never> extends never ? 1 : 0;\n`,
    "utf8",
  );

  const emptyRun = await runPerfCompile(emptyFile, timeoutMs);
  const importRun = await runPerfCompile(importFile, timeoutMs);
  return {
    emptyFile: {
      diagnostics: emptyRun.diagnostics,
      processTimeMs: emptyRun.processTimeMs,
    },
    importOnlyFile: {
      diagnostics: importRun.diagnostics,
      processTimeMs: importRun.processTimeMs,
    },
  };
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function runSingleProblem(
  problem: DatasetProblem,
  opts: {
    algorithm?: AlgorithmName;
    datasetName: string;
    preset: string;
    rules: RulesMode;
    maxDepth: number;
    maxNodes: number;
    fillDefenderHand: "auto" | boolean;
    variations: boolean;
    timeoutMs: number;
    extractTimeoutMs: number;
    repeats: number;
    skipExtract: boolean;
    validateWithEngine: boolean;
    engineAvailable: boolean;
    fingerprint: string;
    workBaseDir: string;
  },
): Promise<BenchmarkRecord> {
  const fillDef =
    opts.fillDefenderHand === "auto"
      ? (problem.fillDefenderHand ?? true)
      : opts.fillDefenderHand;

  const config: SearchConfig = {
    algorithm: opts.algorithm ?? DEFAULT_ALGORITHM,
    preset: opts.preset,
    rules: opts.rules,
    maxDepth: opts.maxDepth,
    maxNodes: opts.maxNodes,
    fillDefenderHand: fillDef,
    variations: opts.variations,
  };

  // 1. Resolve matching expected outcome for (rules, effectiveFillDefenderHand)
  let expected: RuleExpectedOutcome | null = resolveExpectedOutcome(problem, opts.rules, fillDef);
  let expectedSource: BenchmarkRecord["expectedSource"] = expected ? "dataset" : "none";
  let effectiveSfen: string | undefined = expected?.effectiveSfen;

  // If no matching dataset expected (e.g., CLI overrode --fill-defender-hand),
  // optionally re-verify via external engine (NEVER fallback to mismatched ground truth!)
  if (!expected && opts.validateWithEngine && opts.engineAvailable) {
    try {
      const [reverified] = verifyTsumeExternal([
        {
          sfen: problem.sfen,
          rules: opts.rules,
          fillDefenderHand: fillDef,
          maxDepth: Math.max(opts.maxDepth, 7),
          maxNodes: 200_000,
        },
      ]);
      if (reverified && (reverified.status === "solved" || reverified.status === "no-mate") && reverified.verification) {
        expected = {
          status: reverified.status,
          fillDefenderHand: fillDef,
          effectiveSfen: reverified.effectiveSfen,
          mateIn: reverified.mateIn,
          firstMoves: reverified.firstMoves,
          solution: reverified.solution,
          verification: reverified.verification,
        };
        expectedSource = "reverified-external";
        effectiveSfen = reverified.effectiveSfen;
      }
    } catch {
      // Leave expected=null -> unverified (never fall back to mismatched expected)
      expected = null;
      expectedSource = "none";
    }
  }

  const slug = problem.id.replace(/[^a-zA-Z0-9_-]/g, "_");
  const probDir = path.join(opts.workBaseDir, slug);
  fs.mkdirSync(probDir, { recursive: true });

  const perfTsPath = path.join(probDir, "perf.ts");
  fs.writeFileSync(
    perfTsPath,
    generatePerfBenchmarkSource(problem.sfen, config, SRC_IMPORT_PATH),
    "utf8",
  );

  // 2. Performance measurement stage (never hide repeat failures via median!)
  const perfRuns: TscExecResult[] = [];
  const perfStages: StageExecutionResult[] = [];
  let firstFailedPerf: { exec: TscExecResult; stage: StageExecutionResult } | null = null;

  for (let r = 0; r < opts.repeats; r++) {
    const pr = await runPerfCompile(perfTsPath, opts.timeoutMs);
    const st = toPerfStageResult(pr, opts.timeoutMs);
    perfRuns.push(pr);
    perfStages.push(st);
    if (st.status !== "success" && !firstFailedPerf) {
      firstFailedPerf = { exec: pr, stage: st };
      break;
    }
  }

  const allRepeatsSucceeded = firstFailedPerf === null;
  let repRun: TscExecResult;
  let perfStage: StageExecutionResult;
  let medianProcessMs: number;

  if (firstFailedPerf) {
    // Surface failure directly — NEVER hide partial failure behind succeeded median!
    repRun = firstFailedPerf.exec;
    perfStage = firstFailedPerf.stage;
    medianProcessMs = Math.round(repRun.processTimeMs);
  } else {
    const sortedByWall = [...perfRuns].sort((a, b) => a.processTimeMs - b.processTimeMs);
    repRun = sortedByWall[Math.floor(sortedByWall.length / 2)];
    perfStage = toPerfStageResult(repRun, opts.timeoutMs);
    medianProcessMs = Math.round(median(perfRuns.map((r) => r.processTimeMs)));
    perfStage.elapsedMs = medianProcessMs;
  }

  // 3. Declaration extraction & strict schema validation stage
  let actual: ExtractedSolveAnswer | null = null;
  let extractTimeMs: number | null = null;
  let schemaErrors: string[] = [];
  let extractionStage: StageExecutionResult;

  if (opts.skipExtract) {
    extractionStage = {
      status: "skipped",
      exitCode: null,
      signal: null,
      errorCodes: [],
      timedOut: false,
      outOfMemory: false,
      timeoutMs: opts.extractTimeoutMs,
      elapsedMs: 0,
    };
  } else if (perfStage.status !== "success") {
    extractionStage = {
      status: "skipped",
      exitCode: null,
      signal: null,
      errorCodes: [],
      timedOut: false,
      outOfMemory: false,
      timeoutMs: opts.extractTimeoutMs,
      elapsedMs: 0,
    };
  } else {
    const extTsPath = path.join(probDir, "extract.ts");
    const extOutDir = path.join(probDir, "dts");
    fs.writeFileSync(
      extTsPath,
      generateExtractWrapperSource(problem.sfen, config, SRC_IMPORT_PATH),
      "utf8",
    );
    const extRes = await extractEvaluatedType(extTsPath, extOutDir, opts.extractTimeoutMs);
    extractTimeMs = Math.round(extRes.exec.processTimeMs);

    if (extRes.exec.timedOut) {
      extractionStage = {
        status: "timeout",
        exitCode: extRes.exec.exitCode,
        signal: extRes.exec.signal,
        errorCodes: extRes.exec.errorCodes,
        timedOut: true,
        outOfMemory: false,
        timeoutMs: opts.extractTimeoutMs,
        elapsedMs: extractTimeMs,
        diagnostics: extRes.exec.diagnostics,
      };
    } else if (extRes.exec.outOfMemory) {
      extractionStage = {
        status: "out-of-memory",
        exitCode: extRes.exec.exitCode,
        signal: extRes.exec.signal,
        errorCodes: extRes.exec.errorCodes,
        timedOut: false,
        outOfMemory: true,
        timeoutMs: opts.extractTimeoutMs,
        elapsedMs: extractTimeMs,
        diagnostics: extRes.exec.diagnostics,
      };
    } else if (extRes.exec.exitCode !== 0 || extRes.exec.errorCodes.length > 0) {
      extractionStage = {
        status: isCompilerLimitError(extRes.exec.errorCodes) ? "compiler-limit" : "compiler-error",
        exitCode: extRes.exec.exitCode,
        signal: extRes.exec.signal,
        errorCodes: extRes.exec.errorCodes,
        timedOut: false,
        outOfMemory: false,
        timeoutMs: opts.extractTimeoutMs,
        elapsedMs: extractTimeMs,
        diagnostics: extRes.exec.diagnostics,
      };
    } else if (!extRes.ok) {
      extractionStage = {
        status: extRes.missingDts ? "missing-dts" : "parse-error",
        exitCode: extRes.exec.exitCode,
        signal: extRes.exec.signal,
        errorCodes: extRes.exec.errorCodes,
        timedOut: false,
        outOfMemory: false,
        timeoutMs: opts.extractTimeoutMs,
        elapsedMs: extractTimeMs,
        diagnostics: extRes.exec.diagnostics,
        parseError: extRes.parseError ?? "Declaration extraction parse failed",
      };
    } else {
      // Strict schema validation on raw parsed value (no silent element dropping!)
      const schemaRes = validateSolveAnswerSchema(extRes.value, {
        requireVariations: opts.variations,
        requireCompleteSolvedFields: true,
      });
      if (!schemaRes.ok || !schemaRes.answer) {
        schemaErrors = schemaRes.errors;
        extractionStage = {
          status: "schema-error",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: false,
          outOfMemory: false,
          timeoutMs: opts.extractTimeoutMs,
          elapsedMs: extractTimeMs,
          diagnostics: extRes.exec.diagnostics,
          schemaErrors: schemaRes.errors,
        };
      } else {
        actual = schemaRes.answer;
        extractionStage = {
          status: "success",
          exitCode: extRes.exec.exitCode,
          signal: extRes.exec.signal,
          errorCodes: extRes.exec.errorCodes,
          timedOut: false,
          outOfMemory: false,
          timeoutMs: opts.extractTimeoutMs,
          elapsedMs: extractTimeMs,
          diagnostics: extRes.exec.diagnostics,
        };
      }
    }
  }

  // Cleanup per-problem temp dir
  try {
    fs.rmSync(probDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  // 4. Explicit 7-state external verification (never convert failures to null!)
  let externalVerification: ExternalVerificationResult;
  if (!actual || actual.status !== "solved") {
    externalVerification = {
      status: "not-applicable",
      valid: null,
      checked: false,
      optimalityStatus: "not-applicable",
    };
  } else if (!opts.validateWithEngine) {
    externalVerification = {
      status: "skipped-by-user",
      valid: null,
      checked: false,
      optimalityStatus: "not-applicable",
    };
  } else if (!opts.engineAvailable) {
    externalVerification = {
      status: "engine-unavailable",
      valid: null,
      checked: false,
      optimalityStatus: "not-applicable",
    };
  } else {
    try {
      const v = validateSolutionExternal({
        sfen: problem.sfen,
        answer: actual,
        fillDefenderHand: fillDef,
        rules: opts.rules,
      });
      if (v.effectiveSfen) effectiveSfen = v.effectiveSfen;
      const variationsValidation = v.variationsValidation
        ? {
            ...v.variationsValidation,
            unverifiedParts: Array.from(
              new Set([
                ...(v.variationsValidation.unverifiedParts ?? []),
                "solutions/variations intermediate minimax optimality (forced mate / attacker-shortest / defender-longest) is not verified",
              ]),
            ),
          }
        : null;
      externalVerification = {
        status: v.valid ? "verified" : "mismatch",
        valid: v.valid,
        checked: v.checked,
        optimalityStatus: v.optimalityStatus,
        optimalityUnverifiedReasons: v.optimalityUnverifiedReasons,
        variationsValidation,
        issues: v.issues,
        effectiveSfen: v.effectiveSfen,
      };
    } catch (err) {
      const isTimeout = err instanceof EngineTimeoutError;
      externalVerification = {
        status: isTimeout ? "engine-timeout" : "engine-error",
        valid: null,
        checked: false,
        optimalityStatus: "unverified",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // 5. Unified outcome evaluation (shared with verify-solver.ts!)
  const evaluated = evaluateBenchmarkResult({
    performance: perfStage,
    extraction: extractionStage,
    actual,
    expected,
    externalVerification,
    config,
  });

  const checkTimes = perfRuns
    .filter((_, idx) => perfStages[idx].status === "success")
    .map((r) => r.diagnostics.checkTimeSec)
    .filter((x): x is number => x !== null);
  const totalTimes = perfRuns
    .filter((_, idx) => perfStages[idx].status === "success")
    .map((r) => r.diagnostics.totalTimeSec)
    .filter((x): x is number => x !== null);

  const combinedErrorCodes =
    evaluated.failureStage === "extraction" ? extractionStage.errorCodes : perfStage.errorCodes;

  return {
    id: problem.id,
    sfen: problem.sfen,
    effectiveSfen,
    tags: problem.tags,
    sourceName: problem.source?.name,
    template: problem.template ?? problem.source?.name,
    dataset: opts.datasetName,
    config,
    expected,
    expectedSource,
    actual,
    category: evaluated.category,
    failureStage: evaluated.failureStage,
    correctnessReason: evaluated.reason,
    schemaErrors,
    performance: perfStage,
    extraction: extractionStage,
    diagnostics: repRun.diagnostics,
    processTimeMs: medianProcessMs,
    extractTimeMs,
    memoryUsedKB: repRun.diagnostics.memoryUsedKB,
    peakRssKB: null,
    exitCode: evaluated.failureStage === "extraction" ? extractionStage.exitCode : perfStage.exitCode,
    errorCodes: combinedErrorCodes,
    timedOut: evaluated.category === "timeout",
    outOfMemory: evaluated.category === "out-of-memory",
    externalVerification,
    externalValidation:
      externalVerification.checked && externalVerification.valid !== null
        ? {
            valid: externalVerification.valid,
            checked: true,
            issues: externalVerification.issues,
          }
        : null,
    fingerprint: opts.fingerprint,
    measuredAt: new Date().toISOString(),
    repeats:
      opts.repeats > 1
        ? {
            count: perfRuns.length,
            succeededRuns: perfStages.filter((s) => s.status === "success").length,
            failedRuns: perfStages.filter((s) => s.status !== "success").length,
            allSucceeded: allRepeatsSucceeded,
            medianCheckTimeSec:
              allRepeatsSucceeded && checkTimes.length > 0
                ? Number(median(checkTimes).toFixed(4))
                : null,
            medianTotalTimeSec:
              allRepeatsSucceeded && totalTimes.length > 0
                ? Number(median(totalTimes).toFixed(4))
                : null,
            medianProcessTimeMs: medianProcessMs,
            checkTimesSec: checkTimes,
            runStatuses: perfStages.map((s) => s.status),
          }
        : undefined,
  };
}

/**
 * 厳格検証モード（`--strict`）の合否判定（Section 3）。
 * 正常系の退行・全問エラー・0問評価・必須検証スキップ・想定外エラーを確実に非ゼロ終了で検出する。
 */
export function evaluateStrictCiGate(params: {
  problems: DatasetProblem[];
  records: BenchmarkRecord[];
  rules: RulesMode;
  skipExtract: boolean;
  requireExternalEngine: boolean;
}): { ok: boolean; failures: string[]; improvements: string[] } {
  const failures: string[] = [];
  const improvements: string[] = [];

  if (params.problems.length === 0 || params.records.length === 0) {
    failures.push("Evaluation set is empty (0 problems evaluated)");
    return { ok: false, failures, improvements };
  }
  if (params.skipExtract) {
    failures.push("--skip-extract is forbidden in --strict CI mode");
  }
  if (params.records.length !== params.problems.length) {
    failures.push(
      `Evaluated record count (${params.records.length}) !== selected problem count (${params.problems.length})`,
    );
  }

  const byId = new Map(params.problems.map((p) => [p.id, p]));
  const FORBIDDEN_ALWAYS = new Set<BenchmarkCategory>([
    "incorrect",
    "internal-error",
    "compiler-error",
    "invalid-position",
  ]);

  for (const rec of params.records) {
    if (FORBIDDEN_ALWAYS.has(rec.category)) {
      failures.push(`${rec.id}: forbidden category '${rec.category}' (${rec.correctnessReason})`);
      continue;
    }
    if (rec.extraction.status !== "success" && rec.performance.status === "success") {
      failures.push(`${rec.id}: extraction failed (${rec.extraction.status}: ${rec.correctnessReason})`);
      continue;
    }
    if (
      rec.externalVerification.status === "engine-error" ||
      rec.externalVerification.status === "engine-timeout"
    ) {
      failures.push(
        `${rec.id}: external verification failed (${rec.externalVerification.status}: ${rec.externalVerification.error ?? ""})`,
      );
      continue;
    }
    if (
      params.requireExternalEngine &&
      rec.actual?.status === "solved" &&
      rec.externalVerification.status !== "verified"
    ) {
      failures.push(
        `${rec.id}: external verification required in --strict mode, got '${rec.externalVerification.status}'`,
      );
      continue;
    }

    const prob = byId.get(rec.id);
    const allowed: BenchmarkCategory[] = prob?.ciExpectation?.[params.rules]?.allowedCategories ?? [
      "correct",
    ];
    if (!allowed.includes(rec.category)) {
      failures.push(
        `${rec.id}: regressed/unexpected category '${rec.category}' (allowed: ${JSON.stringify(allowed)}; reason: ${rec.correctnessReason})`,
      );
    } else if (rec.category === "correct" && allowed.length > 1) {
      improvements.push(`${rec.id}: improved to 'correct' (previously allowed ${JSON.stringify(allowed)})`);
    }
  }

  return { ok: failures.length === 0, failures, improvements };
}

export function recordsToCsv(records: BenchmarkRecord[]): string {
  const headers = [
    "id",
    "algorithm",
    "category",
    "failureStage",
    "fillDefenderHand",
    "expectedStatus",
    "expectedMateIn",
    "actualStatus",
    "actualMateIn",
    "externalVerificationStatus",
    "processTimeMs",
    "extractTimeMs",
    "checkTimeSec",
    "totalTimeSec",
    "instantiations",
    "types",
    "memoryUsedKB",
    "timedOut",
    "outOfMemory",
    "errorCodes",
    "tags",
    "correctnessReason",
  ];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(",")];
  for (const r of records) {
    lines.push(
      [
        r.id,
        r.config.algorithm ?? DEFAULT_ALGORITHM,
        r.category,
        r.failureStage ?? "",
        r.config.fillDefenderHand,
        r.expected?.status ?? "",
        r.expected?.mateIn ?? "",
        r.actual?.status ?? "",
        r.actual?.mateIn ?? "",
        r.externalVerification?.status ?? "",
        r.processTimeMs,
        r.extractTimeMs ?? "",
        r.diagnostics.checkTimeSec ?? "",
        r.diagnostics.totalTimeSec ?? "",
        r.diagnostics.instantiations ?? "",
        r.diagnostics.types ?? "",
        r.memoryUsedKB ?? "",
        r.timedOut,
        r.outOfMemory,
        r.errorCodes.join("|"),
        r.tags.join("|"),
        r.correctnessReason,
      ]
        .map(esc)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}

async function runPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function loop() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => loop());
  await Promise.all(workers);
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const datasetPath = resolveDatasetPath(opts.dataset);
  if (!fs.existsSync(datasetPath)) {
    console.error(`[bench] Dataset not found: ${datasetPath}`);
    process.exit(1);
  }

  const datasetSha256 = sha256NormalizedFile(datasetPath);
  const allProblems = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as DatasetProblem[];

  let selected = allProblems;
  if (opts.ids) {
    const idSet = new Set(opts.ids);
    selected = selected.filter((p) => idSet.has(p.id));
  }
  if (opts.mateInFilter) {
    const mf = new Set(opts.mateInFilter);
    selected = selected.filter((p) => {
      const effFill =
        opts.fillDefenderHand === "auto" ? (p.fillDefenderHand ?? true) : opts.fillDefenderHand;
      const exp = resolveExpectedOutcome(p, opts.rules, effFill);
      if (!exp) return false;
      if (exp.status === "no-mate") return mf.has("no-mate");
      if (exp.mateIn !== undefined) return mf.has(String(exp.mateIn));
      return false;
    });
  }
  if (opts.tagFilter) {
    selected = selected.filter((p) => p.tags.includes(opts.tagFilter!));
  }
  if (opts.limit !== null) {
    selected = selected.slice(0, opts.limit);
  }

  if (opts.strict && selected.length === 0) {
    console.error(`[bench] STRICT FAIL: 0 problems selected for evaluation`);
    process.exit(1);
  }

  const tsVersion = await getTypeScriptVersion();
  const gitInfo = getGitStatusInfo();
  const hashes = computeAllBenchmarkHashes();
  const { srcHash, measurementHash, evaluatorHash, verifierHash, reportingHash } = hashes;

  let engineInfo: BenchmarkRunMeta["engineInfo"] = null;
  if (opts.validateWithEngine) {
    try {
      engineInfo = getEngineInfo();
    } catch {
      engineInfo = null;
    }
  }

  const datasetName = path.basename(datasetPath, ".json");
  let datasetVersion = "1.0.0";
  const manifestPath = path.join(path.dirname(datasetPath), "manifest.json");
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as { version?: string };
      if (m.version) datasetVersion = m.version;
    } catch {
      // ignore
    }
  }

  const osStr = `${os.platform()} ${os.release()} (${os.arch()})`;
  const cpuStr = os.cpus()[0]?.model ?? "unknown";

  const fingerprint = computeRunFingerprint({
    algorithm: opts.algorithm,
    gitCommit: gitInfo.commit,
    srcHash,
    measurementHash,
    evaluatorHash,
    verifierHash: opts.validateWithEngine && engineInfo !== null ? verifierHash : undefined,
    tsVersion,
    nodeVersion: process.version,
    engineVersion: engineInfo ? `${engineInfo.cshogi}/${engineInfo.pythonShogi ?? "none"}` : null,
    compilerFlags: BASE_TSC_FLAGS,
    datasetSha256,
    rules: opts.rules,
    maxDepth: opts.maxDepth,
    maxNodes: opts.maxNodes,
    fillDefenderHand: opts.fillDefenderHand,
    variations: opts.variations,
    timeoutMs: opts.timeoutMs,
    extractTimeoutMs: opts.extractTimeoutMs,
    repeats: opts.repeats,
    jobs: opts.jobs,
    skipExtract: opts.skipExtract,
    validateWithEngine: opts.validateWithEngine && engineInfo !== null,
    os: opts.allowEnvResume ? undefined : osStr,
    cpu: opts.allowEnvResume ? undefined : cpuStr,
  });

  fs.mkdirSync(opts.outDir, { recursive: true });
  const metaPath = path.join(opts.outDir, "meta.json");
  const jsonlPath = path.join(opts.outDir, "results.jsonl");
  const jsonPath = path.join(opts.outDir, "results.json");
  const csvPath = path.join(opts.outDir, "results.csv");

  const runId = `run_${Date.now()}_${process.pid}`;
  const workBaseDir = path.join(BENCH_DIR, "generated", runId);
  fs.mkdirSync(workBaseDir, { recursive: true });

  const existingById = new Map<string, BenchmarkRecord>();
  let resumedFromDifferentEnv = false;
  const RETRYABLE = new Set<BenchmarkCategory>([
    "timeout",
    "out-of-memory",
    "compiler-error",
    "internal-error",
  ]);
  if (opts.resume && fs.existsSync(metaPath) && fs.existsSync(jsonlPath)) {
    const prevMeta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as BenchmarkRunMeta;
    const prevAlg = prevMeta.config?.algorithm ?? null;
    if (prevAlg !== opts.algorithm) {
      console.error(
        `[bench] ERROR: --resume refused because algorithm differs (prev=${prevAlg ?? "missing"}, cur=${opts.algorithm})`,
      );
      process.exit(1);
    }
    if (prevMeta.fingerprint !== fingerprint) {
      console.error(
        `[bench] ERROR: --resume refused because fingerprint differs (prev=${prevMeta.fingerprint}, cur=${fingerprint})`,
      );
      process.exit(1);
    }
    if (prevMeta.os !== osStr || prevMeta.cpu !== cpuStr) {
      resumedFromDifferentEnv = true;
      console.warn(
        `[bench] WARN: resuming across different environment (prev=${prevMeta.os}/${prevMeta.cpu}, cur=${osStr}/${cpuStr})`,
      );
    }
    const lines = fs.readFileSync(jsonlPath, "utf8").split(/\r?\n/).filter(Boolean);
    for (let li = 0; li < lines.length; li++) {
      let rec: BenchmarkRecord;
      try {
        rec = JSON.parse(lines[li]) as BenchmarkRecord;
      } catch {
        console.warn(`[bench] WARN: skipping malformed JSONL line ${li + 1} during --resume`);
        continue;
      }
      if (rec.fingerprint !== fingerprint) continue;
      if ((rec.config?.algorithm ?? null) !== opts.algorithm) continue;
      if (opts.retryFailed && RETRYABLE.has(rec.category)) continue;
      existingById.set(rec.id, rec);
    }
    if (!opts.quiet) {
      console.log(`[bench] Resuming with ${existingById.size} cached records (fp=${fingerprint})`);
    }
  }

  let overhead: BenchmarkRunMeta["overhead"] | undefined;
  if (!opts.skipOverhead) {
    if (!opts.quiet) console.log(`[bench] Measuring empty & import-only tsc overhead baselines...`);
    overhead = await measureOverheadBaselines(workBaseDir, opts.timeoutMs);
    if (!opts.quiet) {
      console.log(
        `[bench] Overhead: empty=${overhead.emptyFile.processTimeMs}ms (total=${overhead.emptyFile.diagnostics.totalTimeSec ?? "?"}s), ` +
          `import-only=${overhead.importOnlyFile.processTimeMs}ms (total=${overhead.importOnlyFile.diagnostics.totalTimeSec ?? "?"}s, types=${overhead.importOnlyFile.diagnostics.types ?? "?"})`,
      );
    }
  }

  const meta: BenchmarkRunMeta = {
    schemaVersion: "2.3.0",
    hashSchemaVersion: HASH_SCHEMA_VERSION,
    runId,
    fingerprint,
    gitCommit: gitInfo.commit,
    gitSrcDirty: gitInfo.gitSrcDirty,
    gitResultsOnlyDirty: gitInfo.gitResultsOnlyDirty,
    srcHash,
    measurementHash,
    evaluatorHash,
    verifierHash,
    reportingHash,
    tsVersion,
    nodeVersion: process.version,
    compilerFlags: [...BASE_TSC_FLAGS],
    engineInfo,
    os: osStr,
    cpu: cpuStr,
    totalMemoryGB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
    dataset: datasetName,
    datasetVersion,
    datasetSha256,
    fillDefenderHandMode: opts.fillDefenderHand,
    config: {
      algorithm: opts.algorithm,
      preset: opts.preset,
      rules: opts.rules,
      maxDepth: opts.maxDepth,
      maxNodes: opts.maxNodes,
      fillDefenderHand: opts.fillDefenderHand === "auto" ? false : opts.fillDefenderHand,
      variations: opts.variations,
    },
    timeoutMs: opts.timeoutMs,
    extractTimeoutMs: opts.extractTimeoutMs,
    jobs: opts.jobs,
    repeats: opts.repeats,
    skipExtract: opts.skipExtract,
    validateWithEngine: opts.validateWithEngine && engineInfo !== null,
    selection: {
      ids: opts.ids,
      mateIn: opts.mateInFilter,
      tag: opts.tagFilter,
      limit: opts.limit,
    },
    startedAt: new Date().toISOString(),
    overhead,
    ...(resumedFromDifferentEnv ? { resumedFromDifferentEnv: true } : {}),
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n", "utf8");

  if (!opts.quiet) {
    console.log(
      `[bench] Running ${selected.length} problems from ${datasetName} ` +
        `(algorithm=${opts.algorithm} preset=${opts.preset} depth=${opts.maxDepth} nodes=${opts.maxNodes} rules=${opts.rules} fill=${String(opts.fillDefenderHand)} vars=${opts.variations} jobs=${opts.jobs} timeout=${opts.timeoutMs}ms extractTimeout=${opts.extractTimeoutMs}ms strict=${opts.strict})`,
    );
  }

  if (existingById.size > 0) {
    fs.writeFileSync(
      jsonlPath,
      Array.from(existingById.values())
        .map((r) => JSON.stringify(r))
        .join("\n") + "\n",
      "utf8",
    );
  } else {
    fs.writeFileSync(jsonlPath, "", "utf8");
  }

  let completed = 0;
  const records = await runPool(selected, opts.jobs, async (problem) => {
    const cached = existingById.get(problem.id);
    if (cached) {
      completed++;
      return cached;
    }
    const rec = await runSingleProblem(problem, {
      algorithm: opts.algorithm,
      datasetName,
      preset: opts.preset,
      rules: opts.rules,
      maxDepth: opts.maxDepth,
      maxNodes: opts.maxNodes,
      fillDefenderHand: opts.fillDefenderHand,
      variations: opts.variations,
      timeoutMs: opts.timeoutMs,
      extractTimeoutMs: opts.extractTimeoutMs,
      repeats: opts.repeats,
      skipExtract: opts.skipExtract,
      validateWithEngine: opts.validateWithEngine,
      engineAvailable: engineInfo !== null,
      fingerprint,
      workBaseDir,
    });
    fs.appendFileSync(jsonlPath, JSON.stringify(rec) + "\n", "utf8");
    completed++;
    if (!opts.quiet) {
      const expStr =
        rec.expected?.status === "no-mate"
          ? "no-mate"
          : rec.expected?.mateIn !== undefined
            ? `${rec.expected.mateIn}m`
            : "?";
      const actStr =
        rec.actual?.status === "solved"
          ? `solved(${rec.actual.mateIn}m)`
          : (rec.actual?.status ?? (rec.timedOut ? "timeout" : rec.errorCodes[0] ?? rec.failureStage ?? "err"));
      const stageNote = rec.failureStage ? ` stage=${rec.failureStage}` : "";
      const inst = rec.diagnostics.instantiations ?? "-";
      console.log(
        `  [${completed}/${selected.length}] ${rec.id} (exp=${expStr}, fill=${rec.config.fillDefenderHand}) -> ${rec.category}${stageNote} [${actStr}] ${rec.processTimeMs}ms inst=${inst}`,
      );
    }
    return rec;
  });

  try {
    fs.rmSync(workBaseDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  meta.finishedAt = new Date().toISOString();
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n", "utf8");
  fs.writeFileSync(jsonPath, JSON.stringify({ meta, records }, null, 2) + "\n", "utf8");
  fs.writeFileSync(csvPath, recordsToCsv(records), "utf8");

  const counts: Record<string, number> = {};
  for (const r of records) {
    counts[r.category] = (counts[r.category] ?? 0) + 1;
  }
  if (!opts.quiet) {
    console.log(`[bench] Summary: ${JSON.stringify(counts)}`);
    console.log(`[bench] Saved -> ${opts.outDir}`);
  }

  if (opts.strict) {
    const gate = evaluateStrictCiGate({
      problems: selected,
      records,
      rules: opts.rules,
      skipExtract: opts.skipExtract,
      requireExternalEngine: opts.validateWithEngine,
    });
    for (const imp of gate.improvements) {
      console.log(`[bench] STRICT IMPROVEMENT: ${imp}`);
    }
    if (!gate.ok) {
      for (const f of gate.failures) {
        console.error(`[bench] STRICT FAIL: ${f}`);
      }
      process.exit(1);
    }
    if (!opts.quiet) {
      console.log(`[bench] STRICT PASS: all ${records.length} problems satisfied CI expectations`);
    }
    return;
  }

  if ((counts.incorrect ?? 0) > 0) {
    console.error(`[bench] ERROR: ${counts.incorrect} INCORRECT result(s) detected!`);
    process.exit(2);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
