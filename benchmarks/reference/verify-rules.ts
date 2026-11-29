#!/usr/bin/env node
/**
 * 将棋ルールエンジンの外部エンジン比較検証（Phase 6-A Section 4.1 / 4.2）
 *
 * 同一の局面集合について、TypeScript の型レベル実装（GenerateLegalMoves / GenerateAttackMoves /
 * GenerateDefenseMoves / IsInCheck / IsCheckmate / ApplyMoves）と cshogi 1.3.3
 * （および python-shogi 1.1.1 クロスチェック）の結果を USI 集合・盤面・持ち駒・手番単位で完全比較する。
 */

import fs from "node:fs";
import path from "node:path";
import {
  analyzePositionsExternal,
  generateRulePositionsExternal,
  getEngineInfo,
} from "./adapter.ts";
import {
  extractEvaluatedType,
  REPO_ROOT,
} from "../scripts/tsc-runner.ts";
import type { RuleVerificationItem } from "../scripts/types.ts";

function parseArgs(argv: string[]) {
  let seed = 42;
  let datasetPath = path.join(REPO_ROOT, "benchmarks", "datasets", "rules.json");
  let outPath = path.join(REPO_ROOT, "benchmarks", "results", "verify-rules.json");
  let limit: number | null = null;
  let batchSize = 8;
  let timeoutMs = 60_000;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--seed") seed = Number(argv[++i]);
    else if (a === "--dataset") datasetPath = path.resolve(argv[++i]);
    else if (a === "--out") outPath = path.resolve(argv[++i]);
    else if (a === "--limit") limit = Number(argv[++i]);
    else if (a === "--batch-size") batchSize = Number(argv[++i]);
    else if (a === "--timeout") timeoutMs = Number(argv[++i]);
  }
  return { seed, datasetPath, outPath, limit, batchSize, timeoutMs };
}

function normalizeUnionToSortedStrings(val: unknown): string[] {
  if (val === null || val === undefined) return [];
  if (typeof val === "string") return [val];
  if (typeof val === "object" && "__never__" in (val as Record<string, unknown>)) {
    return [];
  }
  if (typeof val === "object" && "__union__" in (val as Record<string, unknown>)) {
    const arr = (val as { __union__: unknown[] }).__union__;
    return arr
      .filter((x): x is string => typeof x === "string")
      .sort();
  }
  return [];
}

function normalizeTupleToSortedStrings(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((x): x is string => typeof x === "string").sort();
}

function buildRuleBatchTs(items: RuleVerificationItem[]): string {
  const srcPath = path.join(REPO_ROOT, "src").replace(/\\/g, "/");
  const lines: string[] = [
    `import type {`,
    `  ApplyMoves,`,
    `  GenerateAttackMovesTuple,`,
    `  GenerateDefenseMovesTuple,`,
    `  GenerateLegalMoves,`,
    `  IsCheckmate,`,
    `  IsInCheck,`,
    `  Move,`,
    `  MovesToUSI,`,
    `  MoveToUSI,`,
    `  ParseSFEN,`,
    `  Position,`,
    `} from ${JSON.stringify(srcPath)};`,
    "",
    `type UnionMoveToUSI<M> = M extends Move ? MoveToUSI<M> : never;`,
    `type Expand<T> = T extends readonly unknown[]`,
    `  ? { -readonly [K in keyof T]: Expand<T[K]> }`,
    `  : T extends object`,
    `    ? { -readonly [K in keyof T]: Expand<T[K]> }`,
    `    : T;`,
    `type EvalPos<SFEN extends string, SampleMoves extends readonly string[]> =`,
    `  ParseSFEN<SFEN> extends infer P extends Position`,
    `    ? {`,
    `        isCheck: IsInCheck<P, P["turn"]>;`,
    `        isCheckmate: IsCheckmate<P>;`,
    `        legalMoves: UnionMoveToUSI<GenerateLegalMoves<P>>;`,
    `        checkingMoves: MovesToUSI<GenerateAttackMovesTuple<P>>;`,
    `        defenseMoves: MovesToUSI<GenerateDefenseMovesTuple<P>>;`,
    `        applied: {`,
    `          [I in keyof SampleMoves]: SampleMoves[I] extends string`,
    `            ? ApplyMoves<P, [SampleMoves[I]]> extends infer Next extends Position`,
    `              ? [Next] extends [never]`,
    `                ? { move: SampleMoves[I]; legal: false }`,
    `                : {`,
    `                    move: SampleMoves[I];`,
    `                    legal: true;`,
    `                    board: Next["board"];`,
    `                    hands: Next["hands"];`,
    `                    turn: Next["turn"];`,
    `                  }`,
    `              : { move: SampleMoves[I]; legal: false }`,
    `            : never;`,
    `        };`,
    `      }`,
    `    : never;`,
    "",
    `type BatchResult = {`,
  ];

  for (const item of items) {
    const movesLit = JSON.stringify(item.sampleMoves);
    lines.push(
      `  ${JSON.stringify(item.id)}: EvalPos<${JSON.stringify(item.sfen)}, ${movesLit}>;`,
    );
  }
  lines.push(
    `};`,
    "",
    `declare function __eval<T>(): T;`,
    `export const __RESULT__ = __eval<Expand<BatchResult>>();`,
    "",
  );
  return lines.join("\n");
}

function diffSets(expected: string[], actual: string[]): {
  missingInTs: string[];
  extraInTs: string[];
} {
  const expSet = new Set(expected);
  const actSet = new Set(actual);
  return {
    missingInTs: expected.filter((m) => !actSet.has(m)),
    extraInTs: actual.filter((m) => !expSet.has(m)),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const engineInfo = getEngineInfo();

  let items: RuleVerificationItem[];
  if (fs.existsSync(opts.datasetPath)) {
    items = JSON.parse(fs.readFileSync(opts.datasetPath, "utf8")) as RuleVerificationItem[];
  } else {
    items = generateRulePositionsExternal(opts.seed);
  }
  if (opts.limit !== null) {
    items = items.slice(0, opts.limit);
  }

  console.log(
    `[verify:rules] Comparing ${items.length} positions against cshogi ${engineInfo.cshogi} (python-shogi ${engineInfo.pythonShogi ?? "N/A"})...`,
  );

  // 1) Analyze all positions with external engine (cshogi + python-shogi cross-check)
  const extAnalyses = analyzePositionsExternal(
    items.map((it) => ({ sfen: it.sfen, moves: it.sampleMoves })),
    true,
  );

  // 2) Evaluate TypeScript type-level rule engine in small isolated batches
  const genDir = path.join(REPO_ROOT, "benchmarks", "generated", "verify-rules");
  fs.mkdirSync(genDir, { recursive: true });

  const tsResults: Record<string, Record<string, unknown>> = {};
  const batchErrors: Array<{ batch: number; ids: string[]; error: string }> = [];

  for (let start = 0; start < items.length; start += opts.batchSize) {
    const batch = items.slice(start, start + opts.batchSize);
    const batchIdx = Math.floor(start / opts.batchSize);
    const tsFile = path.join(genDir, `batch_${batchIdx}.ts`);
    const outDir = path.join(genDir, `out_${batchIdx}`);
    fs.writeFileSync(tsFile, buildRuleBatchTs(batch), "utf8");

    const extracted = await extractEvaluatedType(tsFile, outDir, opts.timeoutMs);
    if (!extracted.ok || typeof extracted.value !== "object" || extracted.value === null) {
      batchErrors.push({
        batch: batchIdx,
        ids: batch.map((b) => b.id),
        error:
          extracted.parseError ||
          `tsc failed (exit=${extracted.exec.exitCode}, codes=${extracted.exec.errorCodes.join(",")})`,
      });
      console.error(`[verify:rules] Batch ${batchIdx} failed:`, batchErrors.at(-1)?.error);
      continue;
    }

    Object.assign(tsResults, extracted.value as Record<string, Record<string, unknown>>);
  }

  // 3) Compare every field
  const comparisons: Array<Record<string, unknown>> = [];
  let passedCount = 0;
  let mismatchCount = 0;
  let pyShogiDisagreements = 0;
  let totalLegalMovesCompared = 0;
  let totalCheckingMovesCompared = 0;
  let totalDefenseMovesCompared = 0;
  let totalAppliedMovesCompared = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const ext = extAnalyses[i];
    const ts = tsResults[item.id];
    const mismatches: string[] = [];

    if (ext.pythonShogiDiff) {
      pyShogiDisagreements++;
    }

    if (!ts) {
      mismatches.push("TypeScript batch evaluation failed");
    } else {
      if (ts.isCheck !== ext.isCheck) {
        mismatches.push(`isCheck: ext=${ext.isCheck}, ts=${String(ts.isCheck)}`);
      }
      if (ts.isCheckmate !== ext.isCheckmate) {
        mismatches.push(`isCheckmate: ext=${ext.isCheckmate}, ts=${String(ts.isCheckmate)}`);
      }

      const tsLegal = normalizeUnionToSortedStrings(ts.legalMoves);
      totalLegalMovesCompared += ext.legalMoves.length;
      const legalDiff = diffSets(ext.legalMoves, tsLegal);
      if (legalDiff.missingInTs.length > 0 || legalDiff.extraInTs.length > 0) {
        mismatches.push(
          `legalMoves mismatch: missingInTs=${JSON.stringify(legalDiff.missingInTs)}, extraInTs=${JSON.stringify(legalDiff.extraInTs)}`,
        );
      }

      const tsChecks = normalizeTupleToSortedStrings(ts.checkingMoves);
      totalCheckingMovesCompared += ext.checkingMoves.length;
      const chkDiff = diffSets(ext.checkingMoves, tsChecks);
      if (chkDiff.missingInTs.length > 0 || chkDiff.extraInTs.length > 0) {
        mismatches.push(
          `checkingMoves mismatch: missingInTs=${JSON.stringify(chkDiff.missingInTs)}, extraInTs=${JSON.stringify(chkDiff.extraInTs)}`,
        );
      }

      const tsDef = normalizeTupleToSortedStrings(ts.defenseMoves);
      totalDefenseMovesCompared += ext.defenseMoves.length;
      const defDiff = diffSets(ext.defenseMoves, tsDef);
      if (defDiff.missingInTs.length > 0 || defDiff.extraInTs.length > 0) {
        mismatches.push(
          `defenseMoves mismatch: missingInTs=${JSON.stringify(defDiff.missingInTs)}, extraInTs=${JSON.stringify(defDiff.extraInTs)}`,
        );
      }

      // Compare applied sample moves (board, hands, turn)
      // Note: ext.applied in analyzePositionsExternal is sequential; re-verify single-move apply independently
      const singleMoveChecks = analyzePositionsExternal(
        item.sampleMoves.map((m) => ({ sfen: item.sfen, moves: [m] })),
        false,
      );
      const tsApplied = Array.isArray(ts.applied)
        ? (ts.applied as Array<Record<string, unknown>>)
        : [];
      for (let j = 0; j < item.sampleMoves.length; j++) {
        const extApp = singleMoveChecks[j]?.applied[0];
        const tsApp = tsApplied[j];
        if (!extApp || !tsApp) continue;
        totalAppliedMovesCompared++;
        if (Boolean(tsApp.legal) !== extApp.legal) {
          mismatches.push(
            `apply(${item.sampleMoves[j]}).legal: ext=${extApp.legal}, ts=${String(tsApp.legal)}`,
          );
        } else if (extApp.legal) {
          if (tsApp.turn !== extApp.turn) {
            mismatches.push(
              `apply(${item.sampleMoves[j]}).turn: ext=${extApp.turn}, ts=${String(tsApp.turn)}`,
            );
          }
          if (JSON.stringify(tsApp.hands) !== JSON.stringify(extApp.hands)) {
            mismatches.push(
              `apply(${item.sampleMoves[j]}).hands: ext=${JSON.stringify(extApp.hands)}, ts=${JSON.stringify(tsApp.hands)}`,
            );
          }
          const sortObj = (o: Record<string, unknown>) =>
            Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
          const tsBoard = sortObj((tsApp.board as Record<string, unknown>) ?? {});
          const extBoard = sortObj(extApp.board);
          if (JSON.stringify(tsBoard) !== JSON.stringify(extBoard)) {
            mismatches.push(
              `apply(${item.sampleMoves[j]}).board: ext=${JSON.stringify(extBoard)}, ts=${JSON.stringify(tsBoard)}`,
            );
          }
        }
      }
    }

    const ok = mismatches.length === 0;
    if (ok) passedCount++;
    else mismatchCount++;

    comparisons.push({
      id: item.id,
      sfen: item.sfen,
      tags: item.tags,
      ok,
      legalMoveCount: ext.legalMoves.length,
      checkingMoveCount: ext.checkingMoves.length,
      defenseMoveCount: ext.defenseMoves.length,
      mismatches,
      pythonShogiDiff: ext.pythonShogiDiff,
    });
  }

  const report = {
    verifiedAt: new Date().toISOString(),
    engine: engineInfo,
    seed: opts.seed,
    totalPositions: items.length,
    passedPositions: passedCount,
    mismatchedPositions: mismatchCount,
    batchErrors,
    pythonShogiDisagreements: pyShogiDisagreements,
    totals: {
      legalMovesCompared: totalLegalMovesCompared,
      checkingMovesCompared: totalCheckingMovesCompared,
      defenseMovesCompared: totalDefenseMovesCompared,
      appliedMovesCompared: totalAppliedMovesCompared,
    },
    comparisons,
  };

  try {
    fs.rmSync(genDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }

  fs.mkdirSync(path.dirname(opts.outPath), { recursive: true });
  fs.writeFileSync(opts.outPath, JSON.stringify(report, null, 2), "utf8");

  console.log(
    `[verify:rules] Done: ${passedCount}/${items.length} positions matched 100% ` +
      `(legal=${totalLegalMovesCompared}, checks=${totalCheckingMovesCompared}, ` +
      `defenses=${totalDefenseMovesCompared}, applied=${totalAppliedMovesCompared}, ` +
      `pyShogiDiffs=${pyShogiDisagreements}). Saved -> ${opts.outPath}`,
  );

  if (mismatchCount > 0 || batchErrors.length > 0) {
    for (const c of comparisons.filter((x) => !x.ok)) {
      console.error(`  MISMATCH ${String(c.id)}: ${JSON.stringify(c.mismatches)}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
