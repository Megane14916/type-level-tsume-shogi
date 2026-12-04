#!/usr/bin/env node
/**
 * 2回のベンチマーク結果比較 CLI（`npm run bench:compare`、Phase 6-A / 6-B-1）
 *
 * 比較モード:
 *  - `--strict`（デフォルト）: 同一問題・同一アルゴリズム・同一測定条件での厳密な最適化比較。必須メタデータ・責務別ハッシュ欠落や条件不一致は拒否（非ゼロ終了）。
 *    - 許容される差分: `srcHash`（ソルバー本体の最適化前後）、`reportingHash`（集計・比較・レポート生成のみの変更）
 *    - 必須一致: `measurementHash`、`evaluatorHash`、（外部エンジン利用時のみ）`verifierHash`・エンジンバージョン、探索アルゴリズム、探索設定、環境・Node/Python/TS バージョン、問題単位設定と正解検証状態
 *  - `--allow-algorithm-difference`: アルゴリズムのみが異なる厳密比較（Phase 6-B のアルゴリズム間比較専用）。データセット・ルール・深さ・ノード数・残り駒補完・変化手順・TS バージョン・タイムアウト・計測/正誤判定方式・実行環境の不一致は依然すべてブロック。
 *  - `--allow-config-difference`: 探索設定（maxDepth/maxNodes/rules/fillDefenderHand/variations/timeoutMs）を意図的に変えた設定比較。整合性・環境不一致は依然ブロック。
 *  - `--allow-env-difference`: 異なる TS/Node/Python バージョン・OS・CPU・並列数での参考比較。整合性・設定不一致は依然ブロック。
 *  - `--allow-legacy-format`: 旧形式（v1 / v2.0 等の必須ハッシュ未記録メタデータ）を含む参考比較（厳密比較とは区別）。
 *
 * すべての性能指標は Before/After 双方で非 null 値が取得できている共通問題組（ペアワイズ）のみで中央値を比較する。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadBenchmarkRun, summarizeNumbers } from "./report.ts";
import type { BenchmarkRecord, BenchmarkRunMeta } from "./types.ts";

export type CompareMode =
  | "strict"
  | "algorithm-difference"
  | "config-difference"
  | "env-difference"
  | "legacy-reference";

/**
 * 監査済みの非機能差分（メタデータ・ハッシュ定義・注記のみ）に対する measurementHash 等価定義。
 * baseline-v2（6c89841cec46）は元の実測コミットのハッシュを改ざんせず保持し、
 * 厳密比較ではこの監査済みペアのみ明示的な情報ログ付きで等価扱いする。
 * 今後 run.ts / tsc-runner.ts / diagnostics.ts を変更すると別ハッシュとなり、厳密比較は必ず拒否される。
 */
export const AUDITED_MEASUREMENT_HASH_EQUIVALENCES = [
  {
    baselineCommit: "6c89841cec46",
    baselineHash: "df5d3924e90a49ed",
    equivalentHash: "289ace67ce04b8aa",
    reason:
      "run.ts diff from 6c89841cec46 to Phase 6-A final is strictly limited to metadata hash schema (2.0.0->2.2.0), LF-normalized datasetSha256, and variationsValidation.unverifiedParts note; measurement & evaluation logic is unchanged",
  },
] as const;

function findAuditedMeasurementEquivalence(
  bm: BenchmarkRunMeta,
  am: BenchmarkRunMeta,
): (typeof AUDITED_MEASUREMENT_HASH_EQUIVALENCES)[number] | null {
  for (const eq of AUDITED_MEASUREMENT_HASH_EQUIVALENCES) {
    if (
      bm.gitCommit === eq.baselineCommit &&
      bm.measurementHash === eq.baselineHash &&
      am.measurementHash === eq.equivalentHash
    ) {
      return eq;
    }
    if (
      am.gitCommit === eq.baselineCommit &&
      am.measurementHash === eq.baselineHash &&
      bm.measurementHash === eq.equivalentHash
    ) {
      return eq;
    }
  }
  return null;
}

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
  if (!r.expected) {
    return JSON.stringify({ expected: null, source: r.expectedSource ?? null });
  }
  const v = r.expected.verification;
  return JSON.stringify({
    source: r.expectedSource ?? null,
    status: r.expected.status,
    mateIn: r.expected.mateIn ?? null,
    fillDefenderHand: r.expected.fillDefenderHand ?? null,
    effectiveSfen: r.expected.effectiveSfen ?? null,
    firstMoves: r.expected.firstMoves ? [...r.expected.firstMoves].sort() : null,
    hasVerification: Boolean(v),
    verificationStatus: v?.status ?? null,
    forcedMateProven: v ? Boolean(v.forcedMateProven ?? v.shortestVerified) : null,
    shortestVerified: v ? Boolean(v.shortestVerified) : null,
    firstMovesVerified: v ? Boolean(v.firstMovesVerified) : null,
    noMateProven: v ? Boolean(v.noMateProven) : null,
  });
}

function checkRecordMetaConsistency(
  side: "before" | "after",
  meta: BenchmarkRunMeta,
  records: BenchmarkRecord[],
  addCheck: (
    category: "algorithm" | "config" | "env" | "integrity" | "legacy",
    msg: string,
  ) => void,
): void {
  if (!meta.config) return;
  let reported = 0;
  for (const r of records) {
    if (!r.config) {
      addCheck("integrity", `${side}/${r.id}: record is missing config`);
      if (++reported >= 5) break;
      continue;
    }
    const diffs: string[] = [];
    if ((r.config.algorithm ?? null) !== (meta.config.algorithm ?? null)) {
      diffs.push(
        `algorithm(${r.config.algorithm ?? "missing"} != ${meta.config.algorithm ?? "missing"})`,
      );
    }
    if (r.config.rules !== meta.config.rules) {
      diffs.push(`rules(${r.config.rules} != ${meta.config.rules})`);
    }
    if (r.config.maxDepth !== meta.config.maxDepth) {
      diffs.push(`maxDepth(${r.config.maxDepth} != ${meta.config.maxDepth})`);
    }
    if (r.config.maxNodes !== meta.config.maxNodes) {
      diffs.push(`maxNodes(${r.config.maxNodes} != ${meta.config.maxNodes})`);
    }
    if (r.config.variations !== meta.config.variations) {
      diffs.push(`variations(${r.config.variations} != ${meta.config.variations})`);
    }
    if (
      typeof meta.fillDefenderHandMode === "boolean" &&
      r.config.fillDefenderHand !== meta.fillDefenderHandMode
    ) {
      diffs.push(
        `fillDefenderHand(${r.config.fillDefenderHand} != meta.fillDefenderHandMode=${meta.fillDefenderHandMode})`,
      );
    }
    if (diffs.length > 0) {
      addCheck(
        "integrity",
        `${side}/${r.id}: record config inconsistent with run metadata: ${diffs.join(", ")}`,
      );
      if (++reported >= 5) break;
    }
  }
}

export function compareBenchmarkRuns(
  beforePath: string,
  afterPath: string,
  options: {
    strict?: boolean;
    allowAlgorithmDifference?: boolean;
    allowConfigDifference?: boolean;
    allowEnvDifference?: boolean;
    allowLegacyFormat?: boolean;
  } = {},
): ComparisonResult {
  const before = loadBenchmarkRun(beforePath);
  const after = loadBenchmarkRun(afterPath);

  const allowAlgorithm = Boolean(options.allowAlgorithmDifference);
  const allowConfig = Boolean(options.allowConfigDifference);
  const allowEnv = Boolean(options.allowEnvDifference);
  const allowLegacy = Boolean(options.allowLegacyFormat);
  const strict = options.strict ?? true;
  const mode: CompareMode = allowLegacy
    ? "legacy-reference"
    : allowEnv
      ? "env-difference"
      : allowConfig
        ? "config-difference"
        : allowAlgorithm
          ? "algorithm-difference"
          : "strict";

  const blockingMismatches: string[] = [];
  const warnings: string[] = [];

  const addCheck = (
    category: "algorithm" | "config" | "env" | "integrity" | "legacy",
    msg: string,
  ) => {
    if (category === "integrity") {
      if (strict) blockingMismatches.push(msg);
      else warnings.push(msg);
    } else if (category === "legacy") {
      if (allowLegacy) warnings.push(`[legacy-ref] ${msg}`);
      else if (strict) blockingMismatches.push(msg);
      else warnings.push(msg);
    } else if (category === "algorithm") {
      if (allowAlgorithm) warnings.push(`[algo-diff] ${msg}`);
      else if (strict) blockingMismatches.push(msg);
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

  // 1. Metadata presence check (never assume equality when metadata is missing!)
  if (!before.meta) {
    addCheck("integrity", "Missing benchmark metadata (meta.json) in before run");
  }
  if (!after.meta) {
    addCheck("integrity", "Missing benchmark metadata (meta.json) in after run");
  }

  if (before.meta && after.meta) {
    const bm = before.meta;
    const am = after.meta;

    // 2. Dataset & responsibility-separated hash integrity checks
    if (!bm.datasetSha256 || !am.datasetSha256) {
      addCheck("integrity", "Missing datasetSha256 in run metadata");
    } else if (bm.datasetSha256 !== am.datasetSha256) {
      addCheck(
        "integrity",
        `Dataset SHA-256 differs: before=${bm.datasetSha256.slice(0, 12)}, after=${am.datasetSha256.slice(0, 12)}`,
      );
    }

    // srcHash MUST exist (for provenance), but IS ALLOWED to differ (solver optimization comparison!)
    if (!bm.srcHash || !am.srcHash) {
      addCheck(
        "legacy",
        `Missing srcHash in metadata (before=${bm.srcHash ?? "missing"}, after=${am.srcHash ?? "missing"})`,
      );
    }

    // measurementHash: required & must match (or match a narrowly audited baseline-v2 metadata-only equivalence)
    if (!bm.measurementHash || !am.measurementHash) {
      addCheck(
        "legacy",
        `Missing required measurementHash (before=${bm.measurementHash ?? "missing"}, after=${am.measurementHash ?? "missing"})`,
      );
    } else if (bm.measurementHash !== am.measurementHash) {
      const auditedEq = findAuditedMeasurementEquivalence(bm, am);
      if (auditedEq) {
        warnings.push(
          `[info] measurementHash audited equivalence applied (${auditedEq.baselineCommit}:${auditedEq.baselineHash} == ${auditedEq.equivalentHash}; ${auditedEq.reason})`,
        );
      } else {
        addCheck(
          "integrity",
          `Measurement hash differs: before=${bm.measurementHash}, after=${am.measurementHash}`,
        );
      }
    }

    // evaluatorHash: required & must match
    if (!bm.evaluatorHash || !am.evaluatorHash) {
      addCheck(
        "legacy",
        `Missing required evaluatorHash (before=${bm.evaluatorHash ?? "missing"}, after=${am.evaluatorHash ?? "missing"})`,
      );
    } else if (bm.evaluatorHash !== am.evaluatorHash) {
      addCheck(
        "integrity",
        `Evaluator hash differs: before=${bm.evaluatorHash}, after=${am.evaluatorHash}`,
      );
    }

    // reportingHash: NEVER blocks strict comparison (informational note only)
    if (bm.reportingHash && am.reportingHash && bm.reportingHash !== am.reportingHash) {
      warnings.push(
        `[info] reportingHash differs (non-blocking): before=${bm.reportingHash}, after=${am.reportingHash}`,
      );
    }

    // External engine validation: check only when external engine validation is actually used!
    if (typeof bm.validateWithEngine !== "boolean" || typeof am.validateWithEngine !== "boolean") {
      addCheck(
        "legacy",
        `Missing validateWithEngine flag (before=${String(bm.validateWithEngine)}, after=${String(am.validateWithEngine)})`,
      );
    } else if (bm.validateWithEngine !== am.validateWithEngine) {
      addCheck(
        "integrity",
        `External validation enabled state differs: before=${bm.validateWithEngine}, after=${am.validateWithEngine}`,
      );
    }

    const usesEngine = Boolean(bm.validateWithEngine) || Boolean(am.validateWithEngine);
    if (usesEngine) {
      if (!bm.verifierHash || !am.verifierHash) {
        addCheck(
          "legacy",
          `Missing required verifierHash while validateWithEngine=true (before=${bm.verifierHash ?? "missing"}, after=${am.verifierHash ?? "missing"})`,
        );
      } else if (bm.verifierHash !== am.verifierHash) {
        addCheck(
          "integrity",
          `External verifier hash differs: before=${bm.verifierHash}, after=${am.verifierHash}`,
        );
      }

      if (!bm.engineInfo || !am.engineInfo) {
        addCheck(
          "integrity",
          `Missing engineInfo while validateWithEngine=true (before=${bm.engineInfo ? "present" : "missing"}, after=${am.engineInfo ? "present" : "missing"})`,
        );
      } else {
        if (
          bm.engineInfo.cshogi !== am.engineInfo.cshogi ||
          (bm.engineInfo.pythonShogi ?? null) !== (am.engineInfo.pythonShogi ?? null)
        ) {
          addCheck(
            "integrity",
            `External engine version differs: before=cshogi:${bm.engineInfo.cshogi}/pyshogi:${bm.engineInfo.pythonShogi ?? "none"}, after=cshogi:${am.engineInfo.cshogi}/pyshogi:${am.engineInfo.pythonShogi ?? "none"}`,
          );
        }
        if (!bm.engineInfo.python || !am.engineInfo.python) {
          addCheck("integrity", "Missing Python version in engineInfo while validateWithEngine=true");
        } else if (bm.engineInfo.python !== am.engineInfo.python) {
          addCheck(
            "env",
            `Python version differs: before=${bm.engineInfo.python}, after=${am.engineInfo.python}`,
          );
        }
      }
    }

    if ((bm.skipExtract ?? false) !== (am.skipExtract ?? false)) {
      addCheck(
        "integrity",
        `skipExtract differs: before=${bm.skipExtract ?? false}, after=${am.skipExtract ?? false}`,
      );
    }

    // 3. Search config & algorithm checks
    if (!bm.config || !am.config) {
      addCheck("integrity", "Missing search config in run metadata");
    } else {
      const bAlg = bm.config.algorithm ?? null;
      const aAlg = am.config.algorithm ?? null;
      if (bAlg !== aAlg) {
        if (bAlg === null || aAlg === null) {
          addCheck(
            "legacy",
            `algorithm metadata missing on one side: before=${bAlg ?? "missing"}, after=${aAlg ?? "missing"}`,
          );
        } else {
          addCheck("algorithm", `algorithm differs: before=${bAlg}, after=${aAlg}`);
        }
      }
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

    // 4. Environment, runtime & compiler checks (missing required fields are NEVER assumed equal!)
    if (!bm.tsVersion || !am.tsVersion) {
      addCheck("integrity", "Missing tsVersion in run metadata");
    } else if (bm.tsVersion !== am.tsVersion) {
      addCheck("env", `TypeScript version differs: before=${bm.tsVersion}, after=${am.tsVersion}`);
    }
    if (!bm.nodeVersion || !am.nodeVersion) {
      addCheck("integrity", "Missing nodeVersion in run metadata");
    } else if (bm.nodeVersion !== am.nodeVersion) {
      addCheck("env", `Node.js version differs: before=${bm.nodeVersion}, after=${am.nodeVersion}`);
    }
    if (!Array.isArray(bm.compilerFlags) || !Array.isArray(am.compilerFlags)) {
      addCheck("legacy", "Missing compilerFlags in run metadata");
    } else if (JSON.stringify(bm.compilerFlags) !== JSON.stringify(am.compilerFlags)) {
      addCheck("env", `Compiler flags differ between before and after`);
    }
    if (typeof bm.jobs !== "number" || typeof am.jobs !== "number") {
      addCheck("integrity", "Missing jobs (parallelism) in run metadata");
    } else if (bm.jobs !== am.jobs) {
      addCheck("env", `Parallelism (jobs) differs: before=${bm.jobs}, after=${am.jobs}`);
    }
    if (!bm.os || !am.os || !bm.cpu || !am.cpu) {
      addCheck("integrity", "Missing OS/CPU environment info in run metadata");
    } else if (bm.os !== am.os || bm.cpu !== am.cpu) {
      addCheck(
        "env",
        `Execution environment differs: before=${bm.os}/${bm.cpu}, after=${am.os}/${am.cpu}`,
      );
    }

    // 5. Per-record config vs run-level metadata consistency
    checkRecordMetaConsistency("before", bm, before.records, addCheck);
    checkRecordMetaConsistency("after", am, after.records, addCheck);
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
    if (!b.config || !a.config) {
      excludedProblems.push({ id, reason: "missing per-problem config" });
      addCheck("integrity", `${id}: missing per-problem search config`);
      continue;
    }

    // Per-problem algorithm & search config checks
    const bRecAlg = b.config.algorithm ?? null;
    const aRecAlg = a.config.algorithm ?? null;
    if (bRecAlg !== aRecAlg) {
      if (bRecAlg === null || aRecAlg === null) {
        addCheck(
          "legacy",
          `${id}: per-problem algorithm metadata missing on one side (${bRecAlg ?? "missing"} vs ${aRecAlg ?? "missing"})`,
        );
        if (!allowLegacy) {
          excludedProblems.push({
            id,
            reason: `algorithm metadata mismatch: ${bRecAlg ?? "missing"} vs ${aRecAlg ?? "missing"}`,
          });
          continue;
        }
      } else {
        addCheck("algorithm", `${id}: per-problem algorithm differs (${bRecAlg} vs ${aRecAlg})`);
        if (!allowAlgorithm) {
          excludedProblems.push({
            id,
            reason: `algorithm mismatch: ${bRecAlg} vs ${aRecAlg}`,
          });
          continue;
        }
      }
    }

    const cfgDiffs: string[] = [];
    if (b.config.fillDefenderHand !== a.config.fillDefenderHand) {
      cfgDiffs.push(`fillDefenderHand(${b.config.fillDefenderHand} vs ${a.config.fillDefenderHand})`);
    }
    if (b.config.rules !== a.config.rules) {
      cfgDiffs.push(`rules(${b.config.rules} vs ${a.config.rules})`);
    }
    if (b.config.maxDepth !== a.config.maxDepth) {
      cfgDiffs.push(`maxDepth(${b.config.maxDepth} vs ${a.config.maxDepth})`);
    }
    if (b.config.maxNodes !== a.config.maxNodes) {
      cfgDiffs.push(`maxNodes(${b.config.maxNodes} vs ${a.config.maxNodes})`);
    }
    if (b.config.variations !== a.config.variations) {
      cfgDiffs.push(`variations(${b.config.variations} vs ${a.config.variations})`);
    }
    if (cfgDiffs.length > 0) {
      addCheck("config", `${id}: per-problem config differs (${cfgDiffs.join(", ")})`);
      if (!allowConfig) {
        excludedProblems.push({ id, reason: `config mismatch: ${cfgDiffs.join(", ")}` });
        continue;
      }
    }

    // Expected ground truth & verification state consistency (including firstMovesVerified!)
    if (!allowConfig) {
      if ((b.expected && !b.expected.verification) || (a.expected && !a.expected.verification)) {
        excludedProblems.push({ id, reason: "missing expected.verification state" });
        addCheck("integrity", `${id}: expected ground truth is missing verification metadata`);
        continue;
      }
      if (stableExpectedKey(b) !== stableExpectedKey(a)) {
        const bFMV = b.expected?.verification?.firstMovesVerified;
        const aFMV = a.expected?.verification?.firstMovesVerified;
        const detail =
          bFMV !== aFMV
            ? `firstMovesVerified differs (before=${String(bFMV)}, after=${String(aFMV)})`
            : `expected ground truth or verification state differs`;
        excludedProblems.push({ id, reason: detail });
        addCheck("integrity", `${id}: ${detail}`);
        continue;
      }
    }
    matchedPairs.push([b, a]);
  }

  for (const id of afterMap.keys()) {
    if (!beforeMap.has(id)) {
      excludedProblems.push({ id, reason: "missing in before" });
    }
  }

  if (matchedPairs.length === 0) {
    addCheck("integrity", "No common comparable problems between before and after");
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
    "algorithm-difference":
      "アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）",
    "config-difference": "探索設定の比較（`--allow-config-difference`、最適化効果と区別）",
    "env-difference": "異なる環境での参考比較（`--allow-env-difference`、厳密な速度比較不可）",
    "legacy-reference": "旧形式を含む参考比較（`--allow-legacy-format`、厳密比較とは区別）",
  };
  lines.push(`# ベンチマーク比較レポート`);
  lines.push("");
  lines.push(`- **比較モード**: ${modeLabel[cmp.mode]}`);
  if (cmp.beforeMeta?.config || cmp.afterMeta?.config) {
    lines.push(
      `- **アルゴリズム**: Before \`${cmp.beforeMeta?.config?.algorithm ?? "iddfs (implicit)"}\` → After \`${cmp.afterMeta?.config?.algorithm ?? "iddfs (implicit)"}\``,
    );
  }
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
  let allowAlgorithmDifference = false;
  let allowConfigDifference = false;
  let allowEnvDifference = false;
  let allowLegacyFormat = false;
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--format") format = args[++i] as "md" | "json";
    else if (a === "--out") outFile = path.resolve(args[++i]);
    else if (a === "--strict") strict = true;
    else if (a === "--allow-algorithm-difference") allowAlgorithmDifference = true;
    else if (a === "--allow-config-difference") allowConfigDifference = true;
    else if (a === "--allow-env-difference") allowEnvDifference = true;
    else if (a === "--allow-legacy-format") allowLegacyFormat = true;
    else positional.push(a);
  }
  if (positional.length < 2) {
    console.error(
      "Usage: node benchmarks/scripts/compare.ts <before> <after> [--strict | --allow-algorithm-difference | --allow-config-difference | --allow-env-difference | --allow-legacy-format] [--format md|json] [--out file]",
    );
    process.exit(1);
  }
  const cmp = compareBenchmarkRuns(positional[0], positional[1], {
    strict: true,
    allowAlgorithmDifference,
    allowConfigDifference,
    allowEnvDifference,
    allowLegacyFormat,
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
