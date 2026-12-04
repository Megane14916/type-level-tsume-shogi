#!/usr/bin/env node
/**
 * ベンチマーク結果集計・Markdown/JSON レポート生成 CLI（`npm run bench:report`、Phase 6-A Section 11）
 *
 * 分母・分子を明示した 13 指標、探索深さ不足問題の分離、および
 * 手数別・ルール別・残り駒補完有無別・出典別・テンプレート別・特徴別・探索設定別の集計を出力する。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type {
  BenchmarkCategory,
  BenchmarkRecord,
  BenchmarkRunMeta,
} from "./types.ts";

export type LoadedBenchmarkRun = {
  meta: BenchmarkRunMeta | null;
  records: BenchmarkRecord[];
};

export function loadBenchmarkRun(inputPath: string): LoadedBenchmarkRun {
  const resolved = path.resolve(inputPath);
  if (fs.statSync(resolved).isDirectory()) {
    const jsonPath = path.join(resolved, "results.json");
    if (fs.existsSync(jsonPath)) {
      return JSON.parse(fs.readFileSync(jsonPath, "utf8")) as LoadedBenchmarkRun;
    }
    const metaPath = path.join(resolved, "meta.json");
    const jsonlPath = path.join(resolved, "results.jsonl");
    const meta = fs.existsSync(metaPath)
      ? (JSON.parse(fs.readFileSync(metaPath, "utf8")) as BenchmarkRunMeta)
      : null;
    const records = fs.existsSync(jsonlPath)
      ? fs
          .readFileSync(jsonlPath, "utf8")
          .split(/\r?\n/)
          .filter(Boolean)
          .map((l) => JSON.parse(l) as BenchmarkRecord)
      : [];
    return { meta, records };
  }
  const raw = JSON.parse(fs.readFileSync(resolved, "utf8")) as
    | LoadedBenchmarkRun
    | BenchmarkRecord[];
  if (Array.isArray(raw)) {
    return { meta: null, records: raw };
  }
  return raw;
}

export type MetricSummary = {
  count: number;
  median: number | null;
  mean: number | null;
  p90: number | null;
  max: number | null;
};

export function summarizeNumbers(values: number[]): MetricSummary {
  if (values.length === 0) {
    return { count: 0, median: null, mean: null, p90: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  const med = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / n;
  const p90Idx = Math.min(n - 1, Math.floor((n - 1) * 0.9));
  return {
    count: n,
    median: Number(med.toFixed(4)),
    mean: Number(mean.toFixed(4)),
    p90: Number(sorted[p90Idx].toFixed(4)),
    max: Number(sorted[n - 1].toFixed(4)),
  };
}

export type RatioMetric = {
  numerator: number;
  denominator: number;
  pct: number | null;
};

function makeRatio(numerator: number, denominator: number): RatioMetric {
  return {
    numerator,
    denominator,
    pct: denominator > 0 ? Number(((numerator / denominator) * 100).toFixed(1)) : null,
  };
}

export type DetailedRates = {
  overallSuccessRate: RatioMetric;
  verifiedExpectedSuccessRate: RatioMetric;
  withinConfiguredDepthSuccessRate: RatioMetric;
  decidedAccuracyRate: RatioMetric;
  incorrectRate: RatioMetric;
  unverifiedRate: RatioMetric;
  depthLimitRate: RatioMetric;
  nodeLimitRate: RatioMetric;
  compilerLimitRate: RatioMetric;
  perfTimeoutRate: RatioMetric;
  extractTimeoutRate: RatioMetric;
  internalErrorRate: RatioMetric;
  shortestVerifiedRate: RatioMetric;
  firstMovesVerifiedRate: RatioMetric;
};

export type BucketSummary = {
  label: string;
  total: number;
  counts: Record<BenchmarkCategory, number>;
  perfTimeouts: number;
  extractTimeouts: number;
  perfCompilerLimits: number;
  extractCompilerLimits: number;
  beyondConfiguredDepth: number;
  withinConfiguredDepth: number;
  correctRate: number;
  rates: DetailedRates;
  correctOnly: {
    processTimeMs: MetricSummary;
    checkTimeSec: MetricSummary;
    totalTimeSec: MetricSummary;
    instantiations: MetricSummary;
    types: MetricSummary;
    memoryUsedKB: MetricSummary;
  };
  allCompleted: {
    processTimeMs: MetricSummary;
    checkTimeSec: MetricSummary;
    instantiations: MetricSummary;
    memoryUsedKB: MetricSummary;
  };
};

const ALL_CATEGORIES: BenchmarkCategory[] = [
  "correct",
  "incorrect",
  "depth-limit",
  "node-limit",
  "invalid-position",
  "internal-error",
  "compiler-limit",
  "compiler-error",
  "timeout",
  "out-of-memory",
  "unverified",
];

function isExpectedVerified(r: BenchmarkRecord): boolean {
  if (!r.expected) return false;
  if (r.expected.status === "solved") return Boolean(r.expected.verification?.shortestVerified);
  if (r.expected.status === "no-mate") return Boolean(r.expected.verification?.noMateProven);
  return false;
}

function isBeyondConfiguredDepth(r: BenchmarkRecord): boolean {
  return (
    r.expected?.status === "solved" &&
    r.expected.mateIn !== undefined &&
    r.expected.mateIn > r.config.maxDepth
  );
}

function summarizeBucket(label: string, records: BenchmarkRecord[]): BucketSummary {
  const counts = Object.fromEntries(ALL_CATEGORIES.map((c) => [c, 0])) as Record<
    BenchmarkCategory,
    number
  >;
  let perfTimeouts = 0;
  let extractTimeouts = 0;
  let perfCompilerLimits = 0;
  let extractCompilerLimits = 0;
  let beyondConfiguredDepth = 0;
  let withinConfiguredDepth = 0;
  let withinConfiguredDepthCorrect = 0;
  let verifiedExpectedCount = 0;
  let expectedSolvedCount = 0;
  let shortestVerifiedCount = 0;
  let firstMovesVerifiedCount = 0;

  for (const r of records) {
    counts[r.category] = (counts[r.category] ?? 0) + 1;
    if (r.category === "timeout") {
      if (r.failureStage === "extraction") extractTimeouts++;
      else perfTimeouts++;
    }
    if (r.category === "compiler-limit") {
      if (r.failureStage === "extraction") extractCompilerLimits++;
      else perfCompilerLimits++;
    }
    if (isExpectedVerified(r)) verifiedExpectedCount++;
    if (r.expected?.status === "solved") {
      expectedSolvedCount++;
      if (r.expected.verification?.shortestVerified) shortestVerifiedCount++;
      if (r.expected.verification?.firstMovesVerified) firstMovesVerifiedCount++;
    }
    if (isBeyondConfiguredDepth(r)) {
      beyondConfiguredDepth++;
    } else {
      withinConfiguredDepth++;
      if (r.category === "correct") withinConfiguredDepthCorrect++;
    }
  }

  const total = records.length;
  const decided = counts.correct + counts.incorrect;
  const rates: DetailedRates = {
    overallSuccessRate: makeRatio(counts.correct, total),
    verifiedExpectedSuccessRate: makeRatio(counts.correct, verifiedExpectedCount),
    withinConfiguredDepthSuccessRate: makeRatio(withinConfiguredDepthCorrect, withinConfiguredDepth),
    decidedAccuracyRate: makeRatio(counts.correct, decided),
    incorrectRate: makeRatio(counts.incorrect, total),
    unverifiedRate: makeRatio(counts.unverified, total),
    depthLimitRate: makeRatio(counts["depth-limit"], total),
    nodeLimitRate: makeRatio(counts["node-limit"], total),
    compilerLimitRate: makeRatio(counts["compiler-limit"], total),
    perfTimeoutRate: makeRatio(perfTimeouts, total),
    extractTimeoutRate: makeRatio(extractTimeouts, total),
    internalErrorRate: makeRatio(counts["internal-error"], total),
    shortestVerifiedRate: makeRatio(shortestVerifiedCount, expectedSolvedCount),
    firstMovesVerifiedRate: makeRatio(firstMovesVerifiedCount, expectedSolvedCount),
  };

  const correctRecs = records.filter((r) => r.category === "correct");
  const nonTimeoutRecs = records.filter((r) => !r.timedOut && !r.outOfMemory);

  const pickNums = (list: BenchmarkRecord[], fn: (r: BenchmarkRecord) => number | null) =>
    list.map(fn).filter((v): v is number => v !== null && Number.isFinite(v));

  const memOf = (r: BenchmarkRecord) => r.memoryUsedKB ?? r.diagnostics.memoryUsedKB;

  return {
    label,
    total,
    counts,
    perfTimeouts,
    extractTimeouts,
    perfCompilerLimits,
    extractCompilerLimits,
    beyondConfiguredDepth,
    withinConfiguredDepth,
    correctRate: total > 0 ? Number(((counts.correct / total) * 100).toFixed(1)) : 0,
    rates,
    correctOnly: {
      processTimeMs: summarizeNumbers(pickNums(correctRecs, (r) => r.processTimeMs)),
      checkTimeSec: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.checkTimeSec)),
      totalTimeSec: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.totalTimeSec)),
      instantiations: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.instantiations)),
      types: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.types)),
      memoryUsedKB: summarizeNumbers(pickNums(correctRecs, memOf)),
    },
    allCompleted: {
      processTimeMs: summarizeNumbers(pickNums(nonTimeoutRecs, (r) => r.processTimeMs)),
      checkTimeSec: summarizeNumbers(pickNums(nonTimeoutRecs, (r) => r.diagnostics.checkTimeSec)),
      instantiations: summarizeNumbers(
        pickNums(nonTimeoutRecs, (r) => r.diagnostics.instantiations),
      ),
      memoryUsedKB: summarizeNumbers(pickNums(nonTimeoutRecs, memOf)),
    },
  };
}

function mateBucketOf(r: BenchmarkRecord): string {
  if (!r.expected) return "unverified";
  if (r.expected.status === "no-mate") return "no-mate";
  if (r.expected.status === "solved" && r.expected.mateIn !== undefined) {
    return r.expected.mateIn >= 17 ? "17+" : String(r.expected.mateIn);
  }
  return r.expected.status;
}

function groupByKey(
  records: BenchmarkRecord[],
  keyFn: (r: BenchmarkRecord) => string,
  sortFn?: (a: string, b: string) => number,
): BucketSummary[] {
  const m = new Map<string, BenchmarkRecord[]>();
  for (const r of records) {
    const k = keyFn(r);
    const arr = m.get(k) ?? [];
    arr.push(r);
    m.set(k, arr);
  }
  const keys = Array.from(m.keys());
  if (sortFn) keys.sort(sortFn);
  else keys.sort();
  return keys.map((k) => summarizeBucket(k, m.get(k)!));
}

export type ReportData = {
  meta: BenchmarkRunMeta | null;
  overall: BucketSummary;
  byAlgorithm: BucketSummary[];
  byMateIn: BucketSummary[];
  byRules: BucketSummary[];
  byFillDefenderHand: BucketSummary[];
  bySource: BucketSummary[];
  byTemplate: BucketSummary[];
  byPreset: BucketSummary[];
  byTag: BucketSummary[];
  incorrectIds: string[];
  compilerLimitIds: string[];
  timeoutIds: string[];
};

const KEY_TAGS = [
  "single-line",
  "high-attack-branching",
  "high-defense-branching",
  "interposition",
  "move-interposition",
  "useless-interposition",
  "distant-interposition",
  "discovered-check",
  "double-check",
  "major-piece",
  "promotion-choice",
  "drop-pawn-mate-avoidance",
  "dual-king",
  "counter-check",
  "multiple-first-moves",
  "extra-pieces",
  "white-attacker",
];

export function buildReport(run: LoadedBenchmarkRun): ReportData {
  const overall = summarizeBucket("ALL", run.records);

  const mateOrder = (k: string) => {
    if (k === "17+") return 17;
    if (k === "no-mate") return 900;
    if (k === "unverified") return 999;
    const n = Number(k);
    return Number.isNaN(n) ? 950 : n;
  };
  const byAlgorithm = groupByKey(run.records, (r) => r.config.algorithm ?? "iddfs (implicit)");
  const byMateIn = groupByKey(run.records, mateBucketOf, (a, b) => mateOrder(a) - mateOrder(b));
  const byRules = groupByKey(run.records, (r) => r.config.rules);
  const byFillDefenderHand = groupByKey(run.records, (r) =>
    r.config.fillDefenderHand ? "fillDefenderHand=true" : "fillDefenderHand=false",
  );
  const bySource = groupByKey(run.records, (r) => r.sourceName ?? "unknown");
  const byTemplate = groupByKey(run.records, (r) => r.template ?? r.sourceName ?? "unknown");
  const byPreset = groupByKey(
    run.records,
    (r) => `${r.config.preset ?? "custom"}(d=${r.config.maxDepth},n=${r.config.maxNodes})`,
  );

  const byTag: BucketSummary[] = [];
  for (const tag of KEY_TAGS) {
    const recs = run.records.filter((r) => r.tags.includes(tag));
    if (recs.length > 0) {
      byTag.push(summarizeBucket(tag, recs));
    }
  }

  return {
    meta: run.meta,
    overall,
    byAlgorithm,
    byMateIn,
    byRules,
    byFillDefenderHand,
    bySource,
    byTemplate,
    byPreset,
    byTag,
    incorrectIds: run.records.filter((r) => r.category === "incorrect").map((r) => r.id),
    compilerLimitIds: run.records.filter((r) => r.category === "compiler-limit").map((r) => r.id),
    timeoutIds: run.records.filter((r) => r.category === "timeout").map((r) => r.id),
  };
}

function fmtNum(v: number | null, digits = 2): string {
  if (v === null) return "-";
  return digits === 0 ? Math.round(v).toLocaleString("en-US") : v.toFixed(digits);
}

function fmtRatio(r: RatioMetric): string {
  const pct = r.pct === null ? "-" : `${r.pct.toFixed(1)}%`;
  return `${r.numerator}/${r.denominator} (${pct})`;
}

export function renderReportMarkdown(report: ReportData): string {
  const lines: string[] = [];
  const m = report.meta;
  lines.push(`# ベンチマーク実行レポート`);
  lines.push("");
  if (m) {
    lines.push(`- **Dataset**: \`${m.dataset}\` (SHA-256: \`${m.datasetSha256.slice(0, 12)}\`)`);
    lines.push(
      `- **Config**: algorithm=\`${m.config.algorithm ?? "iddfs (implicit)"}\`, preset=\`${m.config.preset ?? "custom"}\`, rules=\`${m.config.rules}\`, fillMode=\`${String(m.fillDefenderHandMode ?? m.config.fillDefenderHand)}\`, maxDepth=\`${m.config.maxDepth}\`, maxNodes=\`${m.config.maxNodes}\`, variations=\`${m.config.variations}\`, timeout=\`${m.timeoutMs}ms\`, extractTimeout=\`${m.extractTimeoutMs ?? m.timeoutMs}ms\`, jobs=\`${m.jobs}\`, repeats=\`${m.repeats ?? 1}\``,
    );
    lines.push(
      `- **Environment**: TS \`${m.tsVersion}\`, Node \`${m.nodeVersion}\`, OS \`${m.os}\`, CPU \`${m.cpu}\`, RAM \`${m.totalMemoryGB} GB\`, commit \`${m.gitCommit}\` (src=\`${m.srcHash ?? "-"}\`, measurement=\`${m.measurementHash ?? "-"}\`, evaluator=\`${m.evaluatorHash ?? "-"}\`, verifier=\`${m.verifierHash ?? "-"}\`, reporting=\`${m.reportingHash ?? "-"}\`)`,
    );
    if (m.config.variations) {
      lines.push(
        `- **Variations Verification Scope**: \`solutions\` / \`variations\` については合法性・連続王手・終端詰み・残持ち駒・初手/玉方応手の網羅性を外部検証済み。一方、各変化手順途中のミニマックス最適性（強制詰み・攻め方最短・玉方最長）および2手目以降の下位変化は未検証。`,
      );
    }
    if (m.overhead) {
      lines.push(
        `- **Overhead Baselines**: 空ファイル \`${m.overhead.emptyFile.processTimeMs}ms\` (total=\`${fmtNum(m.overhead.emptyFile.diagnostics.totalTimeSec)}s\`, types=\`${fmtNum(m.overhead.emptyFile.diagnostics.types, 0)}\`), import のみ \`${m.overhead.importOnlyFile.processTimeMs}ms\` (total=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.totalTimeSec)}s\`, check=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.checkTimeSec)}s\`, types=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.types, 0)}\`, inst=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.instantiations, 0)}\`)`,
      );
    }
    lines.push("");
  }

  const ov = report.overall;
  lines.push(`## 全体サマリー（${ov.total} 問）`);
  lines.push("");
  lines.push(`| 指標 | 分子/分母 (割合) |`);
  lines.push(`|---|---:|`);
  lines.push(`| 全評価対象に対する求解成功率 (\`correct / total\`) | ${fmtRatio(ov.rates.overallSuccessRate)} |`);
  lines.push(`| 正解検証済み問題に対する求解成功率 (\`correct / verifiedExpected\`) | ${fmtRatio(ov.rates.verifiedExpectedSuccessRate)} |`);
  lines.push(`| 設定探索深さ到達可能問題に対する求解成功率 (\`mateIn <= maxDepth\` または不詰) | ${fmtRatio(ov.rates.withinConfiguredDepthSuccessRate)} |`);
  lines.push(`| 確定解答の正答率 (\`correct / (correct + incorrect)\`) | ${fmtRatio(ov.rates.decidedAccuracyRate)} |`);
  lines.push(`| 誤答率 (\`incorrect / total\`) | ${fmtRatio(ov.rates.incorrectRate)} |`);
  lines.push(`| 未検証率 (\`unverified / total\`) | ${fmtRatio(ov.rates.unverifiedRate)} |`);
  lines.push(`| 深さ上限到達率 (\`depth-limit / total\`) | ${fmtRatio(ov.rates.depthLimitRate)} |`);
  lines.push(`| ノード上限到達率 (\`node-limit / total\`) | ${fmtRatio(ov.rates.nodeLimitRate)} |`);
  lines.push(`| コンパイラ制限到達率 (\`compiler-limit / total\`, perf=${ov.perfCompilerLimits} / extract=${ov.extractCompilerLimits}) | ${fmtRatio(ov.rates.compilerLimitRate)} |`);
  lines.push(`| 性能測定時タイムアウト率 | ${fmtRatio(ov.rates.perfTimeoutRate)} |`);
  lines.push(`| 解答抽出時タイムアウト率 | ${fmtRatio(ov.rates.extractTimeoutRate)} |`);
  lines.push(`| 内部エラー発生率 (\`internal-error / total\`) | ${fmtRatio(ov.rates.internalErrorRate)} |`);
  lines.push(`| 最短性の検証率（期待詰み問題中） | ${fmtRatio(ov.rates.shortestVerifiedRate)} |`);
  lines.push(`| 全最短初手の検証率（期待詰み問題中） | ${fmtRatio(ov.rates.firstMovesVerifiedRate)} |`);
  lines.push("");

  if (ov.beyondConfiguredDepth > 0) {
    lines.push(
      `> [!NOTE] 全 ${ov.total} 問のうち **${ov.beyondConfiguredDepth} 問** は期待手数が設定 \`maxDepth\` を超過しており、設定上の探索深さでは原理的に解答不可能です（到達可能問題: ${ov.withinConfiguredDepth} 問）。`,
    );
    lines.push("");
  }

  lines.push(
    `- **正解のみ（${ov.correctOnly.processTimeMs.count} 問）**: processTime 中央値 \`${fmtNum(ov.correctOnly.processTimeMs.median, 0)}ms\` (p90 \`${fmtNum(ov.correctOnly.processTimeMs.p90, 0)}ms\`), checkTime 中央値 \`${fmtNum(ov.correctOnly.checkTimeSec.median)}s\`, Instantiations 中央値 \`${fmtNum(ov.correctOnly.instantiations.median, 0)}\`, TS Memory used 中央値 \`${fmtNum(ov.correctOnly.memoryUsedKB.median, 0)} KB\``,
  );
  lines.push("");

  const renderTable = (title: string, colHeader: string, buckets: BucketSummary[]) => {
    if (buckets.length === 0) return;
    lines.push(`## ${title}`);
    lines.push("");
    lines.push(
      `| ${colHeader} | 問題数 | 正解 | 正解率 | 不正解 | 未検証 | Depth制限 | Node制限 | Comp制限 | PerfTO | ExtTO | 正解Check中央値(s) | 正解Inst中央値 | 正解TSMem中央値(KB) |`,
    );
    lines.push(`|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
    for (const b of buckets) {
      lines.push(
        `| ${b.label} | ${b.total} | ${b.counts.correct} | ${b.correctRate.toFixed(1)}% | ${b.counts.incorrect} | ${b.counts.unverified} | ${b.counts["depth-limit"]} | ${b.counts["node-limit"]} | ${b.counts["compiler-limit"]} | ${b.perfTimeouts} | ${b.extractTimeouts} | ${fmtNum(b.correctOnly.checkTimeSec.median)} | ${fmtNum(b.correctOnly.instantiations.median, 0)} | ${fmtNum(b.correctOnly.memoryUsedKB.median, 0)} |`,
      );
    }
    lines.push("");
  };

  renderTable("探索アルゴリズム別集計", "アルゴリズム", report.byAlgorithm);
  renderTable("手数別集計", "手数", report.byMateIn);
  renderTable("残り駒補完の有無別集計", "補完設定", report.byFillDefenderHand);
  renderTable("ルールモード別集計", "ルール", report.byRules);
  renderTable("出典・生成テンプレート別集計", "出典/テンプレート", report.byTemplate);
  renderTable("特徴タグ別集計", "タグ", report.byTag);

  if (report.incorrectIds.length > 0) {
    lines.push(`## 不正解一覧`);
    lines.push(report.incorrectIds.map((id) => `- \`${id}\``).join("\n"));
    lines.push("");
  }
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let input = "";
  let format: "md" | "json" = "md";
  let outFile = "";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--format") format = args[++i] as "md" | "json";
    else if (args[i] === "--out") outFile = path.resolve(args[++i]);
    else if (!args[i].startsWith("-")) input = args[i];
  }
  if (!input) {
    console.error("Usage: node benchmarks/scripts/report.ts <result-dir-or-json> [--format md|json] [--out file]");
    process.exit(1);
  }
  const loaded = loadBenchmarkRun(input);
  const report = buildReport(loaded);
  const text = format === "json" ? JSON.stringify(report, null, 2) + "\n" : renderReportMarkdown(report);
  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, text, "utf8");
    console.log(`[bench:report] Saved -> ${outFile}`);
  } else {
    process.stdout.write(text);
  }
}
