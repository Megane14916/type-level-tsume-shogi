import type { Hand } from "../position/hand";
import type { Move } from "../position/position";
import type { ValidationError } from "../position/validate";
import type { NodeBudget } from "./budget";

/**
 * 探索結果の最終ステータス（docs/plan.md Section 4.4）。
 */
export type SearchStatus =
  | "solved"
  | "no-mate"
  | "depth-limit"
  | "node-limit"
  | "invalid-position";

/**
 * 探索オプション。
 */
export type SearchOptions = {
  maxDepth?: number;
  maxNodes?: number;
  variations?: boolean;
  rules?: "tsume" | "all-defenses";
};

/**
 * 内部 AND/OR 探索における未確定理由。
 */
export type UnknownReason = "depth-limit" | "node-limit";

/**
 * 内部 AND/OR 探索の 3 状態結果（MATE / NO_MATE / UNKNOWN）。
 * UNKNOWN を false / no-mate と混同しない。
 */
export type MateSearchOutcome = {
  kind: "mate";
  length: number;
  line: readonly Move[];
  remainingBudget: NodeBudget;
  remainingAttackerHand: Hand;
};

export type NoMateSearchOutcome = {
  kind: "no-mate";
  remainingBudget: NodeBudget;
};

export type UnknownSearchOutcome = {
  kind: "unknown";
  reason: UnknownReason;
  remainingBudget: NodeBudget;
};

export type SearchOutcome =
  | MateSearchOutcome
  | NoMateSearchOutcome
  | UnknownSearchOutcome;

/**
 * 公開ソルバー（構造化 Move 版）の解答結果。
 */
export type SolvePositionResult =
  | {
      status: "solved";
      mateIn: number;
      solution: readonly Move[];
      firstMoves: readonly Move[];
      remainingAttackerHand: Hand;
    }
  | {
      status: "no-mate";
    }
  | {
      status: "depth-limit";
    }
  | {
      status: "node-limit";
    }
  | {
      status: "invalid-position";
      reason: ValidationError;
    };
