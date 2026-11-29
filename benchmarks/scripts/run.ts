#!/usr/bin/env node
/**
 * 型レベル詰将棋ソルバー ベンチマーク実行 CLI（Phase 6-A）
 *
 * 1問題ごとに独立した一時 TS ファイルを生成し、独立した `tsc` プロセスで
 * `--noEmit --extendedDiagnostics` を計測した上で、コンパイル成功時は
 * `--declaration --emitDeclarationOnly` で `Solve` の評価結果型を抽出して
 * 外部検証済み期待値および `cshogi` と照合する。
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { getEngineInfo, validateSolutionExternal } from "../reference/adapter.ts";
import { classifyBenchmarkOutcome } from "./diagnostics.ts";
import {
  extractEvaluatedType,
  generateExtractWrapperSource,
  generatePerfBenchmarkSource,
  getTypeScriptVersion,
  REPO_ROOT,
  runPerfCompile,
  type TscExecResult,
} from "./tsc-runner.ts";
import type {
  BenchmarkCategory,
  BenchmarkRecord,
  BenchmarkRunMeta,
  DatasetProblem,
  ExtractedSolveAnswer,
  RulesMode,
  SearchConfig,
  TscDiagnostics,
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
  jobs: number;
  repeats: number;
  outDir: string;
  resume: boolean;
  retryFailed: boolean;
  skipExtract: boolean;
  skipOverhead: boolean;
  validateWithEngine: boolean;
  quiet: boolean;
};

function parseArgs(argv: string[]): RunnerOptions {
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
  let jobs = 1;
  let repeats = 1;
  let outDir = "";
  let resume = false;
  let retryFailed = false;
  let skipExtract = false;
  let skipOverhead = false;
  let validateWithEngine = true;
  let quiet = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dataset") dataset = argv[++i];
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
    else if (a === "--jobs") jobs = Math.max(1, Number(argv[++i]));
    else if (a === "--repeats") repeats = Math.max(1, Number(argv[++i]));
    else if (a === "--out") outDir = path.resolve(argv[++i]);
    else if (a === "--resume") resume = true;
    else if (a === "--retry-failed") retryFailed = true;
    else if (a === "--skip-extract") skipExtract = true;
    else if (a === "--skip-overhead") skipOverhead = true;
    else if (a === "--no-engine-validate") validateWithEngine = false;
    else if (a === "--quiet") quiet = true;
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node benchmarks/scripts/run.ts [options]
  --dataset <smoke|development|evaluation|stress|path>
  --preset <default|small|medium|large|stress>
  --rules <all-defenses|tsume>
  --max-depth <n>  --max-nodes <n>
  --fill-defender-hand <auto|true|false>
  --variations | --no-variations
  --id <id1,id2>   --mate-in <1,3,5,no-mate>   --tag <tag>   --limit <n>
  --timeout <ms>   --jobs <n>   --repeats <n>
  --out <dir>      --resume     --retry-failed
  --skip-extract   --skip-overhead   --no-engine-validate`);
      process.exit(0);
    }
  }

  const presetCfg = PRESETS[preset] ?? PRESETS.default;
  const maxDepth = maxDepthOverride ?? presetCfg.maxDepth;
  const maxNodes = maxNodesOverride ?? presetCfg.maxNodes;

  if (!outDir) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const dsName = path.basename(dataset, ".json");
    outDir = path.join(BENCH_DIR, "results", `${stamp}_${dsName}_${preset}_${rules}`);
  }

  return {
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
    jobs,
    repeats,
    outDir,
    resume,
    retryFailed,
    skipExtract,
    skipOverhead,
    validateWithEngine,
    quiet,
  };
}

function resolveDatasetPath(datasetArg: string): string {
  const known = new Set(["smoke", "development", "evaluation", "stress"]);
  if (known.has(datasetArg)) {
    return path.join(BENCH_DIR, "datasets", `${datasetArg}.json`);
  }
  return path.resolve(datasetArg);
}

function sha256File(filePath: string): string {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(filePath));
  return h.digest("hex");
}

function getGitCommit(): string {
  try {
    const commit = execSync("git rev-parse --short=12 HEAD", {
      cwd: REPO_ROOT,
      encoding: "utf8",
    }).trim();
    const dirty =
      execSync("git status --porcelain", { cwd: REPO_ROOT, encoding: "utf8" }).trim().length > 0;
    return dirty ? `${commit}-dirty` : commit;
  } catch {
    return "unknown";
  }
}

export function computeSrcTreeHash(srcDir = path.join(REPO_ROOT, "src")): string {
  const h = crypto.createHash("sha256");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".ts")) files.push(full);
    }
  };
  if (fs.existsSync(srcDir)) walk(srcDir);
  files.sort();
  for (const f of files) {
    h.update(path.relative(srcDir, f).replace(/\\/g, "/"));
    h.update("\0");
    h.update(fs.readFileSync(f));
    h.update("\0");
  }
  return h.digest("hex").slice(0, 16);
}

export function computeRunFingerprint(parts: {
  gitCommit: string;
  srcHash?: string;
  tsVersion: string;
  datasetSha256: string;
  rules: RulesMode;
  maxDepth: number;
  maxNodes: number;
  fillDefenderHand: "auto" | boolean;
  variations: boolean;
  timeoutMs: number;
  repeats?: number;
  jobs?: number;
  skipExtract?: boolean;
  validateWithEngine?: boolean;
}): string {
  return crypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 24);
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

function normalizeExtractedAnswer(val: unknown): ExtractedSolveAnswer | null {
  if (!val || typeof val !== "object") return null;
  const obj = val as Record<string, unknown>;
  if (typeof obj.status !== "string") return null;

  const ans: ExtractedSolveAnswer = { status: obj.status };
  if (typeof obj.mateIn === "number") ans.mateIn = obj.mateIn;
  if (Array.isArray(obj.solution)) {
    ans.solution = obj.solution.filter((x): x is string => typeof x === "string");
  }
  if (Array.isArray(obj.firstMoves)) {
    ans.firstMoves = obj.firstMoves.filter((x): x is string => typeof x === "string");
  }
  if (typeof obj.reason === "string") ans.reason = obj.reason;
  if (typeof obj.hasExtraPieces === "boolean") ans.hasExtraPieces = obj.hasExtraPieces;
  if (typeof obj.hasMultipleShortestFirstMoves === "boolean") {
    ans.hasMultipleShortestFirstMoves = obj.hasMultipleShortestFirstMoves;
  }
  if (typeof obj.hasMultipleSolutions === "boolean") {
    ans.hasMultipleSolutions = obj.hasMultipleSolutions;
  }
  if (Array.isArray(obj.solutions)) ans.solutions = obj.solutions;
  if (Array.isArray(obj.variations)) ans.variations = obj.variations;
  return ans;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export async function runSingleProblem(
  problem: DatasetProblem,
  opts: {
    datasetName: string;
    preset: string;
    rules: RulesMode;
    maxDepth: number;
    maxNodes: number;
    fillDefenderHand: "auto" | boolean;
    variations: boolean;
    timeoutMs: number;
    repeats: number;
    skipExtract: boolean;
    validateWithEngine: boolean;
    fingerprint: string;
    workBaseDir: string;
  },
): Promise<BenchmarkRecord> {
  const fillDef =
    opts.fillDefenderHand === "auto"
      ? (problem.fillDefenderHand ?? true)
      : opts.fillDefenderHand;

  const config: SearchConfig = {
    preset: opts.preset,
    rules: opts.rules,
    maxDepth: opts.maxDepth,
    maxNodes: opts.maxNodes,
    fillDefenderHand: fillDef,
    variations: opts.variations,
  };

  const slug = problem.id.replace(/[^a-zA-Z0-9_-]/g, "_");
  const probDir = path.join(opts.workBaseDir, slug);
  fs.mkdirSync(probDir, { recursive: true });

  const perfTsPath = path.join(probDir, "perf.ts");
  fs.writeFileSync(
    perfTsPath,
    generatePerfBenchmarkSource(problem.sfen, config, SRC_IMPORT_PATH),
    "utf8",
  );

  const perfRuns: TscExecResult[] = [];
  for (let r = 0; r < opts.repeats; r++) {
    const pr = await runPerfCompile(perfTsPath, opts.timeoutMs);
    perfRuns.push(pr);
    if (pr.timedOut || pr.outOfMemory || pr.exitCode !== 0) break;
  }

  const sortedByWall = [...perfRuns].sort((a, b) => a.processTimeMs - b.processTimeMs);
  const repRun = sortedByWall[Math.floor(sortedByWall.length / 2)];
  const medianProcessMs = Math.round(median(perfRuns.map((r) => r.processTimeMs)));

  let actual: ExtractedSolveAnswer | null = null;
  let extractTimeMs: number | null = null;
  let extractParseError: string | null = null;

  if (!opts.skipExtract && !repRun.timedOut && !repRun.outOfMemory && repRun.exitCode === 0) {
    const extTsPath = path.join(probDir, "extract.ts");
    const extOutDir = path.join(probDir, "dts");
    fs.writeFileSync(
      extTsPath,
      generateExtractWrapperSource(problem.sfen, config, SRC_IMPORT_PATH),
      "utf8",
    );
    const extRes = await extractEvaluatedType(
      extTsPath,
      extOutDir,
      Math.max(opts.timeoutMs, 30_000),
    );
    extractTimeMs = extRes.exec.processTimeMs;
    if (extRes.ok) {
      actual = normalizeExtractedAnswer(extRes.value);
      if (!actual) {
        extractParseError = "Failed to normalize extracted Solve answer";
      }
    } else if (extRes.exec.timedOut) {
      extractParseError = `Declaration extraction timed out (${Math.round(extRes.exec.processTimeMs)}ms)`;
    } else if (extRes.exec.outOfMemory) {
      extractParseError = "Declaration extraction ran out of memory";
    } else if (extRes.exec.errorCodes.length > 0) {
      extractParseError = `Declaration extraction failed (${extRes.exec.errorCodes.join(", ")})`;
    } else {
      extractParseError = extRes.parseError ?? `Declaration extraction failed (exit=${extRes.exec.exitCode})`;
    }
  }

  // Cleanup per-problem temp dir
  try {
    fs.rmSync(probDir, { recursive: true, force: true });
  } catch {
    // ignore
  }

  let externalValidation: BenchmarkRecord["externalValidation"] = null;
  if (
    opts.validateWithEngine &&
    actual?.status === "solved" &&
    actual.solution &&
    actual.mateIn !== undefined
  ) {
    try {
      const v = validateSolutionExternal({
        sfen: problem.sfen,
        answer: {
          status: "solved",
          mateIn: actual.mateIn,
          solution: actual.solution,
        },
        fillDefenderHand: fillDef,
        rules: opts.rules,
      });
      externalValidation = { valid: v.valid, checked: v.checked, issues: v.issues };
    } catch {
      externalValidation = null;
    }
  }

  const expected = problem.expected[opts.rules] ?? null;
  const classified = classifyBenchmarkOutcome({
    timedOut: repRun.timedOut,
    outOfMemory: repRun.outOfMemory,
    exitCode: repRun.exitCode,
    errorCodes: repRun.errorCodes,
    actual,
    expected,
    externalValidation,
    skipExtract: opts.skipExtract,
  });

  const correctnessReason =
    extractParseError && classified.category === "compiler-error"
      ? extractParseError
      : classified.reason;

  const checkTimes = perfRuns
    .map((r) => r.diagnostics.checkTimeSec)
    .filter((x): x is number => x !== null);
  const totalTimes = perfRuns
    .map((r) => r.diagnostics.totalTimeSec)
    .filter((x): x is number => x !== null);

  return {
    id: problem.id,
    sfen: problem.sfen,
    tags: problem.tags,
    dataset: opts.datasetName,
    config,
    expected,
    actual,
    category: classified.category,
    correctnessReason,
    diagnostics: repRun.diagnostics,
    processTimeMs: medianProcessMs,
    extractTimeMs,
    peakRssKB: repRun.diagnostics.memoryUsedKB,
    exitCode: repRun.exitCode,
    errorCodes: repRun.errorCodes,
    timedOut: repRun.timedOut,
    outOfMemory: repRun.outOfMemory,
    externalValidation,
    fingerprint: opts.fingerprint,
    measuredAt: new Date().toISOString(),
    repeats:
      opts.repeats > 1
        ? {
            count: perfRuns.length,
            medianCheckTimeSec: checkTimes.length > 0 ? Number(median(checkTimes).toFixed(4)) : null,
            medianTotalTimeSec: totalTimes.length > 0 ? Number(median(totalTimes).toFixed(4)) : null,
            medianProcessTimeMs: medianProcessMs,
            checkTimesSec: checkTimes,
          }
        : undefined,
  };
}

export function recordsToCsv(records: BenchmarkRecord[]): string {
  const headers = [
    "id",
    "category",
    "expectedStatus",
    "expectedMateIn",
    "actualStatus",
    "actualMateIn",
    "processTimeMs",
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
        r.category,
        r.expected?.status ?? "",
        r.expected?.mateIn ?? "",
        r.actual?.status ?? "",
        r.actual?.mateIn ?? "",
        r.processTimeMs,
        r.diagnostics.checkTimeSec ?? "",
        r.diagnostics.totalTimeSec ?? "",
        r.diagnostics.instantiations ?? "",
        r.diagnostics.types ?? "",
        r.diagnostics.memoryUsedKB ?? "",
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

  const datasetSha256 = sha256File(datasetPath);
  const allProblems = JSON.parse(fs.readFileSync(datasetPath, "utf8")) as DatasetProblem[];

  let selected = allProblems;
  if (opts.ids) {
    const idSet = new Set(opts.ids);
    selected = selected.filter((p) => idSet.has(p.id));
  }
  if (opts.mateInFilter) {
    const mf = new Set(opts.mateInFilter);
    selected = selected.filter((p) => {
      const exp = p.expected[opts.rules] ?? p.expected["all-defenses"];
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

  const tsVersion = await getTypeScriptVersion();
  const gitCommit = getGitCommit();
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

  const srcHash = computeSrcTreeHash();
  const fingerprint = computeRunFingerprint({
    gitCommit,
    srcHash,
    tsVersion,
    datasetSha256,
    rules: opts.rules,
    maxDepth: opts.maxDepth,
    maxNodes: opts.maxNodes,
    fillDefenderHand: opts.fillDefenderHand,
    variations: opts.variations,
    timeoutMs: opts.timeoutMs,
    repeats: opts.repeats,
    jobs: opts.jobs,
    skipExtract: opts.skipExtract,
    validateWithEngine: opts.validateWithEngine && engineInfo !== null,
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
  const RETRYABLE = new Set<BenchmarkCategory>([
    "timeout",
    "out-of-memory",
    "compiler-error",
    "internal-error",
  ]);
  if (opts.resume && fs.existsSync(metaPath) && fs.existsSync(jsonlPath)) {
    const prevMeta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as BenchmarkRunMeta;
    if (prevMeta.fingerprint !== fingerprint) {
      console.error(
        `[bench] ERROR: --resume refused because fingerprint differs (prev=${prevMeta.fingerprint}, cur=${fingerprint})`,
      );
      process.exit(1);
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
    runId,
    fingerprint,
    gitCommit,
    tsVersion,
    nodeVersion: process.version,
    engineInfo,
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    cpu: os.cpus()[0]?.model ?? "unknown",
    totalMemoryGB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
    dataset: datasetName,
    datasetVersion,
    datasetSha256,
    config: {
      preset: opts.preset,
      rules: opts.rules,
      maxDepth: opts.maxDepth,
      maxNodes: opts.maxNodes,
      fillDefenderHand: opts.fillDefenderHand === "auto" ? true : opts.fillDefenderHand,
      variations: opts.variations,
    },
    timeoutMs: opts.timeoutMs,
    jobs: opts.jobs,
    startedAt: new Date().toISOString(),
    overhead,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n", "utf8");

  if (!opts.quiet) {
    console.log(
      `[bench] Running ${selected.length} problems from ${datasetName} ` +
        `(preset=${opts.preset} depth=${opts.maxDepth} nodes=${opts.maxNodes} rules=${opts.rules} vars=${opts.variations} jobs=${opts.jobs} timeout=${opts.timeoutMs}ms)`,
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
      datasetName,
      preset: opts.preset,
      rules: opts.rules,
      maxDepth: opts.maxDepth,
      maxNodes: opts.maxNodes,
      fillDefenderHand: opts.fillDefenderHand,
      variations: opts.variations,
      timeoutMs: opts.timeoutMs,
      repeats: opts.repeats,
      skipExtract: opts.skipExtract,
      validateWithEngine: opts.validateWithEngine && engineInfo !== null,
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
          : (rec.actual?.status ?? (rec.timedOut ? "timeout" : rec.errorCodes[0] ?? "err"));
      const inst = rec.diagnostics.instantiations ?? "-";
      console.log(
        `  [${completed}/${selected.length}] ${rec.id} (exp=${expStr}) -> ${rec.category} [${actStr}] ${rec.processTimeMs}ms inst=${inst}`,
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
