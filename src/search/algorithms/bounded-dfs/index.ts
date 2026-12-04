import type { Dec, Gte, IsPositive } from "../../../core/arithmetic";
import type { TotalHandCount } from "../../../position/hand";
import type { Position } from "../../../position/position";
import type { NodeBudget } from "../../budget";
import type { InternalErrorOutcome, SearchRulesMode } from "../../types";
import type {
  BoundedRootMateOutcome,
  BoundedRootSearchOutcome,
  BoundedSearchRoot,
} from "./and-or";

type EvenDigit = "0" | "2" | "4" | "6" | "8";

/**
 * 強制詰みの手数は常に奇数（1, 3, 5, ...）であるため、正の偶数 `MaxDepth = 2k` を
 * 実効最大奇数手数 `2k - 1` へ O(1) で正規化する。`MaxDepth = 0` は 0 のまま返す。
 */
export type NormalizeBoundedMaxDepth<MaxDepth extends number> = [
  MaxDepth,
] extends [0]
  ? 0
  : `${MaxDepth}` extends `${string}${EvenDigit}`
    ? Dec<MaxDepth>
    : MaxDepth;

type FormatBoundedSolvedResult<
  Res extends BoundedRootMateOutcome,
  IncludeVariations extends boolean,
> = Gte<Res["firstMoves"]["length"], 2> extends infer MultiFirst extends boolean
  ? [MultiFirst] extends [never]
    ? { status: "internal-error"; reason: "unexpected-search-state" }
    : IsPositive<
          TotalHandCount<Res["remainingAttackerHand"]>
        > extends infer Extra extends boolean
      ? [Extra] extends [never]
        ? { status: "internal-error"; reason: "unexpected-search-state" }
        : [IncludeVariations] extends [true]
          ? {
              status: "solved";
              mateIn: Res["length"];
              solution: Res["line"];
              firstMoves: Res["firstMoves"];
              remainingAttackerHand: Res["remainingAttackerHand"];
              hasExtraPieces: Extra;
              hasMultipleShortestFirstMoves: MultiFirst;
              hasMultipleSolutions: MultiFirst;
              solutions: Res["solutions"];
              variations: Res["variations"];
            }
          : {
              status: "solved";
              mateIn: Res["length"];
              solution: Res["line"];
              firstMoves: Res["firstMoves"];
              remainingAttackerHand: Res["remainingAttackerHand"];
              hasExtraPieces: Extra;
              hasMultipleShortestFirstMoves: MultiFirst;
              hasMultipleSolutions: MultiFirst;
            }
      : {
          status: "internal-error";
          reason: "unexpected-search-state";
        }
  : {
      status: "internal-error";
      reason: "unexpected-search-state";
    };

/**
 * Bounded DFS ルート探索の結果を公開 `AlgorithmSearchResult` へ変換する内部ヘルパー。
 * 内部エラー・`no-mate`・`node-limit`・`depth-limit`・`solved` を厳密に区別する。
 */
export type HandleBoundedRootOutcome<
  IncludeVariations extends boolean,
  Res extends BoundedRootSearchOutcome,
> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends InternalErrorOutcome
    ? { status: "internal-error"; reason: Res["reason"] }
    : Res extends BoundedRootMateOutcome
      ? FormatBoundedSolvedResult<Res, IncludeVariations>
      : Res extends { kind: "no-mate" }
        ? { status: "no-mate" }
        : Res extends { kind: "unknown"; reason: "node-limit" }
          ? { status: "node-limit" }
          : Res extends { kind: "unknown"; reason: "depth-limit" }
            ? { status: "depth-limit" }
            : { status: "internal-error"; reason: "unexpected-search-state" };

/**
 * 深さ制限付き AND/OR 探索（`"bounded-dfs"`）のアルゴリズムエントリポイント。
 *
 * 反復深化を行わず、指定された `MaxDepth` 以下の最大奇数手数を上限とする 1 回の探索で
 * 攻め方最短・玉方最長・全最短初手（および必要時の変化手順）を求める。
 */
export type RunBoundedDFS<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = [MaxDepth] extends [0]
  ? { status: "depth-limit" }
  : NormalizeBoundedMaxDepth<MaxDepth> extends infer OddMaxDepth extends number
    ? [OddMaxDepth] extends [never]
      ? { status: "internal-error"; reason: "unexpected-search-state" }
      : BoundedSearchRoot<
            Pos,
            OddMaxDepth,
            Budget,
            Rules,
            IncludeVariations
          > extends infer Res extends BoundedRootSearchOutcome
        ? HandleBoundedRootOutcome<IncludeVariations, Res>
        : { status: "internal-error"; reason: "unexpected-search-state" }
    : { status: "internal-error"; reason: "unexpected-search-state" };

export type {
  BoundedAttackLoop,
  BoundedAttackNode,
  BoundedDefendLoop,
  BoundedDefendNode,
  BoundedRootAttackLoop,
  BoundedRootDefendLoop,
  BoundedRootMateOutcome,
  BoundedRootSearchOutcome,
  BoundedSearchRoot,
  DispatchBoundedAttackMoves,
  DispatchBoundedDefenseMoves,
} from "./and-or";
