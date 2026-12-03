/**
 * ベンチマーク・外部ソルバー検証の共通正誤判定およびスキーマ検証モジュール（Section 1, 2, 4, 5）
 *
 * `run.ts` と `verify-solver.ts` の双方が必ずこのモジュールを経由して:
 *  1. `rules` と `fillDefenderHand` の双方に一致する正解データ解決（不一致フォールバック禁止）
 *  2. `Solve` 抽出結果のステータス別厳密スキーマ検証（不正要素の黙殺禁止）
 *  3. 性能測定 / 解答抽出の段階別エラー分類（`failureStage` 付き）
 *  4. 外部検証 7 状態と期待値検証フラグ（`shortestVerified`, `firstMovesVerified`, `noMateProven`）に基づく厳密な正誤判定
 * を行う。
 */

import { isCompilerLimitError } from "./diagnostics.ts";
import type {
  BenchmarkCategory,
  DatasetProblem,
  ExtractedDefenseVariation,
  ExtractedSolutionEntry,
  ExtractedSolveAnswer,
  ExternalVerificationResult,
  HandCounts,
  RuleExpectedOutcome,
  RulesMode,
  SearchConfig,
  StageExecutionResult,
} from "./types.ts";

const HAND_KEYS = ["P", "L", "N", "S", "G", "B", "R"] as const;
const USI_MOVE_RE = /^(?:[1-9][a-i][1-9][a-i]\+?|[PLNSGBR]\*[1-9][a-i])$/;
const INTERNAL_ERROR_REASONS = new Set([
  "move-application-failed",
  "move-generation-failed",
  "unexpected-search-state",
]);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    !("__never__" in v) &&
    !("__union__" in v)
  );
}

function isSentinelType(v: unknown): boolean {
  return (
    typeof v === "object" &&
    v !== null &&
    ("__never__" in v || "__union__" in v)
  );
}

export function isValidUsiMoveString(v: unknown): v is string {
  if (typeof v !== "string") return false;
  if (!USI_MOVE_RE.test(v)) return false;
  // Board move must not have identical from/to square
  if (!v.includes("*")) {
    const from = v.slice(0, 2);
    const to = v.slice(2, 4);
    if (from === to) return false;
  }
  return true;
}

function validateHandObject(raw: unknown, pathLabel: string, errors: string[]): HandCounts | null {
  if (!isPlainObject(raw)) {
    errors.push(`${pathLabel}: must be a plain object with P/L/N/S/G/B/R counts`);
    return null;
  }
  const out: Partial<HandCounts> = {};
  for (const k of HAND_KEYS) {
    const val = raw[k];
    if (typeof val !== "number" || !Number.isInteger(val) || val < 0) {
      errors.push(`${pathLabel}.${k}: expected non-negative integer, got ${JSON.stringify(val)}`);
    } else {
      out[k] = val;
    }
  }
  for (const k of Object.keys(raw)) {
    if (!(HAND_KEYS as readonly string[]).includes(k)) {
      errors.push(`${pathLabel}: unexpected hand key '${k}'`);
    }
  }
  return errors.length === 0 ? (out as HandCounts) : (Object.keys(out).length === 7 ? (out as HandCounts) : null);
}

function validateUsiMoveArray(raw: unknown, pathLabel: string, errors: string[]): string[] | null {
  if (!Array.isArray(raw)) {
    errors.push(`${pathLabel}: expected array of USI moves`);
    return null;
  }
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isValidUsiMoveString(item)) {
      errors.push(`${pathLabel}[${i}]: invalid USI move ${JSON.stringify(item)}`);
    } else {
      out.push(item);
    }
  }
  return out.length === raw.length ? out : null;
}

export type SchemaValidationResult = {
  ok: boolean;
  answer: ExtractedSolveAnswer | null;
  errors: string[];
};

/**
 * `.d.ts` からパースされた生の型リテラルを `Solve` 公開 API スキーマに従って厳密検証する（Section 2.1）。
 * 不正要素の黙殺・削除は一切行わない。
 */
export function validateSolveAnswerSchema(
  raw: unknown,
  options: { requireVariations?: boolean; requireCompleteSolvedFields?: boolean } = {},
): SchemaValidationResult {
  const errors: string[] = [];
  const requireVariations = options.requireVariations ?? false;
  const requireCompleteSolvedFields = options.requireCompleteSolvedFields ?? true;

  if (isSentinelType(raw)) {
    errors.push(`Solve output evaluated to non-concrete type (${JSON.stringify(raw)})`);
    return { ok: false, answer: null, errors };
  }
  if (!isPlainObject(raw)) {
    errors.push(`Solve output must be an object, got ${typeof raw}`);
    return { ok: false, answer: null, errors };
  }

  const status = raw.status;
  if (typeof status !== "string") {
    errors.push(`status must be a string literal, got ${JSON.stringify(status)}`);
    return { ok: false, answer: null, errors };
  }

  switch (status) {
    case "no-mate":
    case "depth-limit":
    case "node-limit": {
      return { ok: true, answer: { status }, errors: [] };
    }
    case "invalid-position": {
      if (typeof raw.reason !== "string" || raw.reason.length === 0) {
        errors.push(`invalid-position requires non-empty string reason`);
        return { ok: false, answer: null, errors };
      }
      return { ok: true, answer: { status, reason: raw.reason }, errors: [] };
    }
    case "internal-error": {
      if (typeof raw.reason !== "string" || raw.reason.length === 0) {
        errors.push(`internal-error requires non-empty string reason`);
        return { ok: false, answer: null, errors };
      }
      if (!INTERNAL_ERROR_REASONS.has(raw.reason)) {
        errors.push(`unknown internal-error reason: ${raw.reason}`);
        return { ok: false, answer: null, errors };
      }
      return { ok: true, answer: { status, reason: raw.reason }, errors: [] };
    }
    case "solved": {
      const mateIn = raw.mateIn;
      if (
        typeof mateIn !== "number" ||
        !Number.isInteger(mateIn) ||
        mateIn <= 0 ||
        mateIn % 2 !== 1
      ) {
        errors.push(`solved.mateIn must be positive odd integer, got ${JSON.stringify(mateIn)}`);
      }

      const solution = validateUsiMoveArray(raw.solution, "solved.solution", errors);
      if (solution && typeof mateIn === "number" && solution.length !== mateIn) {
        errors.push(`solved.solution.length (${solution.length}) !== mateIn (${mateIn})`);
      }

      const firstMoves = validateUsiMoveArray(raw.firstMoves, "solved.firstMoves", errors);
      if (firstMoves) {
        if (firstMoves.length === 0) {
          errors.push(`solved.firstMoves must not be empty`);
        }
        const uniqueFM = new Set(firstMoves);
        if (uniqueFM.size !== firstMoves.length) {
          errors.push(`solved.firstMoves contains duplicate moves`);
        }
        if (solution && solution.length > 0 && !uniqueFM.has(solution[0])) {
          errors.push(
            `solved.solution[0] (${solution[0]}) is not included in solved.firstMoves (${JSON.stringify(firstMoves)})`,
          );
        }
      }

      let remainingAttackerHand: HandCounts | undefined;
      if (requireCompleteSolvedFields || "remainingAttackerHand" in raw) {
        const hand = validateHandObject(
          raw.remainingAttackerHand,
          "solved.remainingAttackerHand",
          errors,
        );
        if (hand) remainingAttackerHand = hand;
      }

      let hasExtraPieces: boolean | undefined;
      if (requireCompleteSolvedFields || "hasExtraPieces" in raw) {
        if (typeof raw.hasExtraPieces !== "boolean") {
          errors.push(`solved.hasExtraPieces must be boolean, got ${JSON.stringify(raw.hasExtraPieces)}`);
        } else {
          hasExtraPieces = raw.hasExtraPieces;
          if (remainingAttackerHand) {
            const totalRem = HAND_KEYS.reduce((s, k) => s + remainingAttackerHand![k], 0);
            if (hasExtraPieces !== (totalRem > 0)) {
              errors.push(
                `solved.hasExtraPieces (${hasExtraPieces}) inconsistent with remainingAttackerHand total (${totalRem})`,
              );
            }
          }
        }
      }

      let hasMultipleShortestFirstMoves: boolean | undefined;
      if (requireCompleteSolvedFields || "hasMultipleShortestFirstMoves" in raw) {
        if (typeof raw.hasMultipleShortestFirstMoves !== "boolean") {
          errors.push(
            `solved.hasMultipleShortestFirstMoves must be boolean, got ${JSON.stringify(raw.hasMultipleShortestFirstMoves)}`,
          );
        } else {
          hasMultipleShortestFirstMoves = raw.hasMultipleShortestFirstMoves;
          if (firstMoves && hasMultipleShortestFirstMoves !== (firstMoves.length > 1)) {
            errors.push(
              `solved.hasMultipleShortestFirstMoves (${hasMultipleShortestFirstMoves}) inconsistent with firstMoves.length (${firstMoves.length})`,
            );
          }
        }
      }

      let hasMultipleSolutions: boolean | undefined;
      if (requireCompleteSolvedFields || "hasMultipleSolutions" in raw) {
        if (typeof raw.hasMultipleSolutions !== "boolean") {
          errors.push(
            `solved.hasMultipleSolutions must be boolean, got ${JSON.stringify(raw.hasMultipleSolutions)}`,
          );
        } else {
          hasMultipleSolutions = raw.hasMultipleSolutions;
          if (
            hasMultipleShortestFirstMoves !== undefined &&
            hasMultipleSolutions !== hasMultipleShortestFirstMoves
          ) {
            errors.push(
              `solved.hasMultipleSolutions (${hasMultipleSolutions}) !== hasMultipleShortestFirstMoves (${hasMultipleShortestFirstMoves})`,
            );
          }
        }
      }

      let solutions: ExtractedSolutionEntry[] | undefined;
      let variations: ExtractedDefenseVariation[] | undefined;

      if (requireVariations || "solutions" in raw) {
        if (!Array.isArray(raw.solutions) || raw.solutions.length === 0) {
          errors.push(`solved.solutions must be a non-empty array when variations=true`);
        } else {
          const parsedSols: ExtractedSolutionEntry[] = [];
          const seenEntryFMs = new Set<string>();
          for (let i = 0; i < raw.solutions.length; i++) {
            const e = raw.solutions[i];
            if (!isPlainObject(e)) {
              errors.push(`solved.solutions[${i}] must be an object`);
              continue;
            }
            if (!isValidUsiMoveString(e.firstMove)) {
              errors.push(`solved.solutions[${i}].firstMove invalid: ${JSON.stringify(e.firstMove)}`);
            }
            if (typeof e.mateIn !== "number" || e.mateIn !== mateIn) {
              errors.push(
                `solved.solutions[${i}].mateIn (${JSON.stringify(e.mateIn)}) !== mateIn (${JSON.stringify(mateIn)})`,
              );
            }
            const eLine = validateUsiMoveArray(e.line, `solved.solutions[${i}].line`, errors);
            if (eLine && typeof e.mateIn === "number" && eLine.length !== e.mateIn) {
              errors.push(`solved.solutions[${i}].line length (${eLine.length}) !== mateIn (${e.mateIn})`);
            }
            if (eLine && typeof e.firstMove === "string" && eLine[0] !== e.firstMove) {
              errors.push(`solved.solutions[${i}].line[0] (${eLine[0]}) !== firstMove (${e.firstMove})`);
            }
            const eHand = validateHandObject(
              e.remainingAttackerHand,
              `solved.solutions[${i}].remainingAttackerHand`,
              errors,
            );
            if (typeof e.hasExtraPieces !== "boolean") {
              errors.push(`solved.solutions[${i}].hasExtraPieces must be boolean`);
            }
            if (typeof e.firstMove === "string") {
              seenEntryFMs.add(e.firstMove);
            }
            if (
              typeof e.firstMove === "string" &&
              typeof e.mateIn === "number" &&
              eLine &&
              eHand &&
              typeof e.hasExtraPieces === "boolean"
            ) {
              parsedSols.push({
                firstMove: e.firstMove,
                mateIn: e.mateIn,
                line: eLine,
                remainingAttackerHand: eHand,
                hasExtraPieces: e.hasExtraPieces,
              });
            }
          }
          if (firstMoves) {
            const expSet = [...firstMoves].sort();
            const actSet = [...seenEntryFMs].sort();
            if (JSON.stringify(expSet) !== JSON.stringify(actSet)) {
              errors.push(
                `solved.solutions firstMoves (${JSON.stringify(actSet)}) !== solved.firstMoves (${JSON.stringify(expSet)})`,
              );
            }
          }
          solutions = parsedSols;
        }
      }

      if (requireVariations || "variations" in raw) {
        if (!Array.isArray(raw.variations)) {
          errors.push(`solved.variations must be an array when variations=true`);
        } else {
          const parsedVars: ExtractedDefenseVariation[] = [];
          const seenReplies = new Set<string>();
          for (let i = 0; i < raw.variations.length; i++) {
            const v = raw.variations[i];
            if (!isPlainObject(v)) {
              errors.push(`solved.variations[${i}] must be an object`);
              continue;
            }
            if (!isValidUsiMoveString(v.reply)) {
              errors.push(`solved.variations[${i}].reply invalid: ${JSON.stringify(v.reply)}`);
            } else if (seenReplies.has(v.reply)) {
              errors.push(`solved.variations[${i}].reply duplicate: ${v.reply}`);
            } else {
              seenReplies.add(v.reply);
            }
            if (
              typeof v.mateIn !== "number" ||
              !Number.isInteger(v.mateIn) ||
              v.mateIn <= 0 ||
              v.mateIn % 2 !== 1
            ) {
              errors.push(`solved.variations[${i}].mateIn invalid: ${JSON.stringify(v.mateIn)}`);
            } else if (typeof mateIn === "number" && v.mateIn > mateIn) {
              errors.push(`solved.variations[${i}].mateIn (${v.mateIn}) > top mateIn (${mateIn})`);
            }
            const vLine = validateUsiMoveArray(v.line, `solved.variations[${i}].line`, errors);
            if (vLine && typeof v.mateIn === "number" && vLine.length !== v.mateIn) {
              errors.push(`solved.variations[${i}].line length (${vLine.length}) !== mateIn (${v.mateIn})`);
            }
            if (vLine && solution && solution.length > 0 && vLine[0] !== solution[0]) {
              errors.push(`solved.variations[${i}].line[0] (${vLine[0]}) !== solution[0] (${solution[0]})`);
            }
            if (vLine && typeof v.reply === "string" && vLine[1] !== v.reply) {
              errors.push(`solved.variations[${i}].line[1] (${vLine[1]}) !== reply (${v.reply})`);
            }
            const vHand = validateHandObject(
              v.remainingAttackerHand,
              `solved.variations[${i}].remainingAttackerHand`,
              errors,
            );
            if (
              typeof v.reply === "string" &&
              typeof v.mateIn === "number" &&
              vLine &&
              vHand
            ) {
              parsedVars.push({
                reply: v.reply,
                mateIn: v.mateIn,
                line: vLine,
                remainingAttackerHand: vHand,
              });
            }
          }
          if (typeof mateIn === "number" && mateIn === 1 && raw.variations.length > 0) {
            errors.push(`solved.variations should be empty for mateIn=1`);
          }
          variations = parsedVars;
        }
      }

      if (errors.length > 0) {
        return { ok: false, answer: null, errors };
      }

      return {
        ok: true,
        answer: {
          status: "solved",
          mateIn: mateIn as number,
          solution: solution!,
          firstMoves: firstMoves!,
          remainingAttackerHand,
          hasExtraPieces,
          hasMultipleShortestFirstMoves,
          hasMultipleSolutions,
          ...(solutions !== undefined ? { solutions } : {}),
          ...(variations !== undefined ? { variations } : {}),
        },
        errors: [],
      };
    }
    default: {
      errors.push(`Unknown Solve status: ${JSON.stringify(status)}`);
      return { ok: false, answer: null, errors };
    }
  }
}

/**
 * 問題・ルールモード・実効 fillDefenderHand に完全一致する正解データのみを返す（Section 1）。
 * 残り駒補完設定が異なる正解データへのフォールバックは禁止。
 */
export function resolveExpectedOutcome(
  problem: DatasetProblem,
  rules: RulesMode,
  effectiveFillDefenderHand: boolean,
): RuleExpectedOutcome | null {
  const fillKey = effectiveFillDefenderHand ? "fill" : "raw";
  const byFill = problem.expectedByFill?.[fillKey]?.[rules];
  if (byFill) {
    if (
      byFill.fillDefenderHand !== undefined &&
      byFill.fillDefenderHand !== effectiveFillDefenderHand
    ) {
      return null;
    }
    return byFill;
  }

  const legacy = problem.expected?.[rules];
  if (!legacy) return null;
  const legacyFill = legacy.fillDefenderHand ?? problem.fillDefenderHand ?? true;
  if (legacyFill !== effectiveFillDefenderHand) {
    return null;
  }
  return legacy;
}

export type EvaluationInput = {
  performance: StageExecutionResult;
  extraction: StageExecutionResult;
  actual: ExtractedSolveAnswer | null;
  expected: RuleExpectedOutcome | null;
  externalVerification: ExternalVerificationResult;
  config?: Pick<SearchConfig, "maxDepth" | "maxNodes" | "rules" | "fillDefenderHand" | "variations">;
};

export type EvaluationOutput = {
  category: BenchmarkCategory;
  failureStage: "performance" | "extraction" | null;
  reason: string;
  /** verify-solver.ts 用の統一比較結果（初期値は常に limit-or-unverified） */
  solverVerifyOutcome: "match" | "mismatch" | "limit-or-unverified";
};

function classifyFailedStage(
  stage: StageExecutionResult,
  stageName: "performance" | "extraction",
): EvaluationOutput {
  if (stage.timedOut || stage.status === "timeout") {
    return {
      category: "timeout",
      failureStage: stageName,
      reason: `${stageName} stage exceeded timeout (${stage.timeoutMs}ms)`,
      solverVerifyOutcome: "limit-or-unverified",
    };
  }
  if (stage.outOfMemory || stage.status === "out-of-memory") {
    return {
      category: "out-of-memory",
      failureStage: stageName,
      reason: `${stageName} stage ran out of memory`,
      solverVerifyOutcome: "limit-or-unverified",
    };
  }
  if (stage.status === "compiler-limit" || isCompilerLimitError(stage.errorCodes)) {
    return {
      category: "compiler-limit",
      failureStage: stageName,
      reason: `${stageName} stage reached TypeScript compiler limit (${stage.errorCodes.join(", ")})`,
      solverVerifyOutcome: "limit-or-unverified",
    };
  }
  if (stage.status === "missing-dts") {
    return {
      category: "compiler-error",
      failureStage: stageName,
      reason: `${stageName} stage did not emit declaration file (${stage.parseError ?? "missing .d.ts"})`,
      solverVerifyOutcome: "limit-or-unverified",
    };
  }
  if (stage.status === "parse-error") {
    return {
      category: "compiler-error",
      failureStage: stageName,
      reason: `${stageName} stage failed to parse emitted declaration: ${stage.parseError ?? "parse error"}`,
      solverVerifyOutcome: "limit-or-unverified",
    };
  }
  if (stage.status === "schema-error") {
    return {
      category: "incorrect",
      failureStage: stageName,
      reason: `Solve output schema violation: ${(stage.schemaErrors ?? []).join("; ")}`,
      solverVerifyOutcome: "mismatch",
    };
  }
  return {
    category: "compiler-error",
    failureStage: stageName,
    reason: `${stageName} stage compilation failed (${stage.errorCodes.join(", ") || `exit=${stage.exitCode}`})`,
    solverVerifyOutcome: "limit-or-unverified",
  };
}

/**
 * `run.ts` と `verify-solver.ts` で完全に共有する統一正誤判定関数（Section 2.5 & Section 5）。
 * 初期状態は常に `unverified` / `limit-or-unverified` であり、すべての必須条件を満たした場合のみ
 * `correct` / `match` を返す。
 */
export function evaluateBenchmarkResult(input: EvaluationInput): EvaluationOutput {
  const { performance, extraction, actual, expected, externalVerification, config } = input;

  // 1. Performance stage failure
  if (performance.status !== "success") {
    return classifyFailedStage(performance, "performance");
  }

  // 2. Intentional extraction skip (--skip-extract)
  if (extraction.status === "skipped") {
    return {
      category: "unverified",
      failureStage: null,
      reason: "Declaration extraction skipped (--skip-extract)",
      solverVerifyOutcome: "limit-or-unverified",
    };
  }

  // 3. Extraction stage failure (distinguishes TS2589 / timeout / OOM / missing-dts / parse-error / schema-error)
  if (extraction.status !== "success") {
    return classifyFailedStage(extraction, "extraction");
  }

  if (!actual) {
    return {
      category: "compiler-error",
      failureStage: "extraction",
      reason: "Extraction succeeded but produced no Solve answer",
      solverVerifyOutcome: "limit-or-unverified",
    };
  }

  // 4. Status-by-status strict evaluation (default is NEVER correct/match)
  switch (actual.status) {
    case "internal-error":
      return {
        category: "internal-error",
        failureStage: null,
        reason: `Solver internal error (${actual.reason ?? "unknown"})`,
        solverVerifyOutcome: "mismatch",
      };

    case "invalid-position": {
      // If ground truth proves the position is valid (solved / no-mate / valid depth-limit),
      // rejecting a valid position is a contradiction (mismatch in verify-solver)!
      if (expected && (expected.status === "solved" || expected.status === "no-mate")) {
        return {
          category: "invalid-position",
          failureStage: null,
          reason: `Solver rejected valid position (${actual.reason ?? "unknown"}) where expected=${expected.status}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      return {
        category: "invalid-position",
        failureStage: null,
        reason: `Solver rejected position (${actual.reason ?? "unknown"})`,
        solverVerifyOutcome: "limit-or-unverified",
      };
    }

    case "node-limit":
      return {
        category: "node-limit",
        failureStage: null,
        reason: "Solver reached maxNodes",
        solverVerifyOutcome: "limit-or-unverified",
      };

    case "depth-limit": {
      // Contradiction check: if external ground truth proved mate within configured maxDepth,
      // returning depth-limit is incorrect!
      if (
        config &&
        expected &&
        expected.status === "solved" &&
        expected.mateIn !== undefined &&
        expected.mateIn <= config.maxDepth
      ) {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `Solver returned depth-limit at maxDepth=${config.maxDepth}, but mate exists in ${expected.mateIn}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      return {
        category: "depth-limit",
        failureStage: null,
        reason: "Solver reached maxDepth",
        solverVerifyOutcome: "limit-or-unverified",
      };
    }

    case "solved": {
      // 4a. Mandatory structural integrity check (even if caller bypassed schema stage)
      if (
        typeof actual.mateIn !== "number" ||
        !Number.isInteger(actual.mateIn) ||
        actual.mateIn <= 0 ||
        actual.mateIn % 2 !== 1
      ) {
        return {
          category: "incorrect",
          failureStage: "extraction",
          reason: `Invalid solved.mateIn: ${String(actual.mateIn)}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (!Array.isArray(actual.solution) || actual.solution.length !== actual.mateIn) {
        return {
          category: "incorrect",
          failureStage: "extraction",
          reason: `Missing or length-mismatched solved.solution (expected length ${actual.mateIn})`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (!actual.solution.every(isValidUsiMoveString)) {
        return {
          category: "incorrect",
          failureStage: "extraction",
          reason: `solved.solution contains invalid USI move(s)`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (!Array.isArray(actual.firstMoves) || actual.firstMoves.length === 0) {
        return {
          category: "incorrect",
          failureStage: "extraction",
          reason: `Missing or empty solved.firstMoves`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (!actual.firstMoves.includes(actual.solution[0])) {
        return {
          category: "incorrect",
          failureStage: "extraction",
          reason: `solution[0] (${actual.solution[0]}) is not in firstMoves (${JSON.stringify(actual.firstMoves)})`,
          solverVerifyOutcome: "mismatch",
        };
      }

      // 4b. External verification status check (NEVER treat engine-error / engine-timeout as correct!)
      if (externalVerification.status === "mismatch" || externalVerification.valid === false) {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `External solution validation failed: ${(externalVerification.issues ?? []).join("; ")}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (externalVerification.optimalityStatus === "mismatch") {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `External minimax optimality check failed: ${(externalVerification.issues ?? []).join("; ")}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (
        externalVerification.variationsValidation &&
        externalVerification.variationsValidation.checked &&
        !externalVerification.variationsValidation.valid
      ) {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `External variations validation failed: ${externalVerification.variationsValidation.issues.join("; ")}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (
        externalVerification.status === "engine-error" ||
        externalVerification.status === "engine-timeout"
      ) {
        return {
          category: "unverified",
          failureStage: null,
          reason: `External verification did not complete (${externalVerification.status}: ${externalVerification.error ?? "unknown"})`,
          solverVerifyOutcome: "limit-or-unverified",
        };
      }

      // 4c. Ground truth verification
      if (!expected || expected.status === "unverified" || expected.status === "depth-limit") {
        return {
          category: "unverified",
          failureStage: null,
          reason: "No verified expected ground truth for this rules & fillDefenderHand setting",
          solverVerifyOutcome: "limit-or-unverified",
        };
      }
      if (expected.status === "no-mate") {
        if (expected.verification.noMateProven) {
          return {
            category: "incorrect",
            failureStage: null,
            reason: `Expected proven no-mate, but solver returned solved in ${actual.mateIn}`,
            solverVerifyOutcome: "mismatch",
          };
        }
        return {
          category: "unverified",
          failureStage: null,
          reason: "Expected no-mate was not proven",
          solverVerifyOutcome: "limit-or-unverified",
        };
      }
      if (!expected.verification.shortestVerified) {
        return {
          category: "unverified",
          failureStage: null,
          reason: "Expected shortest mateIn is not verified",
          solverVerifyOutcome: "limit-or-unverified",
        };
      }
      if (actual.mateIn !== expected.mateIn) {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `Expected mateIn=${expected.mateIn}, got mateIn=${actual.mateIn}`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (expected.verification.firstMovesVerified) {
        if (!expected.firstMoves || expected.firstMoves.length === 0) {
          return {
            category: "unverified",
            failureStage: null,
            reason: "Expected firstMoves missing despite firstMovesVerified=true",
            solverVerifyOutcome: "limit-or-unverified",
          };
        }
        const expFM = [...expected.firstMoves].sort();
        const actFM = [...actual.firstMoves].sort();
        if (JSON.stringify(expFM) !== JSON.stringify(actFM)) {
          return {
            category: "incorrect",
            failureStage: null,
            reason: `firstMoves mismatch: expected ${JSON.stringify(expFM)}, got ${JSON.stringify(actFM)}`,
            solverVerifyOutcome: "mismatch",
          };
        }
      } else {
        // Without full firstMoves verification, at least verify solution[0] if expected.firstMoves exists
        if (expected.firstMoves && expected.firstMoves.length > 0 && !expected.firstMoves.includes(actual.solution[0])) {
          return {
            category: "unverified",
            failureStage: null,
            reason: `firstMoves not fully verified and solution[0] (${actual.solution[0]}) not in expected.firstMoves`,
            solverVerifyOutcome: "limit-or-unverified",
          };
        }
      }

      // If external verification was attempted and optimality check hit budget, record unverified!
      if (
        externalVerification.status === "verified" &&
        externalVerification.optimalityStatus === "unverified"
      ) {
        return {
          category: "unverified",
          failureStage: null,
          reason: `Solution legal & mateIn matched, but intermediate optimality check hit engine budget: ${(externalVerification.optimalityUnverifiedReasons ?? []).join("; ")}`,
          solverVerifyOutcome: "limit-or-unverified",
        };
      }

      const verifyNote =
        externalVerification.status === "verified"
          ? "externally verified (line + minimax optimality)"
          : `matched saved ground truth (externalVerification=${externalVerification.status})`;

      return {
        category: "correct",
        failureStage: null,
        reason: `Verified shortest mateIn=${actual.mateIn} (${verifyNote})`,
        solverVerifyOutcome: "match",
      };
    }

    case "no-mate": {
      if (!expected || expected.status === "unverified" || expected.status === "depth-limit") {
        return {
          category: "unverified",
          failureStage: null,
          reason: "No verified expected ground truth for no-mate comparison",
          solverVerifyOutcome: "limit-or-unverified",
        };
      }
      if (expected.status === "solved") {
        return {
          category: "incorrect",
          failureStage: null,
          reason: `Expected solved (mateIn=${expected.mateIn}), but solver returned no-mate`,
          solverVerifyOutcome: "mismatch",
        };
      }
      if (expected.status === "no-mate") {
        if (expected.verification.noMateProven) {
          return {
            category: "correct",
            failureStage: null,
            reason: "Verified proven no-mate",
            solverVerifyOutcome: "match",
          };
        }
        return {
          category: "unverified",
          failureStage: null,
          reason: "Expected no-mate lacks proof flag (noMateProven=false)",
          solverVerifyOutcome: "limit-or-unverified",
        };
      }
      return {
        category: "unverified",
        failureStage: null,
        reason: "Unrecognized expected status for no-mate",
        solverVerifyOutcome: "limit-or-unverified",
      };
    }

    default:
      return {
        category: "incorrect",
        failureStage: "extraction",
        reason: `Unknown solver status: ${actual.status}`,
        solverVerifyOutcome: "mismatch",
      };
  }
}
