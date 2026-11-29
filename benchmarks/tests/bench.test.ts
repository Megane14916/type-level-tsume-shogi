import assert from "node:assert/strict";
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
  classifyBenchmarkOutcome,
  detectOutOfMemory,
  extractErrorCodes,
  isCompilerLimitError,
  parseEmittedTypeLiteral,
  parseExtendedDiagnostics,
} from "../scripts/diagnostics.ts";
import { buildReport, renderReportMarkdown } from "../scripts/report.ts";
import { computeRunFingerprint, recordsToCsv } from "../scripts/run.ts";
import {
  execTsc,
  generateExtractWrapperSource,
  generatePerfBenchmarkSource,
} from "../scripts/tsc-runner.ts";
import type { BenchmarkRecord, DatasetProblem } from "../scripts/types.ts";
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

// ---------------------------------------------------------------------------
// 1 & 2 & 3 & 4: Dataset schema, duplicate IDs, SFEN, canonical overlap, verification state
// ---------------------------------------------------------------------------

test("1-4. validateDatasetsDir detects duplicate IDs, bad SFEN, hash mismatch, and dev/eval overlap", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-ds-"));
  try {
    const validProblem: DatasetProblem = {
      id: "p-001",
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      tags: ["single-king"],
      fillDefenderHand: true,
      source: { name: "test", license: "MIT" },
      expected: {
        "all-defenses": {
          status: "solved",
          mateIn: 1,
          firstMoves: ["G*5b"],
          solution: ["G*5b"],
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

    // Same position color-flipped (white attacker) -> canonical overlap!
    const flippedOverlap: DatasetProblem = {
      ...validProblem,
      id: "p-002",
      sfen: "9/9/9/9/9/9/4g4/9/4K4 w g 1",
    };

    // Duplicate ID + invalid SFEN + even mateIn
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
// 5 & 6: External engine legal move & mate verification (explicit skip if missing)
// ---------------------------------------------------------------------------

test("5-6. External shogi engine adapter: legal moves, mate verification, and solution validation", (t) => {
  if (!hasExternalEngine()) {
    t.skip("External shogi engine (cshogi) is not installed in this environment");
    return;
  }
  const info = getEngineInfo();
  assert.ok(info.cshogi.length > 0);

  // Legal moves on startpos = 30
  const [startpos] = analyzePositionsExternal(
    [{ sfen: "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1" }],
    true,
  );
  assert.equal(startpos.isOk, true);
  assert.equal(startpos.legalMoves.length, 30);
  assert.equal(startpos.pythonShogiDiff, null);

  // Mate in 1 verification
  const [mate1] = verifyTsumeExternal([
    {
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      rules: "all-defenses",
      fillDefenderHand: true,
      maxDepth: 5,
    },
  ]);
  assert.equal(mate1.status, "solved");
  assert.equal(mate1.mateIn, 1);
  assert.deepEqual(mate1.firstMoves, ["G*5b"]);
  assert.equal(mate1.verification.shortestVerified, true);

  // Valid vs invalid solution checking
  const okVal = validateSolutionExternal({
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    answer: { status: "solved", mateIn: 1, solution: ["G*5b"] },
    fillDefenderHand: true,
    rules: "all-defenses",
  });
  assert.equal(okVal.valid, true);

  const badVal = validateSolutionExternal({
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    answer: { status: "solved", mateIn: 1, solution: ["G*5d"] },
    fillDefenderHand: true,
    rules: "all-defenses",
  });
  assert.equal(badVal.valid, false);
});

// ---------------------------------------------------------------------------
// 7: Generated TypeScript benchmark & extract sources (no expected answer leak!)
// ---------------------------------------------------------------------------

test("7. Generated TS sources pass only SFEN & search config without expected answer", () => {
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
  assert.ok(codeOnly.includes("maxDepth: 7"));
  assert.ok(codeOnly.includes("maxNodes: 500"));
  assert.ok(!codeOnly.includes("G*5b"));
  assert.ok(!codeOnly.includes("AssertEqual"));
  assert.ok(!codeOnly.includes("expected"));

  const extSrc = generateExtractWrapperSource("4k4/9/4G4/9/9/9/9/9/9 b G 1", cfg, "../../src");
  assert.ok(extSrc.includes("export const __RESULT__ = __eval<Expand<Answer>>();"));
  assert.ok(!extSrc.includes("G*5b"));
});

// ---------------------------------------------------------------------------
// 8: Emitted .d.ts type literal parser
// ---------------------------------------------------------------------------

test("8. parseEmittedTypeLiteral extracts solved, no-mate, depth-limit, internal-error, unions, and never", () => {
  const solvedDts = `
export declare const __RESULT__: {
    status: "solved";
    mateIn: 3;
    solution: ["S*2d", "1c1b", "G*2b"];
    firstMoves: ["S*2d"];
    hasExtraPieces: false;
    hasMultipleShortestFirstMoves: false;
};
`;
  const parsed = parseEmittedTypeLiteral(solvedDts) as Record<string, unknown>;
  assert.equal(parsed.status, "solved");
  assert.equal(parsed.mateIn, 3);
  assert.deepEqual(parsed.solution, ["S*2d", "1c1b", "G*2b"]);
  assert.equal(parsed.hasExtraPieces, false);

  const errDts = `export declare const __RESULT__: { status: "internal-error"; reason: "move-generation-failed"; };`;
  const parsedErr = parseEmittedTypeLiteral(errDts) as Record<string, unknown>;
  assert.equal(parsedErr.status, "internal-error");
  assert.equal(parsedErr.reason, "move-generation-failed");

  const unionDts = `export declare const __RESULT__: { moves: "7g7f" | "2g2f"; empty: never; };`;
  const parsedUnion = parseEmittedTypeLiteral(unionDts) as Record<string, unknown>;
  assert.deepEqual(parsedUnion.moves, { __union__: ["7g7f", "2g2f"] });
  assert.deepEqual(parsedUnion.empty, { __never__: true });
});

// ---------------------------------------------------------------------------
// 9: extendedDiagnostics parser
// ---------------------------------------------------------------------------

test("9. parseExtendedDiagnostics parses TS 7.0.2 extendedDiagnostics output", () => {
  const sample = `
Files:                         134
Lines of Library:            40123
Lines of Definitions:            0
Lines of TypeScript:          5432
Identifiers:                 32100
Symbols:                     19876
Types:                      646519
Instantiations:           28051875
Memory used:               688128K
Memory allocs:             1234567
Assignability cache size:    12345
I/O Read time:               0.02s
Parse time:                  0.11s
Bind time:                   0.05s
Check time:                  2.45s
Emit time:                   0.00s
Total time:                  2.63s
`;
  const d = parseExtendedDiagnostics(sample);
  assert.equal(d.files, 134);
  assert.equal(d.types, 646519);
  assert.equal(d.instantiations, 28051875);
  assert.equal(d.memoryUsedKB, 688128);
  assert.equal(d.checkTimeSec, 2.45);
  assert.equal(d.totalTimeSec, 2.63);
});

// ---------------------------------------------------------------------------
// 10: Error & 11-category classification
// ---------------------------------------------------------------------------

test("10. classifyBenchmarkOutcome classifies all 11 categories including TS2589/TS2590/TS2799 & unverified", () => {
  assert.equal(isCompilerLimitError(["TS2589"]), true);
  assert.equal(isCompilerLimitError(["TS2590"]), true);
  assert.equal(isCompilerLimitError(["TS2799"]), true);
  assert.equal(isCompilerLimitError(["TS2322"]), false);
  assert.deepEqual(extractErrorCodes("foo.ts(1,1): error TS2589: Type instantiation is excessively deep"), ["TS2589"]);
  assert.equal(detectOutOfMemory("FATAL ERROR: JavaScript heap out of memory", null), true);

  const verifiedMate1 = {
    status: "solved" as const,
    mateIn: 1,
    firstMoves: ["G*5b"],
    solution: ["G*5b"],
    verification: {
      engine: "cshogi.DfPn",
      version: "1.3.3",
      method: "iterative-deepening-dfpn",
      shortestVerified: true,
      firstMovesVerified: true,
    },
  };

  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: true,
      outOfMemory: false,
      exitCode: null,
      errorCodes: [],
      actual: null,
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "timeout",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: true,
      exitCode: 134,
      errorCodes: [],
      actual: null,
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "out-of-memory",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 2,
      errorCodes: ["TS2589"],
      actual: null,
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "compiler-limit",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 2,
      errorCodes: ["TS2304"],
      actual: null,
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "compiler-error",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "depth-limit" },
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "depth-limit",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "node-limit" },
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "node-limit",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "invalid-position", reason: "missing-king" },
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "invalid-position",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "internal-error", reason: "move-generation-failed" },
      expected: verifiedMate1,
      externalValidation: null,
    }).category,
    "internal-error",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "solved", mateIn: 1, solution: ["G*5b"], firstMoves: ["G*5b"] },
      expected: verifiedMate1,
      externalValidation: { valid: true, checked: true },
    }).category,
    "correct",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "solved", mateIn: 3, solution: ["G*5b", "5a4a", "G*4b"], firstMoves: ["G*5b"] },
      expected: verifiedMate1,
      externalValidation: { valid: true, checked: true },
    }).category,
    "incorrect",
  );
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "solved", mateIn: 1, solution: ["G*5b"], firstMoves: ["G*5b"] },
      expected: null,
      externalValidation: { valid: true, checked: true },
    }).category,
    "unverified",
  );
  // Missing actual.firstMoves when expected.firstMovesVerified=true must be incorrect
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: { status: "solved", mateIn: 1, solution: ["G*5b"] },
      expected: verifiedMate1,
      externalValidation: { valid: true, checked: true },
    }).category,
    "incorrect",
  );
  // --skip-extract with exitCode=0 must classify as unverified (not compiler-error)
  assert.equal(
    classifyBenchmarkOutcome({
      timedOut: false,
      outOfMemory: false,
      exitCode: 0,
      errorCodes: [],
      actual: null,
      expected: verifiedMate1,
      externalValidation: null,
      skipExtract: true,
    }).category,
    "unverified",
  );
});

// ---------------------------------------------------------------------------
// 11: Timeout process termination
// ---------------------------------------------------------------------------

test("11. execTsc terminates cleanly on short timeout", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-to-"));
  try {
    const heavyFile = path.join(tmp, "heavy.ts");
    const srcPath = path.join(BENCH_DIR, "..", "src").replace(/\\/g, "/");
    // 5-move problem with huge budget + 1ms timeout guarantees immediate timeout kill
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
    assert.ok(res.processTimeMs < 5000);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 12 & 13: Result serialization & resume fingerprint safety
// ---------------------------------------------------------------------------

test("12-13. recordsToCsv & computeRunFingerprint enforce strict cache invalidation", () => {
  const baseFp = {
    gitCommit: "abc1234",
    tsVersion: "7.0.2",
    datasetSha256: "deadbeef",
    rules: "all-defenses" as const,
    maxDepth: 7,
    maxNodes: 500,
    fillDefenderHand: "auto" as const,
    variations: false,
    timeoutMs: 30000,
  };
  const fp1 = computeRunFingerprint(baseFp);
  assert.equal(fp1, computeRunFingerprint({ ...baseFp }));
  assert.notEqual(fp1, computeRunFingerprint({ ...baseFp, gitCommit: "def5678" }));
  assert.notEqual(fp1, computeRunFingerprint({ ...baseFp, tsVersion: "7.1.0" }));
  assert.notEqual(fp1, computeRunFingerprint({ ...baseFp, datasetSha256: "cafebabe" }));
  assert.notEqual(fp1, computeRunFingerprint({ ...baseFp, maxDepth: 9 }));
  assert.notEqual(fp1, computeRunFingerprint({ ...baseFp, rules: "tsume" }));

  const rec: BenchmarkRecord = {
    id: "p1",
    sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
    tags: ["single-king"],
    dataset: "smoke",
    config: {
      rules: "all-defenses",
      maxDepth: 7,
      maxNodes: 500,
      fillDefenderHand: true,
      variations: false,
    },
    expected: {
      status: "solved",
      mateIn: 1,
      firstMoves: ["G*5b"],
      solution: ["G*5b"],
      verification: {
        engine: "cshogi",
        version: "1.3.3",
        method: "dfpn",
        shortestVerified: true,
        firstMovesVerified: true,
      },
    },
    actual: { status: "solved", mateIn: 1, solution: ["G*5b"], firstMoves: ["G*5b"] },
    category: "correct",
    correctnessReason: "OK",
    diagnostics: {
      files: 100,
      lines: 5000,
      identifiers: 1000,
      symbols: 500,
      types: 12000,
      instantiations: 45000,
      memoryUsedKB: 120000,
      memoryAllocs: 10000,
      configTimeSec: 0.01,
      parseTimeSec: 0.05,
      bindTimeSec: 0.02,
      checkTimeSec: 0.4,
      emitTimeSec: 0,
      totalTimeSec: 0.48,
    },
    processTimeMs: 520,
    extractTimeMs: 600,
    peakRssKB: 120000,
    exitCode: 0,
    errorCodes: [],
    timedOut: false,
    outOfMemory: false,
    externalValidation: { valid: true, checked: true },
    fingerprint: fp1,
    measuredAt: "2026-01-01T00:00:00Z",
  };
  const csv = recordsToCsv([rec]);
  assert.ok(csv.includes("id,category,expectedStatus"));
  assert.ok(csv.includes("p1,correct,solved,1,solved,1,520,0.4,0.48,45000,12000,120000"));
});

// ---------------------------------------------------------------------------
// 14: Report & Compare
// ---------------------------------------------------------------------------

test("14. buildReport & compareBenchmarkRuns produce accurate summaries and diffs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tsume-bench-cmp-"));
  try {
    const mkRec = (
      id: string,
      category: BenchmarkRecord["category"],
      checkTimeSec: number | null,
      instantiations: number | null,
      mateIn = 3,
    ): BenchmarkRecord => ({
      id,
      sfen: "4k4/9/4G4/9/9/9/9/9/9 b G 1",
      tags: ["single-king"],
      dataset: "evaluation",
      config: {
        rules: "all-defenses",
        maxDepth: 7,
        maxNodes: 500,
        fillDefenderHand: true,
        variations: false,
      },
      expected: {
        status: "solved",
        mateIn,
        firstMoves: ["G*5b"],
        solution: ["G*5b"],
        verification: {
          engine: "cshogi",
          version: "1.3.3",
          method: "dfpn",
          shortestVerified: true,
          firstMovesVerified: true,
        },
      },
      actual: category === "correct" ? { status: "solved", mateIn } : { status: "depth-limit" },
      category,
      correctnessReason: category,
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
      processTimeMs: checkTimeSec !== null ? Math.round(checkTimeSec * 1000 + 100) : 30000,
      extractTimeMs: 500,
      peakRssKB: 100000,
      exitCode: 0,
      errorCodes: [],
      timedOut: category === "timeout",
      outOfMemory: false,
      externalValidation: null,
      fingerprint: "fp",
      measuredAt: "2026-01-01T00:00:00Z",
    });

    const beforeDir = path.join(tmp, "before");
    const afterDir = path.join(tmp, "after");
    fs.mkdirSync(beforeDir);
    fs.mkdirSync(afterDir);

    const beforeRecords = [
      mkRec("p1", "correct", 2.0, 100000, 3),
      mkRec("p2", "node-limit", 4.0, 200000, 5),
    ];
    const afterRecords = [
      mkRec("p1", "correct", 1.0, 50000, 3),
      mkRec("p2", "correct", 1.5, 80000, 5),
    ];

    fs.writeFileSync(
      path.join(beforeDir, "results.json"),
      JSON.stringify({ meta: null, records: beforeRecords }),
    );
    fs.writeFileSync(
      path.join(afterDir, "results.json"),
      JSON.stringify({ meta: null, records: afterRecords }),
    );

    const rep = buildReport({ meta: null, records: beforeRecords });
    assert.equal(rep.overall.counts.correct, 1);
    assert.equal(rep.overall.counts["node-limit"], 1);
    const md = renderReportMarkdown(rep);
    assert.ok(md.includes("## 全体サマリー（2 問）"));

    const cmp = compareBenchmarkRuns(beforeDir, afterDir);
    assert.equal(cmp.commonCount, 2);
    assert.equal(cmp.beforeCorrect, 1);
    assert.equal(cmp.afterCorrect, 2);
    assert.deepEqual(cmp.newlySolved, ["p2"]);
    assert.equal(cmp.regressed.length, 0);
    assert.equal(cmp.metrics.checkTimeSec.deltaPct, -50);
    assert.equal(cmp.metrics.instantiations.deltaPct, -50);

    const cmpMd = renderComparisonMarkdown(cmp);
    assert.ok(cmpMd.includes("新規解決"));
    assert.ok(cmpMd.includes("-50%"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
