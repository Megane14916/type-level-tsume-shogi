import type { Add, Gte, IsPositive, Lte } from "../core/arithmetic";
import type { TotalHandCount } from "../position/hand";
import type { Position } from "../position/position";
import type {
  RootMateSearchOutcome,
  RootSearchOutcome,
  SearchAtDepth,
} from "./and-or";
import type { NodeBudget } from "./budget";
import type { InternalErrorOutcome, SearchRulesMode } from "./types";

type FormatSolvedResult<
  Res extends RootMateSearchOutcome,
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
 * 反復深化の各深さにおける `SearchAtDepth` の結果を公開ステータスへ変換・継続判定する内部ヘルパー
 * （`src/index.ts` 非公開）。内部エラーは `depth-limit` や `no-mate` に変換せず即座に伝播させる。
 */
export type HandleSearchAtDepthResult<
  Pos extends Position,
  MaxDepth extends number,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  CurrentDepth extends number,
  Res extends RootSearchOutcome,
> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends InternalErrorOutcome
    ? { status: "internal-error"; reason: Res["reason"] }
    : Res extends RootMateSearchOutcome
      ? FormatSolvedResult<Res, IncludeVariations>
      : Res extends { kind: "no-mate" }
        ? { status: "no-mate" }
        : Res extends { kind: "unknown"; reason: "node-limit" }
          ? { status: "node-limit" }
          : Res extends {
                kind: "unknown";
                reason: "depth-limit";
                remainingBudget: infer NextBudget extends NodeBudget;
              }
            ? Add<CurrentDepth, 2> extends infer NextDepth extends number
              ? [NextDepth] extends [never]
                ? { status: "depth-limit" }
                : IterativeDeepening<
                    Pos,
                    MaxDepth,
                    NextBudget,
                    Rules,
                    IncludeVariations,
                    NextDepth
                  >
              : { status: "depth-limit" }
            : { status: "internal-error"; reason: "unexpected-search-state" };

/**
 * 1, 3, 5, ... と奇数手数を段階的に深くしながら同一の AND/OR 探索エンジンで探索する反復深化探索。
 * `IncludeVariations = true` でも同一予算内の 1 パスで変化手順を収集し、二重探索・予算超過を防ぐ。
 */
export type IterativeDeepening<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
  CurrentDepth extends number = 1,
> = Lte<CurrentDepth, MaxDepth> extends true
  ? SearchAtDepth<
      Pos,
      CurrentDepth,
      Budget,
      Rules,
      IncludeVariations
    > extends infer Res extends RootSearchOutcome
    ? HandleSearchAtDepthResult<
        Pos,
        MaxDepth,
        Rules,
        IncludeVariations,
        CurrentDepth,
        Res
      >
    : { status: "internal-error"; reason: "unexpected-search-state" }
  : { status: "depth-limit" };
