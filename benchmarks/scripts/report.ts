#!/usr/bin/env node
/**
 * ベンチマーク結果集計・Markdown/JSON レポート生成 CLI（`npm run bench:report`）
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

export type BucketSummary = {
  label: string;
  total: number;
  counts: Record<BenchmarkCategory, number>;
  correctRate: number;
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

function summarizeBucket(label: string, records: BenchmarkRecord[]): BucketSummary {
  const counts = Object.fromEntries(ALL_CATEGORIES.map((c) => [c, 0])) as Record<
    BenchmarkCategory,
    number
  >;
  for (const r of records) {
    counts[r.category] = (counts[r.category] ?? 0) + 1;
  }

  const correctRecs = records.filter((r) => r.category === "correct");
  const nonTimeoutRecs = records.filter((r) => !r.timedOut && !r.outOfMemory);

  const pickNums = (list: BenchmarkRecord[], fn: (r: BenchmarkRecord) => number | null) =>
    list.map(fn).filter((v): v is number => v !== null && Number.isFinite(v));

  return {
    label,
    total: records.length,
    counts,
    correctRate: records.length > 0 ? Number(((counts.correct / records.length) * 100).toFixed(1)) : 0,
    correctOnly: {
      processTimeMs: summarizeNumbers(pickNums(correctRecs, (r) => r.processTimeMs)),
      checkTimeSec: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.checkTimeSec)),
      totalTimeSec: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.totalTimeSec)),
      instantiations: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.instantiations)),
      types: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.types)),
      memoryUsedKB: summarizeNumbers(pickNums(correctRecs, (r) => r.diagnostics.memoryUsedKB)),
    },
    allCompleted: {
      processTimeMs: summarizeNumbers(pickNums(nonTimeoutRecs, (r) => r.processTimeMs)),
      checkTimeSec: summarizeNumbers(pickNums(nonTimeoutRecs, (r) => r.diagnostics.checkTimeSec)),
      instantiations: summarizeNumbers(
        pickNums(nonTimeoutRecs, (r) => r.diagnostics.instantiations),
      ),
      memoryUsedKB: summarizeNumbers(pickNums(nonTimeoutRecs, (r) => r.diagnostics.memoryUsedKB)),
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

export type ReportData = {
  meta: BenchmarkRunMeta | null;
  overall: BucketSummary;
  byMateIn: BucketSummary[];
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

  const mateGroups = new Map<string, BenchmarkRecord[]>();
  for (const r of run.records) {
    const bk = mateBucketOf(r);
    const arr = mateGroups.get(bk) ?? [];
    arr.push(r);
    mateGroups.set(bk, arr);
  }
  const mateOrder = (k: string) => {
    if (k === "17+") return 17;
    if (k === "no-mate") return 900;
    if (k === "unverified") return 999;
    const n = Number(k);
    return Number.isNaN(n) ? 950 : n;
  };
  const byMateIn = Array.from(mateGroups.entries())
    .sort((a, b) => mateOrder(a[0]) - mateOrder(b[0]))
    .map(([k, recs]) => summarizeBucket(k, recs));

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
    byMateIn,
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

export function renderReportMarkdown(report: ReportData): string {
  const lines: string[] = [];
  const m = report.meta;
  lines.push(`# ベンチマーク実行レポート`);
  lines.push("");
  if (m) {
    lines.push(`- **Dataset**: \`${m.dataset}\` (SHA-256: \`${m.datasetSha256.slice(0, 12)}\`)`);
    lines.push(
      `- **Config**: preset=\`${m.config.preset ?? "custom"}\`, rules=\`${m.config.rules}\`, maxDepth=\`${m.config.maxDepth}\`, maxNodes=\`${m.config.maxNodes}\`, variations=\`${m.config.variations}\`, timeout=\`${m.timeoutMs}ms\`, jobs=\`${m.jobs}\``,
    );
    lines.push(
      `- **Environment**: TS \`${m.tsVersion}\`, Node \`${m.nodeVersion}\`, OS \`${m.os}\`, CPU \`${m.cpu}\`, RAM \`${m.totalMemoryGB} GB\`, commit \`${m.gitCommit}\``,
    );
    if (m.overhead) {
      lines.push(
        `- **Overhead Baselines**: 空ファイル \`${m.overhead.emptyFile.processTimeMs}ms\` (total=\`${fmtNum(m.overhead.emptyFile.diagnostics.totalTimeSec)}s\`), import のみ \`${m.overhead.importOnlyFile.processTimeMs}ms\` (total=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.totalTimeSec)}s\`, types=\`${fmtNum(m.overhead.importOnlyFile.diagnostics.types, 0)}\`)`,
      );
    }
    lines.push("");
  }

  const ov = report.overall;
  lines.push(`## 全体サマリー（${ov.total} 問）`);
  lines.push("");
  lines.push(`| 分類 | 件数 | 割合 |`);
  lines.push(`|---|---:|---:|`);
  for (const cat of ALL_CATEGORIES) {
    if (ov.counts[cat] > 0 || cat === "correct" || cat === "incorrect") {
      const pct = ov.total > 0 ? ((ov.counts[cat] / ov.total) * 100).toFixed(1) : "0.0";
      lines.push(`| \`${cat}\` | ${ov.counts[cat]} | ${pct}% |`);
    }
  }
  lines.push("");
  lines.push(`- **正解のみ（${ov.correctOnly.processTimeMs.count} 問）**: processTime 中央値 \`${fmtNum(ov.correctOnly.processTimeMs.median, 0)}ms\` (p90 \`${fmtNum(ov.correctOnly.processTimeMs.p90, 0)}ms\`), checkTime 中央値 \`${fmtNum(ov.correctOnly.checkTimeSec.median)}s\`, Instantiations 中央値 \`${fmtNum(ov.correctOnly.instantiations.median, 0)}\`, Memory 中央値 \`${fmtNum(ov.correctOnly.memoryUsedKB.median, 0)} KB\``);
  lines.push("");

  lines.push(`## 手数別集計`);
  lines.push("");
  lines.push(
    `| 手数 | 問題数 | 正解 | 正解率 | 不正解 | Depth制限 | Node制限 | Comp制限 | Timeout | 正解Check中央値(s) | 正解Inst中央値 | 正解Mem中央値(KB) |`,
  );
  lines.push(`|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
  for (const b of report.byMateIn) {
    lines.push(
      `| ${b.label} | ${b.total} | ${b.counts.correct} | ${b.correctRate.toFixed(1)}% | ${b.counts.incorrect} | ${b.counts["depth-limit"]} | ${b.counts["node-limit"]} | ${b.counts["compiler-limit"]} | ${b.counts.timeout} | ${fmtNum(b.correctOnly.checkTimeSec.median)} | ${fmtNum(b.correctOnly.instantiations.median, 0)} | ${fmtNum(b.correctOnly.memoryUsedKB.median, 0)} |`,
    );
  }
  lines.push("");

  if (report.byTag.length > 0) {
    lines.push(`## 特徴タグ別集計`);
    lines.push("");
    lines.push(
      `| タグ | 問題数 | 正解 | 正解率 | Depth制限 | Node制限 | Comp制限 | Timeout | 正解Check中央値(s) | 正解Inst中央値 |`,
    );
    lines.push(`|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
    for (const b of report.byTag) {
      lines.push(
        `| \`${b.label}\` | ${b.total} | ${b.counts.correct} | ${b.correctRate.toFixed(1)}% | ${b.counts["depth-limit"]} | ${b.counts["node-limit"]} | ${b.counts["compiler-limit"]} | ${b.counts.timeout} | ${fmtNum(b.correctOnly.checkTimeSec.median)} | ${fmtNum(b.correctOnly.instantiations.median, 0)} |`,
      );
    }
    lines.push("");
  }

  if (report.incorrectIds.length > 0) {
    lines.push(`## 不正解一覧`);
    lines.push(report.incorrectIds.map((id) => `- \`${id}\``).join("\n"));
    lines.push("");
  }
  if (report.compilerLimitIds.length > 0) {
    lines.push(`## コンパイラ制限到達一覧 (${report.compilerLimitIds.length} 件)`);
    lines.push(report.compilerLimitIds.slice(0, 20).map((id) => `- \`${id}\``).join("\n"));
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
