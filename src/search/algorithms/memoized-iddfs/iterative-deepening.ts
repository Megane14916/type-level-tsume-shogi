import type { Add, Gte, IsPositive, Lte } from "../../../core/arithmetic";
import type { TotalHandCount } from "../../../position/hand";
import type { Move, Position } from "../../../position/position";
import type { GenerateAttackMovesTupleUnchecked } from "../../../tsume/attack-moves";
import type { IsBudgetExhausted, NodeBudget } from "../../budget";
import type { OrderAttackMoves } from "../../ordering";
import type { InternalErrorOutcome, SearchRulesMode } from "../../types";
import type { MemoSearchAtDepth } from "./and-or";
import type { PositionKey } from "./position-key";
import type {
  EmptyCache,
  MemoRootMateOutcome,
  MemoRootResult,
  MemoRootSearchOutcome,
  TranspositionTable,
} from "./types";

type FormatMemoSolvedResult<
  Res extends MemoRootMateOutcome,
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
 * 反復深化の各段階における `MemoSearchAtDepth` の結果を公開ステータスへ変換または次深さへ継続する。
 * 更新された置換表 `Cache` と残予算 `NextBudget` をそのまま次深さ（`CurrentDepth + 2`）へ引き継ぐ。
 */
export type HandleMemoDepthResult<
  Pos extends Position,
  MaxDepth extends number,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  RootKey extends string,
  RootMoves extends readonly Move[],
  CurrentDepth extends number,
  Res extends MemoRootSearchOutcome,
  NextCache extends TranspositionTable,
> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends InternalErrorOutcome
    ? { status: "internal-error"; reason: Res["reason"] }
    : Res extends MemoRootMateOutcome
      ? FormatMemoSolvedResult<Res, IncludeVariations>
      : Res extends { readonly kind: "no-mate" }
        ? { status: "no-mate" }
        : Res extends {
              readonly kind: "unknown";
              readonly reason: "node-limit";
            }
          ? { status: "node-limit" }
          : Res extends {
                readonly kind: "unknown";
                readonly reason: "depth-limit";
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
            ? Add<CurrentDepth, 2> extends infer NextDepth extends number
              ? [NextDepth] extends [never]
                ? { status: "depth-limit" }
                : MemoIDDFSLoop<
                    Pos,
                    MaxDepth,
                    NextBudget,
                    Rules,
                    IncludeVariations,
                    RootKey,
                    RootMoves,
                    NextDepth,
                    NextCache
                  >
              : { status: "depth-limit" }
            : { status: "internal-error"; reason: "unexpected-search-state" };

type MemoIDDFSLoop<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  RootKey extends string,
  RootMoves extends readonly Move[],
  CurrentDepth extends number,
  Cache extends TranspositionTable,
> = Lte<CurrentDepth, MaxDepth> extends true
  ? MemoSearchAtDepth<
      Pos,
      CurrentDepth,
      Budget,
      Rules,
      IncludeVariations,
      RootKey,
      RootMoves,
      Cache
    > extends infer StepRes extends MemoRootResult
    ? HandleMemoDepthResult<
        Pos,
        MaxDepth,
        Rules,
        IncludeVariations,
        RootKey,
        RootMoves,
        CurrentDepth,
        StepRes["outcome"],
        StepRes["cache"]
      >
    : { status: "internal-error"; reason: "unexpected-search-state" }
  : { status: "depth-limit" };

/**
 * 置換表・キャッシュ付き反復深化 AND/OR 探索（`"memoized-iddfs"`）。
 * - ルートの王手候補生成・整列および `RootKey` 計算は 1 回だけ行い、全深さ（1, 3, 5, ...）で再利用する。
 * - `maxDepth = 0` や `maxNodes = 0` の境界動作は既存 IDDFS と完全に揃える。
 */
export type MemoIterativeDeepening<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = Lte<1, MaxDepth> extends false
  ? { status: "depth-limit" }
  : IsBudgetExhausted<Budget> extends true
    ? { status: "node-limit" }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends readonly Move[]
      ? [RawMoves] extends [never]
        ? { status: "internal-error"; reason: "move-generation-failed" }
        : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
          ? [Moves] extends [never]
            ? { status: "internal-error"; reason: "move-generation-failed" }
            : PositionKey<Pos, Rules> extends infer RootKey extends string
              ? MemoIDDFSLoop<
                  Pos,
                  MaxDepth,
                  Budget,
                  Rules,
                  IncludeVariations,
                  RootKey,
                  Moves,
                  1,
                  EmptyCache
                >
              : { status: "internal-error"; reason: "unexpected-search-state" }
          : { status: "internal-error"; reason: "move-generation-failed" }
      : { status: "internal-error"; reason: "move-generation-failed" };
