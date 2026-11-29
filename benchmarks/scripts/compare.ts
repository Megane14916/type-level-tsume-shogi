#!/usr/bin/env node
/**
 * 2回のベンチマーク結果比較 CLI（`npm run bench:compare`）
 *
 * Phase 6-B での最適化前後を同一問題・同一設定で定量比較する。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadBenchmarkRun, summarizeNumbers } from "./report.ts";
import type { BenchmarkRecord, BenchmarkRunMeta } from "./types.ts";

export type ComparisonResult = {
  beforeMeta: BenchmarkRunMeta | null;
  afterMeta: BenchmarkRunMeta | null;
  warnings: string[];
  commonCount: number;
  beforeCorrect: number;
  afterCorrect: number;
  newlySolved: string[];
  regressed: { id: string; before: string; after: string }[];
  newIncorrect: string[];
  commonCorrectCount: number;
  metrics: {
    processTimeMs: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
    checkTimeSec: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
    totalTimeSec: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
    instantiations: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
    types: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
    memoryUsedKB: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null };
  };
};

function deltaPct(before: number | null, after: number | null): number | null {
  if (before === null || after === null || before === 0) return null;
  return Number((((after - before) / before) * 100).toFixed(2));
}

export function compareBenchmarkRuns(
  beforePath: string,
  afterPath: string,
): ComparisonResult {
  const before = loadBenchmarkRun(beforePath);
  const after = loadBenchmarkRun(afterPath);
  const warnings: string[] = [];

  if (before.meta && after.meta) {
    if (before.meta.datasetSha256 !== after.meta.datasetSha256) {
      warnings.push(
        `Dataset SHA-256 differs: before=${before.meta.datasetSha256.slice(0, 12)}, after=${after.meta.datasetSha256.slice(0, 12)}`,
      );
    }
    if (
      before.meta.config.rules !== after.meta.config.rules ||
      before.meta.config.maxDepth !== after.meta.config.maxDepth ||
      before.meta.config.maxNodes !== after.meta.config.maxNodes ||
      before.meta.config.variations !== after.meta.config.variations ||
      before.meta.config.fillDefenderHand !== after.meta.config.fillDefenderHand ||
      before.meta.timeoutMs !== after.meta.timeoutMs
    ) {
      warnings.push(
        "Search config (rules/maxDepth/maxNodes/variations/fillDefenderHand/timeoutMs) differs between before and after",
      );
    }
    if (before.meta.tsVersion !== after.meta.tsVersion) {
      warnings.push(
        `TypeScript version differs: before=${before.meta.tsVersion}, after=${after.meta.tsVersion}`,
      );
    }
  }

  const beforeMap = new Map<string, BenchmarkRecord>(before.records.map((r) => [r.id, r]));
  const afterMap = new Map<string, BenchmarkRecord>(after.records.map((r) => [r.id, r]));
  const commonIds = Array.from(beforeMap.keys()).filter((id) => afterMap.has(id));

  const newlySolved: string[] = [];
  const regressed: { id: string; before: string; after: string }[] = [];
  const newIncorrect: string[] = [];
  let beforeCorrect = 0;
  let afterCorrect = 0;
  const bothCorrect: [BenchmarkRecord, BenchmarkRecord][] = [];

  for (const id of commonIds) {
    const b = beforeMap.get(id)!;
    const a = afterMap.get(id)!;
    if (b.category === "correct") beforeCorrect++;
    if (a.category === "correct") afterCorrect++;

    if (b.category !== "correct" && a.category === "correct") {
      newlySolved.push(id);
    } else if (b.category === "correct" && a.category !== "correct") {
      regressed.push({ id, before: b.category, after: a.category });
    }
    if (a.category === "incorrect") {
      newIncorrect.push(id);
    }
    if (b.category === "correct" && a.category === "correct") {
      bothCorrect.push([b, a]);
    }
  }

  const compareMetric = (pick: (r: BenchmarkRecord) => number | null) => {
    const bVals = bothCorrect.map(([b]) => pick(b)).filter((x): x is number => x !== null);
    const aVals = bothCorrect.map(([, a]) => pick(a)).filter((x): x is number => x !== null);
    const bMed = summarizeNumbers(bVals).median;
    const aMed = summarizeNumbers(aVals).median;
    return { beforeMedian: bMed, afterMedian: aMed, deltaPct: deltaPct(bMed, aMed) };
  };

  return {
    beforeMeta: before.meta,
    afterMeta: after.meta,
    warnings,
    commonCount: commonIds.length,
    beforeCorrect,
    afterCorrect,
    newlySolved,
    regressed,
    newIncorrect,
    commonCorrectCount: bothCorrect.length,
    metrics: {
      processTimeMs: compareMetric((r) => r.processTimeMs),
      checkTimeSec: compareMetric((r) => r.diagnostics.checkTimeSec),
      totalTimeSec: compareMetric((r) => r.diagnostics.totalTimeSec),
      instantiations: compareMetric((r) => r.diagnostics.instantiations),
      types: compareMetric((r) => r.diagnostics.types),
      memoryUsedKB: compareMetric((r) => r.diagnostics.memoryUsedKB),
    },
  };
}

export function renderComparisonMarkdown(cmp: ComparisonResult): string {
  const lines: string[] = [];
  lines.push(`# ベンチマーク比較レポート`);
  lines.push("");
  if (cmp.warnings.length > 0) {
    lines.push(`> [!WARNING]`);
    for (const w of cmp.warnings) lines.push(`> - ${w}`);
    lines.push("");
  }
  lines.push(
    `- **共通問題数**: ${cmp.commonCount} 問`,
  );
  lines.push(
    `- **正解数**: Before \`${cmp.beforeCorrect}\` → After \`${cmp.afterCorrect}\` (差分: \`${cmp.afterCorrect - cmp.beforeCorrect >= 0 ? "+" : ""}${cmp.afterCorrect - cmp.beforeCorrect}\`)`,
  );
  lines.push(`- **新規解決**: ${cmp.newlySolved.length} 問 / **退行**: ${cmp.regressed.length} 問 / **After 不正解**: ${cmp.newIncorrect.length} 問`);
  lines.push("");
  lines.push(`## 共通正解問題（${cmp.commonCorrectCount} 問）の中央値比較`);
  lines.push("");
  lines.push(`| 指標 | Before 中央値 | After 中央値 | 変化率 |`);
  lines.push(`|---|---:|---:|---:|`);
  const row = (label: string, m: { beforeMedian: number | null; afterMedian: number | null; deltaPct: number | null }) => {
    const b = m.beforeMedian === null ? "-" : String(m.beforeMedian);
    const a = m.afterMedian === null ? "-" : String(m.afterMedian);
    const d = m.deltaPct === null ? "-" : `${m.deltaPct > 0 ? "+" : ""}${m.deltaPct}%`;
    lines.push(`| ${label} | ${b} | ${a} | ${d} |`);
  };
  row("processTime (ms)", cmp.metrics.processTimeMs);
  row("checkTime (s)", cmp.metrics.checkTimeSec);
  row("totalTime (s)", cmp.metrics.totalTimeSec);
  row("Instantiations", cmp.metrics.instantiations);
  row("Types", cmp.metrics.types);
  row("Memory used (KB)", cmp.metrics.memoryUsedKB);
  lines.push("");
  if (cmp.newlySolved.length > 0) {
    lines.push(`### 新規解決 (${cmp.newlySolved.length} 問)`);
    lines.push(cmp.newlySolved.map((id) => `- \`${id}\``).join("\n"));
    lines.push("");
  }
  if (cmp.regressed.length > 0) {
    lines.push(`### 退行 (${cmp.regressed.length} 問)`);
    lines.push(cmp.regressed.map((r) => `- \`${r.id}\`: \`${r.before}\` → \`${r.after}\``).join("\n"));
    lines.push("");
  }
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let format: "md" | "json" = "md";
  let outFile = "";
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--format") format = args[++i] as "md" | "json";
    else if (args[i] === "--out") outFile = path.resolve(args[++i]);
    else positional.push(args[i]);
  }
  if (positional.length < 2) {
    console.error("Usage: node benchmarks/scripts/compare.ts <before> <after> [--format md|json] [--out file]");
    process.exit(1);
  }
  const cmp = compareBenchmarkRuns(positional[0], positional[1]);
  const text = format === "json" ? JSON.stringify(cmp, null, 2) + "\n" : renderComparisonMarkdown(cmp);
  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, text, "utf8");
    console.log(`[bench:compare] Saved -> ${outFile}`);
  } else {
    process.stdout.write(text);
  }
}
