import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  analyzePositionsExternal,
  getEngineInfo,
  validateSolutionExternal,
  verifyTsumeExternal,
} from "../reference/adapter.ts";
import {
  compareBenchmarkRuns,
  renderComparisonMarkdown,
} from "../scripts/compare.ts";
import {
  detectOutOfMemory,
  extractErrorCodes,
  isCompilerLimitError,
  parseEmittedTypeLiteral,
  parseExtendedDiagnostics,
} from "../scripts/diagnostics.ts";
import {
  evaluateBenchmarkResult,
  resolveExpectedOutcome,
  validateSolveAnswerSchema,
} from "../scripts/evaluator.ts";
import {
  computeAllBenchmarkHashes,
  computeHashesFromGitCommit,
  HASH_FILE_GROUPS,
  REPO_ROOT,
  sha256NormalizedBuffer,
  sha256NormalizedFile,
  sha256NormalizedFromGitCommit,
} from "../scripts/hashes.ts";
import { buildReport, renderReportMarkdown } from "../scripts/report.ts";
import {
  computeRunFingerprint,
  evaluateStrictCiGate,
  recordsToCsv,
} from "../scripts/run.ts";
import {
  execTsc,
  generateExtractWrapperSource,
  generatePerfBenchmarkSource,
} from "../scripts/tsc-runner.ts";
import type {
  BenchmarkCategory,
  BenchmarkRecord,
  BenchmarkRunMeta,
  DatasetProblem,
  ExternalVerificationResult,
  RuleExpectedOutcome,
  StageExecutionResult,
} from "../scripts/types.ts";
import {
  canonicalPositionKey,
  validateDatasetsDir,
} from "../scripts/validate-dataset.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_DIR = path.resolve(__dirname, "..");
const DATASETS_DIR = path.join(BENCH_DIR, "datasets");

function hasExternalEngine(): boolean {
  try {
    getEngineInfo();
    return true;
  } catch {
    return false;
  }
}

const OK_STAGE: StageExecutionResult = {
  status: "success",
  exitCode: 0,
  signal: null,
  errorCodes: [],
  timedOut: false,
  outOfMemory: false,
  timeoutMs: 30_000,
  elapsedMs: 1200,
};

const ZERO_HAND = { P: 0, L: 0, N: 0, S: 0, G: 0, B: 0, R: 0 };

const VERIFIED_MATE1: RuleExpectedOutcome = {
  status: "solved",
  fillDefenderHand: true,
  mateIn: 1,
  firstMoves: ["G*5b"],
  solution: ["G*5b"],
  verification: {
    engine: "cshogi.DfPn",
    version: "1.3.3",
    method: "iterative-deepening-dfpn",
    forcedMateProven: true,
    shortestVerified: true,
    firstMovesVerified: true,
  },
};

const EXT_VERIFIED: ExternalVerificationResult = {
  status: "verified",
  valid: true,
  checked: true,
  optimalityStatus: "verified",
};

const EXT_NA: ExternalVerificationResult = {
  status: "not-applicable",
  valid: null,
  checked: false,
  optimalityStatus: "not-applicable",
};

const VALID_SOLVED_1 = {
  status: "solved",
  mateIn: 1,
  solution: ["G*5b"],
  firstMoves: ["G*5b"],
  remainingAttackerHand: ZERO_HAND,
  hasExtraPieces: false,
  hasMultipleShortestFirstMoves: false,
  hasMultipleSolutions: false,
};

// ---------------------------------------------------------------------------
// 1. データセット検証・重複・SFEN・fillDefenderHand 整合性
// ---------------------------------------------------------------------------

test("Dataset validation detects duplicate IDs, bad SFEN, hash mismatch, and dev/eval overlap", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-ds-"));
  try {
    const validProblem: DatasetProblem = {
      id: "p-001",
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      tags: ["single-king"],
      fillDefenderHand: true,
      source: { name: "test", license: "MIT" },
      expected: { "all-defenses": VERIFIED_MATE1 },
    };
    const flippedOverlap: DatasetProblem = {
      ...validProblem,
      id: "p-002",
      sfen: "9/9/9/9/9/9/4g4/9/4K4 w g 1",
    };
    const badProblem: DatasetProblem = {
      ...validProblem,
      id: "p-001",
      sfen: "not-a-valid-sfen",
      expected: {
        "all-defenses": {
          status: "solved",
          mateIn: 2,
          firstMoves: [],
          solution: ["G*5b"],
          verification: {
            engine: "test",
            version: "1",
            method: "test",
            shortestVerified: false,
            firstMovesVerified: false,
          },
        },
      },
    };
    const write = (name: string, data: unknown) => {
      fs.writeFileSync(path.join(tmp, name), JSON.stringify(data), "utf8");
    };
    write("smoke.json", [validProblem]);
    write("development.json", [validProblem]);
    write("evaluation.json", [flippedOverlap, badProblem]);
    write("stress.json", []);
    write("rules.json", [{ id: "r1", sfen: "4k4/9/9/9/9/9/9/9/4K4 b - 1", tags: ["t"], sampleMoves: [] }]);
    write("manifest.json", {
      version: "1.0.0",
      generatedAt: "2026-01-01T00:00:00Z",
      seed: 1,
      engine: { cshogi: "1.3.3", pythonShogi: null, python: "3.13" },
      splits: {
        smoke: { file: "smoke.json", count: 1, sha256: "wronghash" },
        development: { file: "development.json", count: 1, sha256: "wronghash" },
        evaluation: { file: "evaluation.json", count: 2, sha256: "wronghash" },
        stress: { file: "stress.json", count: 0, sha256: "wronghash" },
        rules: { file: "rules.json", count: 1, sha256: "wronghash" },
      },
    });

    const res = validateDatasetsDir(tmp, { skipEngine: true });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("SHA-256 mismatch")));
    assert.ok(res.errors.some((e) => e.includes("Duplicate problem id")));
    assert.ok(res.errors.some((e) => e.includes("invalid SFEN syntax")));
    assert.ok(res.errors.some((e) => e.includes("positive odd integer")));
    assert.ok(res.errors.some((e) => e.includes("Canonical overlap")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("canonicalPositionKey matches LR mirror and color flip", () => {
  const k1 = canonicalPositionKey("7kl/9/7G1/9/9/9/9/9/9 b G 1", true);
  const kMirror = canonicalPositionKey("lk7/9/1G7/9/9/9/9/9/9 b G 1", true);
  const kFlip = canonicalPositionKey("9/9/9/9/9/9/1g7/9/LK7 w g 1", true);
  assert.ok(k1);
  assert.equal(k1, kMirror);
  assert.equal(k1, kFlip);
});

test("Actual datasets in benchmarks/datasets pass validateDatasetsDir", (t) => {
  if (!fs.existsSync(path.join(DATASETS_DIR, "manifest.json"))) {
    t.skip("datasets not yet generated");
    return;
  }
  const res = validateDatasetsDir(DATASETS_DIR, { skipEngine: true });
  assert.equal(res.ok, true, `Validation errors:\n${res.errors.join("\n")}`);
  assert.ok(res.stats.totalProblems > 0);
  assert.ok(res.stats.rulesCount > 0);
});

// ---------------------------------------------------------------------------
// 2. P1 #1 回帰: 残り駒補完設定（fillDefenderHand）と正解データの整合性
// ---------------------------------------------------------------------------

test("P1-1: resolveExpectedOutcome rejects mismatched fillDefenderHand (no silent fallback)", () => {
  // 3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b - 1:
  // fillDefenderHand=false -> 1-move mate (4e5e); fillDefenderHand=true -> 7-move mate in all-defenses
  const prob: DatasetProblem = {
    id: "fill-sensitive-01",
    sfen: "3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b - 1",
    tags: ["interposition"],
    fillDefenderHand: false,
    source: { name: "test", license: "MIT" },
    expected: {
      "all-defenses": {
        status: "solved",
        fillDefenderHand: false,
        mateIn: 1,
        firstMoves: ["4e5e"],
        solution: ["4e5e"],
        verification: {
          engine: "cshogi.DfPn",
          version: "1.3.3",
          method: "iterative-deepening-dfpn",
          shortestVerified: true,
          firstMovesVerified: true,
        },
      },
    },
  };

  // Matching fill=false returns ground truth
  assert.equal(resolveExpectedOutcome(prob, "all-defenses", false)?.mateIn, 1);
  // Overridden fill=true MUST return null (never reuse fill=false ground truth!)
  assert.equal(resolveExpectedOutcome(prob, "all-defenses", true), null);

  // When expectedByFill has both fill & raw, each resolves independently
  const probBoth: DatasetProblem = {
    ...prob,
    expectedByFill: {
      raw: { "all-defenses": prob.expected["all-defenses"] },
      fill: {
        "all-defenses": {
          status: "solved",
          fillDefenderHand: true,
          mateIn: 7,
          firstMoves: ["4e5e"],
          solution: ["4e5e", "P*5d", "5e5d", "P*5c", "5d5c+", "P*5b", "5c5b"],
          verification: {
            engine: "cshogi.DfPn",
            version: "1.3.3",
            method: "iterative-deepening-dfpn",
            shortestVerified: true,
            firstMovesVerified: true,
          },
        },
      },
    },
  };
  assert.equal(resolveExpectedOutcome(probBoth, "all-defenses", false)?.mateIn, 1);
  assert.equal(resolveExpectedOutcome(probBoth, "all-defenses", true)?.mateIn, 7);
});

test("P1-1 (external): fillDefenderHand true vs false changes mateIn on interposition position", (t) => {
  if (!hasExternalEngine()) {
    t.skip("External shogi engine (cshogi) is not installed");
    return;
  }
  const sfen = "3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b - 1";
  const [rawRes, fillRes] = verifyTsumeExternal([
    { sfen, rules: "all-defenses", fillDefenderHand: false, maxDepth: 9 },
    { sfen, rules: "all-defenses", fillDefenderHand: true, maxDepth: 9 },
  ]);
  assert.equal(rawRes.status, "solved");
  assert.equal(rawRes.mateIn, 1);
  assert.equal(fillRes.status, "solved");
  assert.equal(fillRes.mateIn, 7);
});

// ---------------------------------------------------------------------------
// 3. P1 #2 回帰: 解答構造スキーマ検証 & 正誤判定（全 12 ケース）
// ---------------------------------------------------------------------------

test("P1-2: validateSolveAnswerSchema rejects incomplete/malformed Solve outputs strictly", () => {
  // Valid solved
  assert.equal(validateSolveAnswerSchema(VALID_SOLVED_1).ok, true);

  // Missing solution
  assert.equal(
    validateSolveAnswerSchema({ status: "solved", mateIn: 3, firstMoves: ["S*2d"] }).ok,
    false,
  );
  // Invalid element inside solution (must NOT be silently filtered!)
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      mateIn: 3,
      solution: ["G*5b", "INVALID", "5b5a"],
    }).ok,
    false,
  );
  // Same-square board move rejected
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      solution: ["5b5b"],
      firstMoves: ["5b5b"],
    }).ok,
    false,
  );
  // solution.length !== mateIn
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      mateIn: 3,
      solution: ["G*5b"],
    }).ok,
    false,
  );
  // solution[0] not in firstMoves
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      solution: ["G*5b"],
      firstMoves: ["R*5b"],
    }).ok,
    false,
  );
  // Missing remainingAttackerHand
  const noHand = { ...VALID_SOLVED_1 } as Record<string, unknown>;
  delete noHand.remainingAttackerHand;
  assert.equal(validateSolveAnswerSchema(noHand).ok, false);
  // Inconsistent hasExtraPieces
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      hasExtraPieces: true,
    }).ok,
    false,
  );
  // Inconsistent hasMultipleShortestFirstMoves
  assert.equal(
    validateSolveAnswerSchema({
      ...VALID_SOLVED_1,
      hasMultipleShortestFirstMoves: true,
    }).ok,
    false,
  );
  // Unknown status / never / union rejected
  assert.equal(validateSolveAnswerSchema({ status: "weird-status" }).ok, false);
  assert.equal(validateSolveAnswerSchema({ __never__: true }).ok, false);
  assert.equal(validateSolveAnswerSchema({ __union__: [VALID_SOLVED_1] }).ok, false);
});

test("P1-2 & P2-5: evaluateBenchmarkResult handles all external verification & ground-truth edge cases", () => {
  // Missing solution even if mateIn & firstMoves match -> incorrect
  assert.equal(
    evaluateBenchmarkResult({
      performance: OK_STAGE,
      extraction: OK_STAGE,
      actual: { status: "solved", mateIn: 1, firstMoves: ["G*5b"] },
      expected: VERIFIED_MATE1,
      externalVerification: EXT_VERIFIED,
    }).category,
    "incorrect",
  );

  // Insufficient firstMoves -> incorrect
  assert.equal(
    evaluateBenchmarkResult({
      performance: OK_STAGE,
      extraction: OK_STAGE,
      actual: VALID_SOLVED_1,
      expected: { ...VERIFIED_MATE1, firstMoves: ["G*5b", "R*5b"] },
      externalVerification: EXT_VERIFIED,
    }).category,
    "incorrect",
  );

  // External engine error -> MUST NOT be correct (must be unverified!)
  const engErr = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: VALID_SOLVED_1,
    expected: VERIFIED_MATE1,
    externalVerification: {
      status: "engine-error",
      valid: null,
      checked: false,
      error: "python crashed",
    },
  });
  assert.equal(engErr.category, "unverified");
  assert.equal(engErr.solverVerifyOutcome, "limit-or-unverified");

  // External engine timeout -> MUST NOT be correct!
  const engTo = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: VALID_SOLVED_1,
    expected: VERIFIED_MATE1,
    externalVerification: {
      status: "engine-timeout",
      valid: null,
      checked: false,
      error: "timeout",
    },
  });
  assert.equal(engTo.category, "unverified");

  // Intentional user skip -> matches saved ground truth cleanly & records skipped-by-user
  const skipped = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: VALID_SOLVED_1,
    expected: VERIFIED_MATE1,
    externalVerification: { status: "skipped-by-user", valid: null, checked: false },
  });
  assert.equal(skipped.category, "correct");
  assert.ok(skipped.reason.includes("skipped-by-user"));

  // External optimality unverified -> unverified
  assert.equal(
    evaluateBenchmarkResult({
      performance: OK_STAGE,
      extraction: OK_STAGE,
      actual: VALID_SOLVED_1,
      expected: VERIFIED_MATE1,
      externalVerification: {
        status: "verified",
        valid: true,
        checked: true,
        optimalityStatus: "unverified",
        optimalityUnverifiedReasons: ["budget hit"],
      },
    }).category,
    "unverified",
  );

  // invalid-position on a valid problem -> solverVerifyOutcome="mismatch"
  const invRes = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: { status: "invalid-position", reason: "missing-king" },
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(invRes.category, "invalid-position");
  assert.equal(invRes.solverVerifyOutcome, "mismatch");

  // no-mate without noMateProven flag -> unverified!
  const unprovenNoMate = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: { status: "no-mate" },
    expected: {
      status: "no-mate",
      verification: {
        engine: "cshogi",
        version: "1.3.3",
        method: "dfpn",
        shortestVerified: false,
        firstMovesVerified: false,
        noMateProven: false,
      },
    },
    externalVerification: EXT_NA,
  });
  assert.equal(unprovenNoMate.category, "unverified");
  assert.equal(unprovenNoMate.solverVerifyOutcome, "limit-or-unverified");

  // depth-limit when mate exists within configured maxDepth -> incorrect/mismatch!
  const badDepthLim = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: OK_STAGE,
    actual: { status: "depth-limit" },
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
    config: { rules: "all-defenses", maxDepth: 7, maxNodes: 500, fillDefenderHand: true, variations: false },
  });
  assert.equal(badDepthLim.category, "incorrect");
  assert.equal(badDepthLim.solverVerifyOutcome, "mismatch");
});

// ---------------------------------------------------------------------------
// 4. P2 #4 & #8 回帰: 性能測定 vs 解答抽出の段階別エラー分類 & OOM 誤分類防止
// ---------------------------------------------------------------------------

test("P2-4 & P2-8: stage-separated classification (perf/extract TS2589, timeout, OOM, missing-dts, parse-error, schema-error, skip-extract)", () => {
  // SIGKILL / exit 137 without OOM message MUST NOT be treated as OOM!
  assert.equal(detectOutOfMemory("", 137, "SIGKILL"), false);
  assert.equal(detectOutOfMemory("FATAL ERROR: JavaScript heap out of memory", 134, null), true);
  assert.equal(isCompilerLimitError(["TS2589"]), true);
  assert.equal(isCompilerLimitError(["TS2590"]), true);
  assert.equal(isCompilerLimitError(["TS2799"]), true);
  assert.equal(isCompilerLimitError(["TS2322"]), false);
  assert.deepEqual(extractErrorCodes("x.ts(1,1): error TS2589: deep"), ["TS2589"]);

  const mkStage = (over: Partial<StageExecutionResult>): StageExecutionResult => ({
    ...OK_STAGE,
    ...over,
  });

  // 1. Perf TS2589
  const pLim = evaluateBenchmarkResult({
    performance: mkStage({ status: "compiler-limit", exitCode: 2, errorCodes: ["TS2589"] }),
    extraction: mkStage({ status: "skipped" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(pLim.category, "compiler-limit");
  assert.equal(pLim.failureStage, "performance");

  // 2. Extract TS2589
  const eLim = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "compiler-limit", exitCode: 2, errorCodes: ["TS2589"] }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(eLim.category, "compiler-limit");
  assert.equal(eLim.failureStage, "extraction");

  // 3. Perf timeout
  const pTo = evaluateBenchmarkResult({
    performance: mkStage({ status: "timeout", timedOut: true, exitCode: null }),
    extraction: mkStage({ status: "skipped" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(pTo.category, "timeout");
  assert.equal(pTo.failureStage, "performance");

  // 4. Extract timeout (NOT collapsed into compiler-error!)
  const eTo = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "timeout", timedOut: true, exitCode: null }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(eTo.category, "timeout");
  assert.equal(eTo.failureStage, "extraction");

  // 5. OOM
  const oom = evaluateBenchmarkResult({
    performance: mkStage({ status: "out-of-memory", outOfMemory: true, exitCode: 134 }),
    extraction: mkStage({ status: "skipped" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(oom.category, "out-of-memory");
  assert.equal(oom.failureStage, "performance");

  // 6. Missing .d.ts & parse error
  const noDts = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "missing-dts", parseError: "not found" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(noDts.category, "compiler-error");
  assert.equal(noDts.failureStage, "extraction");
  assert.ok(noDts.reason.includes("did not emit declaration"));

  const parseErr = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "parse-error", parseError: "unexpected token" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(parseErr.category, "compiler-error");
  assert.equal(parseErr.failureStage, "extraction");
  assert.ok(parseErr.reason.includes("parse"));

  // 7. Schema violation -> incorrect
  const schErr = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "schema-error", schemaErrors: ["missing solution"] }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(schErr.category, "incorrect");
  assert.equal(schErr.failureStage, "extraction");

  // 8. Intentional skip-extract -> unverified
  const skipExt = evaluateBenchmarkResult({
    performance: OK_STAGE,
    extraction: mkStage({ status: "skipped" }),
    actual: null,
    expected: VERIFIED_MATE1,
    externalVerification: EXT_NA,
  });
  assert.equal(skipExt.category, "unverified");
  assert.equal(skipExt.failureStage, null);
});

// ---------------------------------------------------------------------------
// 5. P1 #3 回帰: CI 厳格検証ゲート（evaluateStrictCiGate, 全 8 ケース）
// ---------------------------------------------------------------------------

test("P1-3: evaluateStrictCiGate catches all regression failure modes while allowing expected limits & improvements", () => {
  const mkProb = (id: string, allowed: BenchmarkCategory[]): DatasetProblem => ({
    id,
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    tags: ["smoke"],
    fillDefenderHand: true,
    source: { name: "test", license: "MIT" },
    expected: { "all-defenses": VERIFIED_MATE1 },
    ciExpectation: { "all-defenses": { allowedCategories: allowed } },
  });

  const mkRec = (id: string, category: BenchmarkCategory): BenchmarkRecord => ({
    id,
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    tags: ["smoke"],
    dataset: "smoke",
    config: {
      rules: "all-defenses",
      maxDepth: 7,
      maxNodes: 500,
      fillDefenderHand: true,
      variations: false,
    },
    expected: VERIFIED_MATE1,
    actual: category === "correct" ? VALID_SOLVED_1 : { status: category },
    category,
    failureStage: category === "compiler-error" ? "performance" : null,
    correctnessReason: category,
    schemaErrors: [],
    performance: category === "compiler-error" ? { ...OK_STAGE, status: "compiler-error" } : OK_STAGE,
    extraction: OK_STAGE,
    diagnostics: {
      files: 100,
      lines: 5000,
      identifiers: 1000,
      symbols: 500,
      types: 10000,
      instantiations: 50000,
      memoryUsedKB: 100000,
      memoryAllocs: 1000,
      configTimeSec: 0.01,
      parseTimeSec: 0.05,
      bindTimeSec: 0.02,
      checkTimeSec: 1.0,
      emitTimeSec: 0,
      totalTimeSec: 1.1,
    },
    processTimeMs: 1200,
    extractTimeMs: 1200,
    memoryUsedKB: 100000,
    peakRssKB: null,
    exitCode: 0,
    errorCodes: [],
    timedOut: category === "timeout",
    outOfMemory: false,
    externalVerification: category === "correct" ? EXT_VERIFIED : EXT_NA,
    fingerprint: "fp",
    measuredAt: "2026-01-01T00:00:00Z",
  });

  const p1 = mkProb("p1", ["correct"]);
  const p2 = mkProb("p2", ["correct", "node-limit"]);

  // 1. All normal (p1=correct, p2=expected node-limit) -> PASS
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1, p2],
      records: [mkRec("p1", "correct"), mkRec("p2", "node-limit")],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: true,
    }).ok,
    true,
  );

  // 2. Improvement: previously node-limit p2 now solves as correct -> PASS + improvement recorded
  const imp = evaluateStrictCiGate({
    problems: [p1, p2],
    records: [mkRec("p1", "correct"), mkRec("p2", "correct")],
    rules: "all-defenses",
    skipExtract: false,
    requireExternalEngine: true,
  });
  assert.equal(imp.ok, true);
  assert.equal(imp.improvements.length, 1);

  // 3. Regression: known solvable p1 became node-limit -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1, p2],
      records: [mkRec("p1", "node-limit"), mkRec("p2", "node-limit")],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: true,
    }).ok,
    false,
  );

  // 4. All compiler-error -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1],
      records: [mkRec("p1", "compiler-error")],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: false,
    }).ok,
    false,
  );

  // 5. All timeout -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1],
      records: [mkRec("p1", "timeout")],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: false,
    }).ok,
    false,
  );

  // 6. All internal-error -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1],
      records: [mkRec("p1", "internal-error")],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: false,
    }).ok,
    false,
  );

  // 7. Empty evaluation set (0 problems) -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [],
      records: [],
      rules: "all-defenses",
      skipExtract: false,
      requireExternalEngine: false,
    }).ok,
    false,
  );

  // 8. --skip-extract in --strict mode -> FAIL
  assert.equal(
    evaluateStrictCiGate({
      problems: [p1],
      records: [mkRec("p1", "correct")],
      rules: "all-defenses",
      skipExtract: true,
      requireExternalEngine: false,
    }).ok,
    false,
  );
});

// ---------------------------------------------------------------------------
// 6. 再開フィンガープリント & 厳密比較・ペアワイズ欠損処理（P2 #6 & #7）
// ---------------------------------------------------------------------------

test("P2-6: computeRunFingerprint invalidates on srcHash, measurementHash, evaluatorHash, verifierHash, dataset, engine, config, env changes", () => {
  const base = {
    gitCommit: "abc1234",
    srcHash: "1111",
    measurementHash: "2222",
    evaluatorHash: "3333",
    verifierHash: "4444",
    tsVersion: "7.0.2",
    nodeVersion: "v26.13.1",
    engineVersion: "1.3.3/1.1.1",
    compilerFlags: ["--strict"],
    datasetSha256: "deadbeef",
    rules: "all-defenses" as const,
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: "auto" as const,
    variations: false,
    timeoutMs: 30_000,
    extractTimeoutMs: 30_000,
    repeats: 1,
    jobs: 1,
    skipExtract: false,
    validateWithEngine: true,
    os: "win32",
    cpu: "i7",
  };
  const fp0 = computeRunFingerprint(base);
  assert.notEqual(fp0, computeRunFingerprint({ ...base, srcHash: "9999" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, measurementHash: "9999" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, evaluatorHash: "9999" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, verifierHash: "9999" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, datasetSha256: "cafebabe" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, engineVersion: "1.4.0/1.1.1" }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, extractTimeoutMs: 15_000 }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, jobs: 2 }));
  assert.notEqual(fp0, computeRunFingerprint({ ...base, os: "linux" }));
});

test("P2-7: compareBenchmarkRuns enforces strict comparability, detects SFEN/fill/env diffs, and computes pairwise medians", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-cmp2-"));
  try {
    const baseMeta: BenchmarkRunMeta = {
      schemaVersion: "2.1.0",
      hashSchemaVersion: "2.1.0",
      runId: "r1",
      fingerprint: "fp1",
      gitCommit: "aaa",
      srcHash: "srcA",
      measurementHash: "m1",
      evaluatorHash: "e1",
      verifierHash: "v1",
      reportingHash: "r1",
      tsVersion: "7.0.2",
      nodeVersion: "v26.13.1",
      compilerFlags: ["--strict"],
      engineInfo: { python: "3.13.1", cshogi: "1.3.3", pythonShogi: "1.1.1" },
      os: "win32",
      cpu: "i7",
      totalMemoryGB: 16,
      dataset: "eval",
      datasetVersion: "1.0.0",
      datasetSha256: "hash1",
      fillDefenderHandMode: "auto",
      config: {
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: false,
        variations: false,
      },
      timeoutMs: 20_000,
      extractTimeoutMs: 20_000,
      jobs: 1,
      repeats: 1,
      skipExtract: false,
      validateWithEngine: true,
      startedAt: "2026-01-01T00:00:00Z",
    };

    const mkRec = (
      id: string,
      sfen: string,
      checkTimeSec: number | null,
      instantiations: number | null,
      fill = true,
    ): BenchmarkRecord => ({
      id,
      sfen,
      tags: ["single-king"],
      dataset: "eval",
      config: {
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: fill,
        variations: false,
      },
      expected: VERIFIED_MATE1,
      actual: VALID_SOLVED_1,
      category: "correct",
      failureStage: null,
      correctnessReason: "OK",
      schemaErrors: [],
      performance: OK_STAGE,
      extraction: OK_STAGE,
      diagnostics: {
        files: 100,
        lines: 5000,
        identifiers: 1000,
        symbols: 500,
        types: 10000,
        instantiations,
        memoryUsedKB: 100000,
        memoryAllocs: 1000,
        configTimeSec: 0.01,
        parseTimeSec: 0.05,
        bindTimeSec: 0.02,
        checkTimeSec,
        emitTimeSec: 0,
        totalTimeSec: checkTimeSec !== null ? checkTimeSec + 0.1 : null,
      },
      processTimeMs: 1000,
      extractTimeMs: 1000,
      memoryUsedKB: 100000,
      peakRssKB: null,
      exitCode: 0,
      errorCodes: [],
      timedOut: false,
      outOfMemory: false,
      externalVerification: EXT_VERIFIED,
      fingerprint: "fp",
      measuredAt: "2026-01-01T00:00:00Z",
    });

    // Case A: Same conditions (different solver commit/srcHash allowed!) + one-sided null metric + missing problem
    const dirA = path.join(tmp, "a");
    const dirB = path.join(tmp, "b");
    fs.mkdirSync(dirA);
    fs.mkdirSync(dirB);
    fs.writeFileSync(
      path.join(dirA, "results.json"),
      JSON.stringify({
        meta: baseMeta,
        records: [
          mkRec("p1", "4k4/9/4G4/9/9/9/9/9/9 b G 1", 2.0, 100_000),
          mkRec("p2", "4k4/9/5B3/9/9/9/9/9/9 b G 1", 10.0, 200_000), // after has null checkTime!
          mkRec("only-in-before", "4k4/9/4G4/9/9/9/9/9/9 b G 1", 1.0, 50_000),
        ],
      }),
    );
    fs.writeFileSync(
      path.join(dirB, "results.json"),
      JSON.stringify({
        meta: { ...baseMeta, gitCommit: "bbb", srcHash: "srcB" },
        records: [
          mkRec("p1", "4k4/9/4G4/9/9/9/9/9/9 b G 1", 1.0, 50_000),
          mkRec("p2", "4k4/9/5B3/9/9/9/9/9/9 b G 1", null, 100_000),
        ],
      }),
    );

    const cmpStrict = compareBenchmarkRuns(dirA, dirB, { strict: true });
    assert.equal(cmpStrict.comparable, true);
    assert.equal(cmpStrict.commonCount, 2);
    assert.equal(cmpStrict.excludedProblems.length, 1);
    assert.equal(cmpStrict.excludedProblems[0].id, "only-in-before");
    // Pairwise checkTimeSec drops p2 from BOTH sides -> compares p1 (2.0 vs 1.0 -> -50%), NOT median(2,10)=6 vs 1!
    assert.equal(cmpStrict.metrics.checkTimeSec.pairedCount, 1);
    assert.equal(cmpStrict.metrics.checkTimeSec.droppedForMissing, 1);
    assert.equal(cmpStrict.metrics.checkTimeSec.beforeMedian, 2.0);
    assert.equal(cmpStrict.metrics.checkTimeSec.afterMedian, 1.0);
    assert.equal(cmpStrict.metrics.checkTimeSec.deltaPct, -50);

    // Case B: Different SFEN on same ID + different jobs -> strict MUST reject!
    const dirC = path.join(tmp, "c");
    fs.mkdirSync(dirC);
    fs.writeFileSync(
      path.join(dirC, "results.json"),
      JSON.stringify({
        meta: { ...baseMeta, jobs: 4 },
        records: [mkRec("p1", "4k4/9/5B3/9/9/9/9/9/9 b G 1", 1.0, 50_000)],
      }),
    );
    const cmpBad = compareBenchmarkRuns(dirA, dirC, { strict: true });
    assert.equal(cmpBad.comparable, false);
    assert.ok(cmpBad.blockingMismatches.some((m) => m.includes("SFEN differs")));
    assert.ok(cmpBad.blockingMismatches.some((m) => m.includes("Parallelism")));

    // Case C: --allow-config-difference allows config/fill diffs, but STILL blocks integrity (SFEN/dataset) and env (jobs/tsVersion)!
    const dirConfigOnly = path.join(tmp, "cfg");
    fs.mkdirSync(dirConfigOnly);
    fs.writeFileSync(
      path.join(dirConfigOnly, "results.json"),
      JSON.stringify({
        meta: {
          ...baseMeta,
          fillDefenderHandMode: false,
          config: { ...baseMeta.config, maxDepth: 9, fillDefenderHand: false },
        },
        records: [
          {
            ...mkRec("p1", "4k4/9/4G4/9/9/9/9/9/9 b G 1", 1.5, 80_000, false),
            config: {
              rules: "all-defenses",
              maxDepth: 9,
              maxNodes: 500,
              fillDefenderHand: false,
              variations: false,
            },
          },
        ],
      }),
    );
    const cmpCfgOk = compareBenchmarkRuns(dirA, dirConfigOnly, { allowConfigDifference: true });
    assert.equal(cmpCfgOk.comparable, true);
    assert.equal(cmpCfgOk.commonCount, 1);
    assert.ok(cmpCfgOk.warnings.some((w) => w.includes("[config-diff]") && w.includes("maxDepth")));
    assert.ok(
      cmpCfgOk.warnings.some((w) => w.includes("[config-diff]") && w.includes("fillDefenderHand")),
    );

    // allowConfigDifference must STILL reject integrity (SFEN) and env (jobs) mismatches in dirC!
    const cmpCfgStillBlocks = compareBenchmarkRuns(dirA, dirC, { allowConfigDifference: true });
    assert.equal(cmpCfgStillBlocks.comparable, false);
    assert.ok(cmpCfgStillBlocks.blockingMismatches.some((m) => m.includes("SFEN differs")));
    assert.ok(cmpCfgStillBlocks.blockingMismatches.some((m) => m.includes("Parallelism")));

    // Case D: --allow-env-difference allows env diffs (jobs/tsVersion), but STILL blocks integrity and config!
    const dirEnvOnly = path.join(tmp, "env");
    fs.mkdirSync(dirEnvOnly);
    fs.writeFileSync(
      path.join(dirEnvOnly, "results.json"),
      JSON.stringify({
        meta: { ...baseMeta, jobs: 4, tsVersion: "7.1.0" },
        records: [mkRec("p1", "4k4/9/4G4/9/9/9/9/9/9 b G 1", 1.5, 80_000)],
      }),
    );
    const cmpEnvOk = compareBenchmarkRuns(dirA, dirEnvOnly, { allowEnvDifference: true });
    assert.equal(cmpEnvOk.comparable, true);
    assert.ok(cmpEnvOk.warnings.some((w) => w.includes("[env-diff]") && w.includes("Parallelism")));

    const cmpEnvBlocksCfg = compareBenchmarkRuns(dirA, dirConfigOnly, { allowEnvDifference: true });
    assert.equal(cmpEnvBlocksCfg.comparable, false);
    assert.ok(cmpEnvBlocksCfg.blockingMismatches.some((m) => m.includes("maxDepth")));

    const cmpEnvBlocksIntegrity = compareBenchmarkRuns(dirA, dirC, { allowEnvDifference: true });
    assert.equal(cmpEnvBlocksIntegrity.comparable, false);
    assert.ok(cmpEnvBlocksIntegrity.blockingMismatches.some((m) => m.includes("SFEN differs")));

    const md = renderComparisonMarkdown(cmpStrict);
    assert.ok(md.includes("ペアワイズ中央値比較"));
    assert.ok(md.includes("比較対象外の問題"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Final Review P1 & P2-4: strict compare hash separation, missing metadata/hashes, runtime versions, record-meta consistency, and firstMovesVerified", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-strict-final-"));
  try {
    const baseMeta: BenchmarkRunMeta = {
      schemaVersion: "2.1.0",
      hashSchemaVersion: "2.1.0",
      runId: "r1",
      fingerprint: "fp1",
      gitCommit: "6c89841cec46",
      srcHash: "srcA",
      measurementHash: "meas1",
      evaluatorHash: "eval1",
      verifierHash: "ver1",
      reportingHash: "rep1",
      tsVersion: "7.0.2",
      nodeVersion: "v26.13.1",
      compilerFlags: ["--strict"],
      engineInfo: { python: "3.13.1", cshogi: "1.3.3", pythonShogi: "1.1.1" },
      os: "win32",
      cpu: "i7",
      totalMemoryGB: 16,
      dataset: "eval",
      datasetVersion: "1.1.0",
      datasetSha256: "dhash1",
      fillDefenderHandMode: "auto",
      config: {
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: false,
        variations: false,
      },
      timeoutMs: 20_000,
      extractTimeoutMs: 30_000,
      jobs: 1,
      repeats: 1,
      skipExtract: false,
      validateWithEngine: true,
      startedAt: "2026-01-01T00:00:00Z",
    };

    const mkRec = (
      id: string,
      overrides: Partial<BenchmarkRecord> = {},
    ): BenchmarkRecord => ({
      id,
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      tags: ["single-king"],
      dataset: "eval",
      config: {
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: false,
        variations: false,
      },
      expected: VERIFIED_MATE1,
      expectedSource: "dataset",
      actual: VALID_SOLVED_1,
      category: "correct",
      failureStage: null,
      correctnessReason: "OK",
      schemaErrors: [],
      performance: OK_STAGE,
      extraction: OK_STAGE,
      diagnostics: {
        files: 100,
        lines: 5000,
        identifiers: 1000,
        symbols: 500,
        types: 10000,
        instantiations: 100_000,
        memoryUsedKB: 100000,
        memoryAllocs: 1000,
        configTimeSec: 0.01,
        parseTimeSec: 0.05,
        bindTimeSec: 0.02,
        checkTimeSec: 1.5,
        emitTimeSec: 0,
        totalTimeSec: 1.6,
      },
      processTimeMs: 1000,
      extractTimeMs: 1000,
      memoryUsedKB: 100000,
      peakRssKB: null,
      exitCode: 0,
      errorCodes: [],
      timedOut: false,
      outOfMemory: false,
      externalVerification: EXT_VERIFIED,
      fingerprint: "fp",
      measuredAt: "2026-01-01T00:00:00Z",
      ...overrides,
    });

    const writeRun = (name: string, meta: BenchmarkRunMeta | null, records: BenchmarkRecord[]) => {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir, { recursive: true });
      if (meta) {
        fs.writeFileSync(path.join(dir, "results.json"), JSON.stringify({ meta, records }));
      } else {
        fs.writeFileSync(
          path.join(dir, "results.jsonl"),
          records.map((r) => JSON.stringify(r)).join("\n") + "\n",
        );
      }
      return dir;
    };

    const dBase = writeRun("base", baseMeta, [mkRec("p1")]);

    // 1. Solver-only change (srcHash only) -> STRICT PASS
    const dSrcOnly = writeRun("src-only", { ...baseMeta, srcHash: "srcB", gitCommit: "bbb" }, [
      mkRec("p1"),
    ]);
    assert.equal(compareBenchmarkRuns(dBase, dSrcOnly, { strict: true }).comparable, true);

    // 2. Reporting/comparison-only change (reportingHash only) -> STRICT PASS (non-blocking info warning)
    const dRepOnly = writeRun("rep-only", { ...baseMeta, reportingHash: "rep2" }, [mkRec("p1")]);
    const cmpRep = compareBenchmarkRuns(dBase, dRepOnly, { strict: true });
    assert.equal(cmpRep.comparable, true);
    assert.ok(cmpRep.warnings.some((w) => w.includes("reportingHash")));

    // 3. Measurement change (measurementHash differs) -> STRICT REJECT
    const dMeasDiff = writeRun("meas-diff", { ...baseMeta, measurementHash: "meas2" }, [
      mkRec("p1"),
    ]);
    const cmpMeas = compareBenchmarkRuns(dBase, dMeasDiff, { strict: true });
    assert.equal(cmpMeas.comparable, false);
    assert.ok(cmpMeas.blockingMismatches.some((m) => m.includes("Measurement hash")));

    // 4. Evaluator change (evaluatorHash differs) -> STRICT REJECT
    const dEvalDiff = writeRun("eval-diff", { ...baseMeta, evaluatorHash: "eval2" }, [mkRec("p1")]);
    const cmpEval = compareBenchmarkRuns(dBase, dEvalDiff, { strict: true });
    assert.equal(cmpEval.comparable, false);
    assert.ok(cmpEval.blockingMismatches.some((m) => m.includes("Evaluator hash")));

    // 5. External verifier change: blocked when validateWithEngine=true, NOT blocked when both validateWithEngine=false!
    const dVerDiff = writeRun("ver-diff", { ...baseMeta, verifierHash: "ver2" }, [mkRec("p1")]);
    const cmpVer = compareBenchmarkRuns(dBase, dVerDiff, { strict: true });
    assert.equal(cmpVer.comparable, false);
    assert.ok(cmpVer.blockingMismatches.some((m) => m.includes("verifier hash")));

    const dNoEng1 = writeRun(
      "no-eng-1",
      { ...baseMeta, validateWithEngine: false, engineInfo: null, verifierHash: "ver1" },
      [mkRec("p1")],
    );
    const dNoEng2 = writeRun(
      "no-eng-2",
      { ...baseMeta, validateWithEngine: false, engineInfo: null, verifierHash: "ver999" },
      [mkRec("p1")],
    );
    assert.equal(compareBenchmarkRuns(dNoEng1, dNoEng2, { strict: true }).comparable, true);

    // 6. Missing metadata -> STRICT REJECT
    const dNoMeta = writeRun("no-meta", null, [mkRec("p1")]);
    const cmpNoMeta = compareBenchmarkRuns(dBase, dNoMeta, { strict: true });
    assert.equal(cmpNoMeta.comparable, false);
    assert.ok(cmpNoMeta.blockingMismatches.some((m) => m.includes("Missing benchmark metadata")));

    // 7. Missing required hashes (legacy v2.0 format) -> STRICT REJECT, allowed ONLY in legacy-reference mode!
    const legacyMeta = { ...baseMeta };
    delete legacyMeta.measurementHash;
    delete legacyMeta.evaluatorHash;
    const dLegacy = writeRun("legacy", legacyMeta, [mkRec("p1")]);
    const cmpLegacyStrict = compareBenchmarkRuns(dBase, dLegacy, { strict: true });
    assert.equal(cmpLegacyStrict.comparable, false);
    assert.ok(cmpLegacyStrict.blockingMismatches.some((m) => m.includes("measurementHash")));
    const cmpLegacyRef = compareBenchmarkRuns(dBase, dLegacy, { allowLegacyFormat: true });
    assert.equal(cmpLegacyRef.comparable, true);
    assert.equal(cmpLegacyRef.mode, "legacy-reference");

    // 8. Node.js & Python version mismatches -> STRICT REJECT, allowed in env-difference mode
    const dNodeDiff = writeRun("node-diff", { ...baseMeta, nodeVersion: "v24.0.0" }, [mkRec("p1")]);
    const cmpNode = compareBenchmarkRuns(dBase, dNodeDiff, { strict: true });
    assert.equal(cmpNode.comparable, false);
    assert.ok(cmpNode.blockingMismatches.some((m) => m.includes("Node.js version")));
    assert.equal(compareBenchmarkRuns(dBase, dNodeDiff, { allowEnvDifference: true }).comparable, true);

    const dPyDiff = writeRun(
      "py-diff",
      { ...baseMeta, engineInfo: { python: "3.12.9", cshogi: "1.3.3", pythonShogi: "1.1.1" } },
      [mkRec("p1")],
    );
    const cmpPy = compareBenchmarkRuns(dBase, dPyDiff, { strict: true });
    assert.equal(cmpPy.comparable, false);
    assert.ok(cmpPy.blockingMismatches.some((m) => m.includes("Python version")));
    assert.equal(compareBenchmarkRuns(dBase, dPyDiff, { allowEnvDifference: true }).comparable, true);

    // 9. Per-problem config inconsistent with run metadata -> STRICT REJECT
    const dRecMetaMismatch = writeRun("rec-meta-bad", baseMeta, [
      mkRec("p1", { config: { ...baseMeta.config, maxDepth: 9 } }),
    ]);
    const cmpRecMeta = compareBenchmarkRuns(dBase, dRecMetaMismatch, { strict: true });
    assert.equal(cmpRecMeta.comparable, false);
    assert.ok(cmpRecMeta.blockingMismatches.some((m) => m.includes("inconsistent with run metadata")));

    // 10. Ground truth firstMovesVerified mismatch -> STRICT REJECT
    const dFMVDiff = writeRun("fmv-diff", baseMeta, [
      mkRec("p1", {
        expected: {
          ...VERIFIED_MATE1,
          verification: { ...VERIFIED_MATE1.verification, firstMovesVerified: false },
        },
      }),
    ]);
    const cmpFMV = compareBenchmarkRuns(dBase, dFMVDiff, { strict: true });
    assert.equal(cmpFMV.comparable, false);
    assert.ok(cmpFMV.blockingMismatches.some((m) => m.includes("firstMovesVerified")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Final Review P1 & P2-2: migrated baseline-v2 matches commit 6c89841 (hashes & LF datasetSha256) and validateDatasetsDir separates reverification scope", () => {
  // Verify measurementHash covers run.ts and excludes reporting files
  assert.equal(HASH_FILE_GROUPS.measurement.includes("benchmarks/scripts/run.ts"), true);
  assert.equal(
    HASH_FILE_GROUPS.measurement.includes("benchmarks/scripts/compare.ts" as never),
    false,
  );

  // Verify migrated baseline-v2/eval-default retains sourceCommit & matches git commit 6c89841cec46
  // (NOTE: intentionally does NOT permanently require current HEAD hashes to equal 6c89841!)
  const git6cHashes = computeHashesFromGitCommit("6c89841cec46");
  const git6cEvalDatasetHash = sha256NormalizedFromGitCommit(
    "6c89841cec46",
    "benchmarks/datasets/evaluation.json",
  );
  const evalDir = path.resolve(DATASETS_DIR, "../results/baseline-v2/eval-default");
  const migratedMeta = JSON.parse(
    fs.readFileSync(path.join(evalDir, "meta.json"), "utf8"),
  ) as BenchmarkRunMeta;
  const resultsJson = JSON.parse(
    fs.readFileSync(path.join(evalDir, "results.json"), "utf8"),
  ) as { meta: BenchmarkRunMeta; records: BenchmarkRecord[] };
  const originalMeta = JSON.parse(
    fs.readFileSync(path.join(evalDir, "meta.original.json"), "utf8"),
  ) as BenchmarkRunMeta;

  assert.equal(migratedMeta.gitCommit, "6c89841cec46");
  assert.equal(migratedMeta.measurementHash, git6cHashes.measurementHash);
  assert.equal(migratedMeta.evaluatorHash, git6cHashes.evaluatorHash);
  assert.equal(migratedMeta.verifierHash, git6cHashes.verifierHash);
  assert.equal(migratedMeta.reportingHash, git6cHashes.reportingHash);
  assert.equal(migratedMeta.srcHash, git6cHashes.srcHash);
  assert.equal(migratedMeta.datasetSha256, git6cEvalDatasetHash);
  assert.deepEqual(resultsJson.meta, migratedMeta);
  assert.equal(resultsJson.records.length, 182);
  assert.ok(migratedMeta.metaMigration);
  assert.equal(migratedMeta.metaMigration.sourceCommit, "6c89841cec46");
  assert.equal(migratedMeta.metaMigration.datasetHashNormalization, "utf8-lf");
  assert.equal(migratedMeta.metaMigration.previousFields?.datasetSha256, originalMeta.datasetSha256);
  assert.equal(originalMeta.schemaVersion, "2.0.0");

  // validateDatasetsDir in lightweight mode MUST NOT claim independent ground-truth recomputation
  const valRes = validateDatasetsDir(DATASETS_DIR, { skipEngine: true });
  assert.equal(valRes.ok, true);
  assert.equal(valRes.stats.reverification.mode, "none");
  assert.equal(valRes.stats.reverification.groundTruthRecomputed, false);
  assert.equal(valRes.stats.reverification.forcedMateProven, 0);
  assert.equal(valRes.stats.reverification.shortestVerified, 0);
  assert.equal(valRes.stats.reverification.firstMovesVerified, 0);
});

test("Final Review P1-2: LF and CRLF produce identical dataset SHA-256 across TypeScript and Python while content changes differ", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-lf-hash-"));
  try {
    const lfText = '[\n  {\n    "id": "p1",\n    "sfen": "4k4/9/4G4/9/9/9/9/9/9 b G 1"\n  }\n]\n';
    const crlfText = lfText.replace(/\n/g, "\r\n");
    const diffText = lfText.replace('"p1"', '"p2"');

    const lfFile = path.join(tmp, "lf.json");
    const crlfFile = path.join(tmp, "crlf.json");
    const diffFile = path.join(tmp, "diff.json");
    fs.writeFileSync(lfFile, Buffer.from(lfText, "utf8"));
    fs.writeFileSync(crlfFile, Buffer.from(crlfText, "utf8"));
    fs.writeFileSync(diffFile, Buffer.from(diffText, "utf8"));

    const hLf = sha256NormalizedFile(lfFile);
    const hCrlf = sha256NormalizedFile(crlfFile);
    const hDiff = sha256NormalizedFile(diffFile);

    assert.equal(hLf, hCrlf);
    assert.equal(hLf, sha256NormalizedBuffer(Buffer.from(crlfText, "utf8")));
    assert.notEqual(hLf, hDiff);

    // Cross-check identical SHA-256 with Python helper (dataset_io.py) when Python is available
    const pyScript = path.join(REPO_ROOT, "benchmarks/scripts/dataset_io.py");
    let pyCmd: string | null = null;
    for (const candidate of ["python3", "python"]) {
      try {
        execFileSync(candidate, ["--version"], { stdio: "ignore" });
        pyCmd = candidate;
        break;
      } catch {
        // try next
      }
    }
    if (pyCmd) {
      const pyLf = execFileSync(pyCmd, [pyScript, lfFile], { encoding: "utf8" }).trim();
      const pyCrlf = execFileSync(pyCmd, [pyScript, crlfFile], { encoding: "utf8" }).trim();
      const pyDiff = execFileSync(pyCmd, [pyScript, diffFile], { encoding: "utf8" }).trim();
      assert.equal(pyLf, hLf);
      assert.equal(pyCrlf, hLf);
      assert.equal(pyDiff, hDiff);
      assert.notEqual(pyLf, pyDiff);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Final Review P2-3 & P2-4: mutating actual target files changes corresponding responsibility hashes and gates strict compare", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-hash-mutation-"));
  try {
    const fakeRepo = path.join(tmp, "repo");
    const relFiles = [
      "src/index.ts",
      ...new Set([
        ...HASH_FILE_GROUPS.measurement,
        ...HASH_FILE_GROUPS.evaluator,
        ...HASH_FILE_GROUPS.verifier,
        ...HASH_FILE_GROUPS.reporting,
      ]),
    ];
    for (const rel of relFiles) {
      const dst = path.join(fakeRepo, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(REPO_ROOT, rel), dst);
    }

    const h0 = computeAllBenchmarkHashes(fakeRepo);
    const makeRunDir = (name: string, hashes: ReturnType<typeof computeAllBenchmarkHashes>) => {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir, { recursive: true });
      const meta: BenchmarkRunMeta = {
        schemaVersion: "2.2.0",
        hashSchemaVersion: hashes.hashSchemaVersion,
        runId: name,
        fingerprint: `fp-${name}`,
        gitCommit: "abcdef123456",
        srcHash: hashes.srcHash,
        measurementHash: hashes.measurementHash,
        evaluatorHash: hashes.evaluatorHash,
        verifierHash: hashes.verifierHash,
        reportingHash: hashes.reportingHash,
        tsVersion: "7.0.2",
        nodeVersion: "v26.13.1",
        compilerFlags: ["--strict"],
        engineInfo: { python: "3.13.1", cshogi: "1.3.3", pythonShogi: "1.1.1" },
        os: "linux",
        cpu: "x64",
        totalMemoryGB: 16,
        dataset: "smoke",
        datasetVersion: "1.1.0",
        datasetSha256: "dhash",
        fillDefenderHandMode: "auto",
        config: {
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 500,
          fillDefenderHand: true,
          variations: false,
        },
        timeoutMs: 20_000,
        extractTimeoutMs: 30_000,
        jobs: 1,
        repeats: 1,
        skipExtract: false,
        validateWithEngine: true,
        startedAt: "2026-01-01T00:00:00Z",
      };
      const rec: BenchmarkRecord = {
        id: "p1",
        sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
        tags: ["single-king"],
        dataset: "smoke",
        config: meta.config,
        expected: VERIFIED_MATE1,
        expectedSource: "dataset",
        actual: VALID_SOLVED_1,
        category: "correct",
        failureStage: null,
        correctnessReason: "OK",
        schemaErrors: [],
        performance: OK_STAGE,
        extraction: OK_STAGE,
        diagnostics: {
          files: 100,
          lines: 5000,
          identifiers: 1000,
          symbols: 500,
          types: 10000,
          instantiations: 100_000,
          memoryUsedKB: 100000,
          memoryAllocs: 1000,
          configTimeSec: 0.01,
          parseTimeSec: 0.05,
          bindTimeSec: 0.02,
          checkTimeSec: 1.5,
          emitTimeSec: 0,
          totalTimeSec: 1.6,
        },
        processTimeMs: 1000,
        extractTimeMs: 1000,
        memoryUsedKB: 100000,
        peakRssKB: null,
        exitCode: 0,
        errorCodes: [],
        timedOut: false,
        outOfMemory: false,
        externalVerification: EXT_VERIFIED,
        fingerprint: "fp",
        measuredAt: "2026-01-01T00:00:00Z",
      };
      fs.writeFileSync(path.join(dir, "results.json"), JSON.stringify({ meta, records: [rec] }));
      return dir;
    };

    const mutateAndHash = (rel: string, suffix: string) => {
      const target = path.join(fakeRepo, rel);
      const orig = fs.readFileSync(target, "utf8");
      fs.writeFileSync(target, orig + suffix, "utf8");
      const mutated = computeAllBenchmarkHashes(fakeRepo);
      fs.writeFileSync(target, orig, "utf8");
      return mutated;
    };

    const baseDir = makeRunDir("base", h0);

    // 1. Mutating src/ ONLY changes srcHash -> STRICT PASS
    const hSrc = mutateAndHash("src/index.ts", "\n// solver optimization\n");
    assert.notEqual(hSrc.srcHash, h0.srcHash);
    assert.equal(hSrc.measurementHash, h0.measurementHash);
    assert.equal(hSrc.evaluatorHash, h0.evaluatorHash);
    assert.equal(hSrc.verifierHash, h0.verifierHash);
    assert.equal(hSrc.reportingHash, h0.reportingHash);
    assert.equal(compareBenchmarkRuns(baseDir, makeRunDir("src", hSrc), { strict: true }).comparable, true);

    // 2. Mutating report.ts ONLY changes reportingHash -> STRICT PASS
    const hRep = mutateAndHash("benchmarks/scripts/report.ts", "\n// formatting tweak\n");
    assert.notEqual(hRep.reportingHash, h0.reportingHash);
    assert.equal(hRep.measurementHash, h0.measurementHash);
    assert.equal(hRep.evaluatorHash, h0.evaluatorHash);
    assert.equal(compareBenchmarkRuns(baseDir, makeRunDir("rep", hRep), { strict: true }).comparable, true);

    // 3. Mutating run.ts changes measurementHash -> STRICT REJECT
    const hRun = mutateAndHash("benchmarks/scripts/run.ts", "\n// measurement change\n");
    assert.notEqual(hRun.measurementHash, h0.measurementHash);
    const cmpRun = compareBenchmarkRuns(baseDir, makeRunDir("run", hRun), { strict: true });
    assert.equal(cmpRun.comparable, false);
    assert.ok(cmpRun.blockingMismatches.some((m) => m.includes("Measurement hash")));

    // 4. Mutating evaluator.ts changes evaluatorHash -> STRICT REJECT
    const hEval = mutateAndHash("benchmarks/scripts/evaluator.ts", "\n// judging change\n");
    assert.notEqual(hEval.evaluatorHash, h0.evaluatorHash);
    const cmpEval = compareBenchmarkRuns(baseDir, makeRunDir("eval", hEval), { strict: true });
    assert.equal(cmpEval.comparable, false);
    assert.ok(cmpEval.blockingMismatches.some((m) => m.includes("Evaluator hash")));

    // 5. Mutating engine_adapter.py changes verifierHash -> STRICT REJECT
    const hVer = mutateAndHash("benchmarks/reference/engine_adapter.py", "\n# verifier change\n");
    assert.notEqual(hVer.verifierHash, h0.verifierHash);
    const cmpVer = compareBenchmarkRuns(baseDir, makeRunDir("ver", hVer), { strict: true });
    assert.equal(cmpVer.comparable, false);
    assert.ok(cmpVer.blockingMismatches.some((m) => m.includes("verifier hash")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 7. 既存コアテスト（外部エンジン・生成TS・パーサー・診断・タイムアウト・レポート・CSV）
// ---------------------------------------------------------------------------

test("External shogi engine adapter: legal moves, mate verification, optimality & solution validation", (t) => {
  if (!hasExternalEngine()) {
    t.skip("External shogi engine (cshogi) is not installed in this environment");
    return;
  }
  const info = getEngineInfo();
  assert.ok(info.cshogi.length > 0);

  const [startpos] = analyzePositionsExternal(
    [{ sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1" }],
    true,
  );
  assert.equal(startpos.isOk, true);
  assert.equal(startpos.legalMoves.length, 30);
  assert.equal(startpos.pythonShogiChecked, info.pythonShogi !== null);
  assert.equal(startpos.pythonShogiDiff, null);

  const okVal = validateSolutionExternal({
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    answer: VALID_SOLVED_1,
    fillDefenderHand: true,
    rules: "all-defenses",
  });
  assert.equal(okVal.valid, true);
  assert.equal(okVal.optimalityStatus, "verified");

  const badVal = validateSolutionExternal({
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    answer: { ...VALID_SOLVED_1, solution: ["G*5d"], firstMoves: ["G*5d"] },
    fillDefenderHand: true,
    rules: "all-defenses",
  });
  assert.equal(badVal.valid, false);
});

test("Generated TS sources pass only SFEN & search config without expected answer", () => {
  const cfg = {
    rules: "all-defenses" as const,
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: true,
    variations: false,
  };
  const perfSrc = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfg, "../../src");
  const codeOnly = perfSrc
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
  assert.ok(codeOnly.includes("export type Answer = Solve<"));
  assert.ok(!codeOnly.includes("G*5b"));
  assert.ok(!codeOnly.includes("AssertEqual"));

  const extSrc = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfg, "../../src");
  assert.ok(extSrc.includes("export const __RESULT__ = __eval<Expand<Answer>>();"));
  assert.ok(!extSrc.includes("G*5b"));
});

test("parseEmittedTypeLiteral & parseExtendedDiagnostics parse TS 7.0.2 outputs accurately", () => {
  const solvedDts = `
export declare const __RESULT__: {
    status: "solved";
    mateIn: 3;
    solution: ["S*2d", "1c1b", "G*2b"];
    firstMoves: ["S*2d"];
    remainingAttackerHand: { P: 0; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0; };
    hasExtraPieces: false;
    hasMultipleShortestFirstMoves: false;
    hasMultipleSolutions: false;
};`;
  const parsed = parseEmittedTypeLiteral(solvedDts);
  assert.equal(validateSolveAnswerSchema(parsed).ok, true);

  const diag = parseExtendedDiagnostics(
    "Files: 134\nTypes: 646519\nInstantiations: 28051875\nMemory used: 688128K\nCheck time: 2.45s\nTotal time: 2.63s\n",
  );
  assert.equal(diag.files, 134);
  assert.equal(diag.memoryUsedKB, 688128);
  assert.equal(diag.checkTimeSec, 2.45);
});

test("execTsc terminates cleanly on short timeout without misclassifying as OOM", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-to-"));
  try {
    const heavyFile = path.join(tmp, "heavy.ts");
    const srcPath = path.join(BENCH_DIR, "..", "src").replace(/\\/g, "/");
    fs.writeFileSync(
      heavyFile,
      generatePerfBenchmarkSource(
        "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1",
        {
          rules: "all-defenses",
          maxDepth: 15,
          maxNodes: 5000,
          fillDefenderHand: true,
          variations: false,
        },
        srcPath,
      ),
      "utf8",
    );
    const res = await execTsc(["--noEmit", "--skipLibCheck", heavyFile], 5);
    assert.equal(res.timedOut, true);
    assert.equal(res.outOfMemory, false);
    assert.ok(res.processTimeMs < 5000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("buildReport separates depth-insufficient problems and exports all 14 numerator/denominator ratios & CSV", () => {
  const mkRec = (id: string, mateIn: number, category: BenchmarkCategory, failureStage: "performance" | "extraction" | null = null): BenchmarkRecord => ({
    id,
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    tags: ["single-king"],
    sourceName: "tmpl-a",
    template: "tmpl-a",
    dataset: "eval",
    config: { rules: "all-defenses", maxDepth: 7, maxNodes: 500, fillDefenderHand: true, variations: false },
    expected: { ...VERIFIED_MATE1, mateIn },
    actual: category === "correct" ? { ...VALID_SOLVED_1, mateIn } : null,
    category,
    failureStage,
    correctnessReason: category,
    schemaErrors: [],
    performance: OK_STAGE,
    extraction: OK_STAGE,
    diagnostics: {
      files: 100, lines: 5000, identifiers: 1000, symbols: 500,
      types: 10000, instantiations: 50000, memoryUsedKB: 100000, memoryAllocs: 1000,
      configTimeSec: 0.01, parseTimeSec: 0.05, bindTimeSec: 0.02, checkTimeSec: 1.0, emitTimeSec: 0, totalTimeSec: 1.1,
    },
    processTimeMs: 1100,
    extractTimeMs: 1200,
    memoryUsedKB: 100000,
    peakRssKB: null,
    exitCode: 0,
    errorCodes: [],
    timedOut: category === "timeout",
    outOfMemory: false,
    externalVerification: category === "correct" ? EXT_VERIFIED : EXT_NA,
    fingerprint: "fp",
    measuredAt: "2026-01-01T00:00:00Z",
  });

  const recs = [
    mkRec("p1", 1, "correct"),
    mkRec("p2", 9, "node-limit"), // beyond maxDepth=7!
    mkRec("p3", 5, "timeout", "extraction"),
  ];
  const rep = buildReport({ meta: null, records: recs });
  assert.equal(rep.overall.beyondConfiguredDepth, 1);
  assert.equal(rep.overall.withinConfiguredDepth, 2);
  assert.equal(rep.overall.extractTimeouts, 1);
  assert.equal(rep.overall.perfTimeouts, 0);
  assert.equal(rep.overall.rates.overallSuccessRate.numerator, 1);
  assert.equal(rep.overall.rates.overallSuccessRate.denominator, 3);
  assert.equal(rep.overall.rates.withinConfiguredDepthSuccessRate.numerator, 1);
  assert.equal(rep.overall.rates.withinConfiguredDepthSuccessRate.denominator, 2);
  assert.equal(rep.overall.rates.extractTimeoutRate.numerator, 1);

  const md = renderReportMarkdown(rep);
  assert.ok(md.includes("解答抽出時タイムアウト率"));
  assert.ok(md.includes("設定上の探索深さでは原理的に解答不可能"));

  const csv = recordsToCsv(recs);
  assert.ok(csv.includes("id,algorithm,category,failureStage,fillDefenderHand"));
  assert.ok(csv.includes("p3,iddfs,timeout,extraction"));
  assert.equal(rep.byAlgorithm.length, 1);
  assert.equal(rep.byAlgorithm[0].total, 3);
});

// ---------------------------------------------------------------------------
// 9. Phase 6-B-1: アルゴリズム選択・フィンガープリント・resume保護・アルゴリズム間厳密比較
// ---------------------------------------------------------------------------

test("Phase 6-B-1: perf/extract source generation embeds algorithm consistently and CLI rejects unsupported algorithms", () => {
  const cfg = {
    algorithm: "iddfs" as const,
    rules: "tsume" as const,
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: true,
    variations: false,
  };
  const perfSrc = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfg, "../../src");
  const extSrc = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfg, "../../src");
  assert.ok(perfSrc.includes('algorithm: "iddfs";'));
  assert.ok(extSrc.includes('algorithm: "iddfs";'));

  const cfgBdfs: SearchConfig = { ...cfg, algorithm: "bounded-dfs" };
  const perfSrcBdfs = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgBdfs, "../../src");
  const extSrcBdfs = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgBdfs, "../../src");
  assert.ok(perfSrcBdfs.includes('algorithm: "bounded-dfs";'));
  assert.ok(extSrcBdfs.includes('algorithm: "bounded-dfs";'));

  const cfgMemo: SearchConfig = { ...cfg, algorithm: "memoized-iddfs" };
  const perfSrcMemo = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgMemo, "../../src");
  const extSrcMemo = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgMemo, "../../src");
  assert.ok(perfSrcMemo.includes('algorithm: "memoized-iddfs";'));
  assert.ok(extSrcMemo.includes('algorithm: "memoized-iddfs";'));

  const cfgPn: SearchConfig = { ...cfg, algorithm: "pn" };
  const perfSrcPn = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgPn, "../../src");
  const extSrcPn = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgPn, "../../src");
  assert.ok(perfSrcPn.includes('algorithm: "pn";'));
  assert.ok(extSrcPn.includes('algorithm: "pn";'));

  const cfgDfPn: SearchConfig = { ...cfg, algorithm: "df-pn" };
  const perfSrcDfPn = generatePerfBenchmarkSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgDfPn, "../../src");
  const extSrcDfPn = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfgDfPn, "../../src");
  assert.ok(perfSrcDfPn.includes('algorithm: "df-pn";'));
  assert.ok(extSrcDfPn.includes('algorithm: "df-pn";'));

  // Unsupported algorithm must be rejected (non-zero exit, never silently fallback to iddfs!)
  const runBad = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, "benchmarks", "scripts", "run.ts"), "--algorithm", "alpha-beta"],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  assert.notEqual(runBad.status, 0);
  assert.ok((runBad.stderr + runBad.stdout).includes("Unsupported algorithm"));

  const verifyBad = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, "benchmarks", "reference", "verify-solver.ts"), "--algorithm", "alpha-beta"],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  assert.notEqual(verifyBad.status, 0);
  assert.ok((verifyBad.stderr + verifyBad.stdout).includes("Unsupported algorithm"));
});

test("Phase 6-B-1: fingerprint separates algorithms and --resume refuses mismatched algorithm", () => {
  const fpIddfs = computeRunFingerprint({
    algorithm: "iddfs",
    gitCommit: "abc123456789",
    srcHash: "s1",
    measurementHash: "m1",
    evaluatorHash: "e1",
    tsVersion: "7.0.2",
    datasetSha256: "d1",
    rules: "all-defenses",
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: "auto",
    variations: false,
    timeoutMs: 20000,
  });
  const fpOther = computeRunFingerprint({
    algorithm: "bounded-dfs" as unknown as "iddfs",
    gitCommit: "abc123456789",
    srcHash: "s1",
    measurementHash: "m1",
    evaluatorHash: "e1",
    tsVersion: "7.0.2",
    datasetSha256: "d1",
    rules: "all-defenses",
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: "auto",
    variations: false,
    timeoutMs: 20000,
  });
  assert.notEqual(fpIddfs, fpOther);

  // Resume against an existing run directory with a different recorded algorithm MUST fail
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-resume-alg-"));
  try {
    fs.writeFileSync(
      path.join(tmp, "meta.json"),
      JSON.stringify({
        schemaVersion: "2.3.0",
        fingerprint: "other-fp",
        config: {
          algorithm: "bounded-dfs",
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 500,
          fillDefenderHand: false,
          variations: false,
        },
      }),
      "utf8",
    );
    fs.writeFileSync(path.join(tmp, "results.jsonl"), "", "utf8");
    const res = spawnSync(
      process.execPath,
      [
        path.join(REPO_ROOT, "benchmarks", "scripts", "run.ts"),
        "--algorithm",
        "iddfs",
        "--dataset",
        "smoke",
        "--limit",
        "1",
        "--skip-overhead",
        "--no-engine-validate",
        "--out",
        tmp,
        "--resume",
      ],
      { cwd: REPO_ROOT, encoding: "utf8" },
    );
    assert.notEqual(res.status, 0);
    assert.ok((res.stderr + res.stdout).includes("--resume refused because algorithm differs"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Phase 6-B-1: --allow-algorithm-difference permits only algorithm diff while strictly blocking other diffs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-cmp-alg-"));
  try {
    const mkMeta = (overrides: Record<string, unknown> = {}): BenchmarkRunMeta => ({
      schemaVersion: "2.3.0",
      hashSchemaVersion: "2.2.0",
      runId: "r1",
      fingerprint: "fp1",
      gitCommit: "abc123456789",
      srcHash: "src1",
      measurementHash: "meas1",
      evaluatorHash: "eval1",
      verifierHash: "ver1",
      reportingHash: "rep1",
      tsVersion: "7.0.2",
      nodeVersion: "v26.13.1",
      compilerFlags: ["--strict"],
      engineInfo: { python: "3.13.1", cshogi: "1.3.3", pythonShogi: "1.1.1" },
      os: "win32",
      cpu: "i7",
      totalMemoryGB: 16,
      dataset: "smoke",
      datasetVersion: "1.1.0",
      datasetSha256: "ds1",
      fillDefenderHandMode: "auto",
      config: {
        algorithm: "iddfs",
        preset: "default",
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: false,
        variations: false,
      },
      timeoutMs: 20000,
      extractTimeoutMs: 30000,
      jobs: 1,
      repeats: 1,
      skipExtract: false,
      validateWithEngine: true,
      startedAt: "2026-12-04T00:00:00Z",
      ...overrides,
    });

    const mkRec = (alg: string, cfgOverrides: Record<string, unknown> = {}): BenchmarkRecord => ({
      id: "p1",
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      tags: ["single-line"],
      dataset: "smoke",
      config: {
        algorithm: alg as "iddfs",
        preset: "default",
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: true,
        variations: false,
        ...cfgOverrides,
      },
      expected: VERIFIED_MATE1,
      expectedSource: "dataset",
      actual: VALID_SOLVED_1,
      category: "correct",
      failureStage: null,
      correctnessReason: "ok",
      schemaErrors: [],
      performance: OK_STAGE,
      extraction: OK_STAGE,
      diagnostics: {
        files: 100,
        lines: 5000,
        identifiers: 1000,
        symbols: 500,
        types: 10000,
        instantiations: 50000,
        memoryUsedKB: 100000,
        memoryAllocs: 1000,
        configTimeSec: 0.01,
        parseTimeSec: 0.05,
        bindTimeSec: 0.02,
        checkTimeSec: 1.0,
        emitTimeSec: 0,
        totalTimeSec: 1.1,
      },
      processTimeMs: 1100,
      extractTimeMs: 1200,
      memoryUsedKB: 100000,
      peakRssKB: null,
      exitCode: 0,
      errorCodes: [],
      timedOut: false,
      outOfMemory: false,
      externalVerification: EXT_VERIFIED,
      fingerprint: "fp1",
      measuredAt: "2026-12-04T00:00:00Z",
    });

    const writeRun = (name: string, meta: BenchmarkRunMeta, recs: BenchmarkRecord[]) => {
      const dir = path.join(tmp, name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta), "utf8");
      fs.writeFileSync(
        path.join(dir, "results.jsonl"),
        recs.map((r) => JSON.stringify(r)).join("\n") + "\n",
        "utf8",
      );
      return dir;
    };

    const dirIddfs = writeRun("iddfs", mkMeta(), [mkRec("iddfs")]);
    const dirOtherAlg = writeRun(
      "other-alg",
      mkMeta({
        srcHash: "src2",
        config: {
          algorithm: "bounded-dfs" as unknown as "iddfs",
          preset: "default",
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 500,
          fillDefenderHand: false,
          variations: false,
        },
      }),
      [mkRec("bounded-dfs")],
    );

    // 1. Default strict mode MUST reject different algorithms
    const cmpStrict = compareBenchmarkRuns(dirIddfs, dirOtherAlg, { strict: true });
    assert.equal(cmpStrict.comparable, false);
    assert.ok(cmpStrict.blockingMismatches.some((m) => m.includes("algorithm differs")));

    // 2. Explicit --allow-algorithm-difference MUST allow algorithm-only diff
    const cmpAlgOk = compareBenchmarkRuns(dirIddfs, dirOtherAlg, {
      strict: true,
      allowAlgorithmDifference: true,
    });
    assert.equal(cmpAlgOk.comparable, true);
    assert.equal(cmpAlgOk.mode, "algorithm-difference");
    assert.equal(cmpAlgOk.commonCount, 1);
    assert.ok(cmpAlgOk.warnings.some((w) => w.includes("[algo-diff]")));
    const md = renderComparisonMarkdown(cmpAlgOk);
    assert.ok(md.includes("--allow-algorithm-difference"));
    assert.ok(md.includes("Before `iddfs` → After `bounded-dfs`"));

    // 3. --allow-algorithm-difference MUST STILL REJECT non-algorithm diffs (e.g., maxNodes / rules / timeoutMs / measurementHash)
    const dirOtherAlgAndNodes = writeRun(
      "other-alg-nodes",
      mkMeta({
        config: {
          algorithm: "bounded-dfs" as unknown as "iddfs",
          preset: "default",
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 1000,
          fillDefenderHand: false,
          variations: false,
        },
      }),
      [mkRec("bounded-dfs", { maxNodes: 1000 })],
    );
    const cmpAlgNodesReject = compareBenchmarkRuns(dirIddfs, dirOtherAlgAndNodes, {
      strict: true,
      allowAlgorithmDifference: true,
    });
    assert.equal(cmpAlgNodesReject.comparable, false);
    assert.ok(cmpAlgNodesReject.blockingMismatches.some((m) => m.includes("maxNodes differs")));

    const dirOtherAlgAndTimeout = writeRun(
      "other-alg-timeout",
      mkMeta({
        timeoutMs: 30000,
        config: {
          algorithm: "bounded-dfs" as unknown as "iddfs",
          preset: "default",
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 500,
          fillDefenderHand: false,
          variations: false,
        },
      }),
      [mkRec("bounded-dfs")],
    );
    const cmpAlgTimeoutReject = compareBenchmarkRuns(dirIddfs, dirOtherAlgAndTimeout, {
      strict: true,
      allowAlgorithmDifference: true,
    });
    assert.equal(cmpAlgTimeoutReject.comparable, false);
    assert.ok(cmpAlgTimeoutReject.blockingMismatches.some((m) => m.includes("timeoutMs differs")));

    const dirOtherAlgAndMeasHash = writeRun(
      "other-alg-meas",
      mkMeta({
        measurementHash: "meas-different",
        config: {
          algorithm: "bounded-dfs" as unknown as "iddfs",
          preset: "default",
          rules: "all-defenses",
          maxDepth: 7,
          maxNodes: 500,
          fillDefenderHand: false,
          variations: false,
        },
      }),
      [mkRec("bounded-dfs")],
    );
    const cmpAlgMeasReject = compareBenchmarkRuns(dirIddfs, dirOtherAlgAndMeasHash, {
      strict: true,
      allowAlgorithmDifference: true,
    });
    assert.equal(cmpAlgMeasReject.comparable, false);
    assert.ok(
      cmpAlgMeasReject.blockingMismatches.some((m) => m.includes("Measurement hash differs")),
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
