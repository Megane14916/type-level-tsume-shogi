#!/usr/bin/env node
/**
 * 2回のベンチマーク結果比較 CLI（`npm run bench:compare`、Phase 6-A Section 7）
 *
 * 比較モード:
 *  - `--strict`（デフォルト）: 同一問題・同一測定条件での厳密な最適化比較。条件不一致は拒否（非ゼロ終了）。
 *  - `--allow-config-difference`: 探索設定（maxDepth/maxNodes/rules/fillDefenderHand/variations/timeoutMs）を意図的に変えた設定比較。
 *  - `--allow-env-difference`: 異なる TS バージョン・OS・CPU・並列数での参考比較。
 *
 * すべての性能指標は Before/After 双方で非 null 値が取得できている共通問題組（ペアワイズ）のみで中央値を比較する。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadBenchmarkRun, summarizeNumbers } from "./report.ts";
import type { BenchmarkRecord, BenchmarkRunMeta } from "./types.ts";

export type CompareMode = "strict" | "config-difference" | "env-difference";

export type PairedMetricComparison = {
  pairedCount: number;
  droppedForMissing: number;
  beforeMedian: number | null;
  afterMedian: number | null;
  deltaPct: number | null;
};

export type ExcludedProblem = {
  id: string;
  reason: string;
};

export type ComparisonResult = {
  mode: CompareMode;
  comparable: boolean;
  blockingMismatches: string[];
  warnings: string[];
  beforeMeta: BenchmarkRunMeta | null;
  afterMeta: BenchmarkRunMeta | null;
  beforeTotal: number;
  afterTotal: number;
  commonCount: number;
  excludedProblems: ExcludedProblem[];
  beforeCorrect: number;
  afterCorrect: number;
  newlySolved: string[];
  regressed: { id: string; before: string; after: string }[];
  newIncorrect: string[];
  commonCorrectCount: number;
  metrics: {
    processTimeMs: PairedMetricComparison;
    checkTimeSec: PairedMetricComparison;
    totalTimeSec: PairedMetricComparison;
    instantiations: PairedMetricComparison;
    types: PairedMetricComparison;
    memoryUsedKB: PairedMetricComparison;
  };
};

function deltaPct(before: number | null, after: number | null): number | null {
  if (before === null || after === null || before === 0) return null;
  return Number((((after - before) / before) * 100).toFixed(2));
}

function stableExpectedKey(r: BenchmarkRecord): string {
  if (!r.expected) return "null";
  return JSON.stringify({
    status: r.expected.status,
    mateIn: r.expected.mateIn ?? null,
    firstMoves: r.expected.firstMoves ? [...r.expected.firstMoves].sort() : null,
    shortestVerified: r.expected.verification?.shortestVerified ?? false,
    noMateProven: r.expected.verification?.noMateProven ?? false,
  });
}

export function compareBenchmarkRuns(
  beforePath: string,
  afterPath: string,
  options: {
    strict?: boolean;
    allowConfigDifference?: boolean;
    allowEnvDifference?: boolean;
  } = {},
): ComparisonResult {
  const before = loadBenchmarkRun(beforePath);
  const after = loadBenchmarkRun(afterPath);

  const allowConfig = Boolean(options.allowConfigDifference);
  const allowEnv = Boolean(options.allowEnvDifference);
  const strict = options.strict ?? (!allowConfig && !allowEnv);
  const mode: CompareMode = allowEnv
    ? "env-difference"
    : allowConfig
      ? "config-difference"
      : "strict";

  const blockingMismatches: string[] = [];
  const warnings: string[] = [];

  const addCheck = (
    category: "config" | "env" | "integrity",
    msg: string,
  ) => {
    if (category === "integrity") {
      if (strict) blockingMismatches.push(msg);
      else warnings.push(msg);
    } else if (category === "config") {
      if (allowConfig) warnings.push(`[config-diff] ${msg}`);
      else if (strict) blockingMismatches.push(msg);
      else warnings.push(msg);
    } else {
      if (allowEnv) warnings.push(`[env-diff] ${msg}`);
      else if (strict) blockingMismatches.push(msg);
      else warnings.push(msg);
    }
  };

  if (before.meta && after.meta) {
    const bm = before.meta;
    const am = after.meta;

    // Dataset & harness & verifier integrity
    if (bm.datasetSha256 !== am.datasetSha256) {
      addCheck(
        "integrity",
        `Dataset SHA-256 differs: before=${bm.datasetSha256.slice(0, 12)}, after=${am.datasetSha256.slice(0, 12)}`,
      );
    }
    if (bm.harnessHash && am.harnessHash && bm.harnessHash !== am.harnessHash) {
      addCheck(
        "integrity",
        `Benchmark harness hash differs: before=${bm.harnessHash}, after=${am.harnessHash}`,
      );
    }
    if (bm.verifierHash && am.verifierHash && bm.verifierHash !== am.verifierHash) {
      addCheck(
        "integrity",
        `External verifier hash differs: before=${bm.verifierHash}, after=${am.verifierHash}`,
      );
    }
    if (
      (bm.engineInfo?.cshogi ?? null) !== (am.engineInfo?.cshogi ?? null) ||
      (bm.validateWithEngine ?? null) !== (am.validateWithEngine ?? null)
    ) {
      addCheck(
        "integrity",
        `External validation condition differs: before=${bm.engineInfo?.cshogi ?? "none"}(enabled=${bm.validateWithEngine}), after=${am.engineInfo?.cshogi ?? "none"}(enabled=${am.validateWithEngine})`,
      );
    }
    if ((bm.skipExtract ?? false) !== (am.skipExtract ?? false)) {
      addCheck(
        "integrity",
        `skipExtract differs: before=${bm.skipExtract ?? false}, after=${am.skipExtract ?? false}`,
      );
    }

    // Search config checks
    if (bm.config.rules !== am.config.rules) {
      addCheck("config", `rules differs: before=${bm.config.rules}, after=${am.config.rules}`);
    }
    if (bm.config.maxDepth !== am.config.maxDepth) {
      addCheck("config", `maxDepth differs: before=${bm.config.maxDepth}, after=${am.config.maxDepth}`);
    }
    if (bm.config.maxNodes !== am.config.maxNodes) {
      addCheck("config", `maxNodes differs: before=${bm.config.maxNodes}, after=${am.config.maxNodes}`);
    }
    if (bm.config.variations !== am.config.variations) {
      addCheck(
        "config",
        `variations differs: before=${bm.config.variations}, after=${am.config.variations}`,
      );
    }
    const bFillMode = bm.fillDefenderHandMode ?? bm.config.fillDefenderHand;
    const aFillMode = am.fillDefenderHandMode ?? am.config.fillDefenderHand;
    if (bFillMode !== aFillMode) {
      addCheck(
        "config",
        `fillDefenderHandMode differs: before=${String(bFillMode)}, after=${String(aFillMode)}`,
      );
    }
    if (bm.timeoutMs !== am.timeoutMs) {
      addCheck("config", `timeoutMs differs: before=${bm.timeoutMs}, after=${am.timeoutMs}`);
    }
    if ((bm.extractTimeoutMs ?? bm.timeoutMs) !== (am.extractTimeoutMs ?? am.timeoutMs)) {
      addCheck(
        "config",
        `extractTimeoutMs differs: before=${bm.extractTimeoutMs ?? bm.timeoutMs}, after=${am.extractTimeoutMs ?? am.timeoutMs}`,
      );
    }
    if ((bm.repeats ?? 1) !== (am.repeats ?? 1)) {
      addCheck("config", `repeats differs: before=${bm.repeats ?? 1}, after=${am.repeats ?? 1}`);
    }

    // Environment & compiler checks
    if (bm.tsVersion !== am.tsVersion) {
      addCheck("env", `TypeScript version differs: before=${bm.tsVersion}, after=${am.tsVersion}`);
    }
    if (
      bm.compilerFlags &&
      am.compilerFlags &&
      JSON.stringify(bm.compilerFlags) !== JSON.stringify(am.compilerFlags)
    ) {
      addCheck("env", `Compiler flags differ between before and after`);
    }
    if (bm.jobs !== am.jobs) {
      addCheck("env", `Parallelism (jobs) differs: before=${bm.jobs}, after=${am.jobs}`);
    }
    if (bm.os !== am.os || bm.cpu !== am.cpu) {
      addCheck(
        "env",
        `Execution environment differs: before=${bm.os}/${bm.cpu}, after=${am.os}/${am.cpu}`,
      );
    }
  }

  const beforeMap = new Map<string, BenchmarkRecord>(before.records.map((r) => [r.id, r]));
  const afterMap = new Map<string, BenchmarkRecord>(after.records.map((r) => [r.id, r]));

  const excludedProblems: ExcludedProblem[] = [];
  const matchedPairs: [BenchmarkRecord, BenchmarkRecord][] = [];

  for (const [id, b] of beforeMap.entries()) {
    const a = afterMap.get(id);
    if (!a) {
      excludedProblems.push({ id, reason: "missing in after" });
      continue;
    }
    if (b.sfen !== a.sfen) {
      const msg = `${id}: SFEN differs (before='${b.sfen}', after='${a.sfen}')`;
      excludedProblems.push({ id, reason: "SFEN mismatch" });
      addCheck("integrity", msg);
      continue;
    }
    if (b.config.fillDefenderHand !== a.config.fillDefenderHand) {
      const msg = `${id}: fillDefenderHand differs (before=${b.config.fillDefenderHand}, after=${a.config.fillDefenderHand})`;
      excludedProblems.push({ id, reason: "fillDefenderHand mismatch" });
      addCheck("config", msg);
      continue;
    }
    if (!allowConfig && b.config.rules !== a.config.rules) {
      excludedProblems.push({ id, reason: "rules mismatch" });
      addCheck("config", `${id}: rules differs (${b.config.rules} vs ${a.config.rules})`);
      continue;
    }
    if (!allowConfig && stableExpectedKey(b) !== stableExpectedKey(a)) {
      excludedProblems.push({ id, reason: "expected ground truth mismatch" });
      addCheck("integrity", `${id}: expected ground truth differs between before and after`);
      continue;
    }
    matchedPairs.push([b, a]);
  }

  for (const id of afterMap.keys()) {
    if (!beforeMap.has(id)) {
      excludedProblems.push({ id, reason: "missing in before" });
    }
  }

  const newlySolved: string[] = [];
  const regressed: { id: string; before: string; after: string }[] = [];
  const newIncorrect: string[] = [];
  let beforeCorrect = 0;
  let afterCorrect = 0;
  const bothCorrect: [BenchmarkRecord, BenchmarkRecord][] = [];

  for (const [b, a] of matchedPairs) {
    if (b.category === "correct") beforeCorrect++;
    if (a.category === "correct") afterCorrect++;

    if (b.category !== "correct" && a.category === "correct") {
      newlySolved.push(b.id);
    } else if (b.category === "correct" && a.category !== "correct") {
      regressed.push({ id: b.id, before: b.category, after: a.category });
    }
    if (a.category === "incorrect") {
      newIncorrect.push(b.id);
    }
    if (b.category === "correct" && a.category === "correct") {
      bothCorrect.push([b, a]);
    }
  }

  // Pairwise non-null metric comparison (NEVER drop one side independently!)
  const compareMetricPaired = (
    pick: (r: BenchmarkRecord) => number | null,
  ): PairedMetricComparison => {
    const bVals: number[] = [];
    const aVals: number[] = [];
    let dropped = 0;
    for (const [b, a] of bothCorrect) {
      const bv = pick(b);
      const av = pick(a);
      if (bv !== null && av !== null && Number.isFinite(bv) && Number.isFinite(av)) {
        bVals.push(bv);
        aVals.push(av);
      } else {
        dropped++;
      }
    }
    const bMed = summarizeNumbers(bVals).median;
    const aMed = summarizeNumbers(aVals).median;
    return {
      pairedCount: bVals.length,
      droppedForMissing: dropped,
      beforeMedian: bMed,
      afterMedian: aMed,
      deltaPct: deltaPct(bMed, aMed),
    };
  };

  return {
    mode,
    comparable: blockingMismatches.length === 0,
    blockingMismatches,
    warnings,
    beforeMeta: before.meta,
    afterMeta: after.meta,
    beforeTotal: before.records.length,
    afterTotal: after.records.length,
    commonCount: matchedPairs.length,
    excludedProblems,
    beforeCorrect,
    afterCorrect,
    newlySolved,
    regressed,
    newIncorrect,
    commonCorrectCount: bothCorrect.length,
    metrics: {
      processTimeMs: compareMetricPaired((r) => r.processTimeMs),
      checkTimeSec: compareMetricPaired((r) => r.diagnostics.checkTimeSec),
      totalTimeSec: compareMetricPaired((r) => r.diagnostics.totalTimeSec),
      instantiations: compareMetricPaired((r) => r.diagnostics.instantiations),
      types: compareMetricPaired((r) => r.diagnostics.types),
      memoryUsedKB: compareMetricPaired(
        (r) => r.memoryUsedKB ?? r.diagnostics.memoryUsedKB,
      ),
    },
  };
}

export function renderComparisonMarkdown(cmp: ComparisonResult): string {
  const lines: string[] = [];
  const modeLabel: Record<CompareMode, string> = {
    strict: "厳密な最適化比較（`--strict`）",
    "config-difference": "探索設定の比較（`--allow-config-difference`、最適化効果と区別）",
    "env-difference": "異なる環境での参考比較（`--allow-env-difference`、厳密な速度比較不可）",
  };
  lines.push(`# ベンチマーク比較レポート`);
  lines.push("");
  lines.push(`- **比較モード**: ${modeLabel[cmp.mode]}`);
  lines.push(`- **比較可能判定**: ${cmp.comparable ? "OK" : "REJECTED（厳密比較条件不一致）"}`);
  lines.push("");

  if (cmp.blockingMismatches.length > 0) {
    lines.push(`> [!CAUTION]`);
    lines.push(`> 以下の比較条件が一致しないため、厳密な最適化比較としては拒否されました:`);
    for (const m of cmp.blockingMismatches) lines.push(`> - ${m}`);
    lines.push("");
  }
  if (cmp.warnings.length > 0) {
    lines.push(`> [!WARNING]`);
    for (const w of cmp.warnings) lines.push(`> - ${w}`);
    lines.push("");
  }

  lines.push(
    `- **比較対象問題数**: Before \`${cmp.beforeTotal}\` / After \`${cmp.afterTotal}\` → 共通比較可能 \`${cmp.commonCount}\` 問（除外 \`${cmp.excludedProblems.length}\` 問）`,
  );
  lines.push(
    `- **正解数**: Before \`${cmp.beforeCorrect}\` → After \`${cmp.afterCorrect}\` (差分: \`${cmp.afterCorrect - cmp.beforeCorrect >= 0 ? "+" : ""}${cmp.afterCorrect - cmp.beforeCorrect}\`)`,
  );
  lines.push(
    `- **新規解決**: ${cmp.newlySolved.length} 問 / **退行**: ${cmp.regressed.length} 問 / **After 不正解**: ${cmp.newIncorrect.length} 問`,
  );
  lines.push("");
  lines.push(`## 共通正解問題（${cmp.commonCorrectCount} 問）のペアワイズ中央値比較`);
  lines.push("");
  lines.push(`| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |`);
  lines.push(`|---|---:|---:|---:|---:|---:|`);
  const row = (label: string, m: PairedMetricComparison) => {
    const b = m.beforeMedian === null ? "-" : String(m.beforeMedian);
    const a = m.afterMedian === null ? "-" : String(m.afterMedian);
    const d = m.deltaPct === null ? "-" : `${m.deltaPct > 0 ? "+" : ""}${m.deltaPct}%`;
    lines.push(`| ${label} | ${m.pairedCount} | ${m.droppedForMissing} | ${b} | ${a} | ${d} |`);
  };
  row("processTime (ms)", cmp.metrics.processTimeMs);
  row("checkTime (s)", cmp.metrics.checkTimeSec);
  row("totalTime (s)", cmp.metrics.totalTimeSec);
  row("Instantiations", cmp.metrics.instantiations);
  row("Types", cmp.metrics.types);
  row("TS Memory used (KB)", cmp.metrics.memoryUsedKB);
  lines.push("");

  if (cmp.excludedProblems.length > 0) {
    lines.push(`### 比較対象外の問題 (${cmp.excludedProblems.length} 問)`);
    for (const ex of cmp.excludedProblems.slice(0, 20)) {
      lines.push(`- \`${ex.id}\`: ${ex.reason}`);
    }
    lines.push("");
  }
  if (cmp.newlySolved.length > 0) {
    lines.push(`### 新規解決 (${cmp.newlySolved.length} 問)`);
    lines.push(cmp.newlySolved.map((id) => `- \`${id}\``).join("\n"));
    lines.push("");
  }
  if (cmp.regressed.length > 0) {
    lines.push(`### 退行 (${cmp.regressed.length} 問)`);
    lines.push(
      cmp.regressed.map((r) => `- \`${r.id}\`: \`${r.before}\` → \`${r.after}\``).join("\n"),
    );
    lines.push("");
  }
  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let format: "md" | "json" = "md";
  let outFile = "";
  let strict = false;
  let allowConfigDifference = false;
  let allowEnvDifference = false;
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--format") format = args[++i] as "md" | "json";
    else if (a === "--out") outFile = path.resolve(args[++i]);
    else if (a === "--strict") strict = true;
    else if (a === "--allow-config-difference") allowConfigDifference = true;
    else if (a === "--allow-env-difference") allowEnvDifference = true;
    else positional.push(a);
  }
  if (positional.length < 2) {
    console.error(
      "Usage: node benchmarks/scripts/compare.ts <before> <after> [--strict | --allow-config-difference | --allow-env-difference] [--format md|json] [--out file]",
    );
    process.exit(1);
  }
  const cmp = compareBenchmarkRuns(positional[0], positional[1], {
    strict: strict || (!allowConfigDifference && !allowEnvDifference),
    allowConfigDifference,
    allowEnvDifference,
  });
  const text = format === "json" ? JSON.stringify(cmp, null, 2) + "\n" : renderComparisonMarkdown(cmp);
  if (outFile) {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, text, "utf8");
    console.log(`[bench:compare] Saved -> ${outFile}`);
  } else {
    process.stdout.write(text);
  }
  if (!cmp.comparable) {
    process.exit(1);
  }
}
