import type { Add, Gte, IsPositive, Lte } from "../core/arithmetic";
import type { TotalHandCount } from "../position/hand";
import type { Position } from "../position/position";
import type {
  RootMateSearchOutcome,
  RootSearchOutcome,
  SearchAtDepth,
} from "./and-or";
import type { NodeBudget } from "./budget";
import type { SearchRulesMode } from "./types";

type FormatSolvedResult<
  Res extends RootMateSearchOutcome,
  IncludeVariations extends boolean,
> = Gte<Res["firstMoves"]["length"], 2> extends infer MultiFirst extends boolean
  ? [IncludeVariations] extends [true]
    ? {
        status: "solved";
        mateIn: Res["length"];
        solution: Res["line"];
        firstMoves: Res["firstMoves"];
        remainingAttackerHand: Res["remainingAttackerHand"];
        hasExtraPieces: IsPositive<
          TotalHandCount<Res["remainingAttackerHand"]>
        >;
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
        hasExtraPieces: IsPositive<
          TotalHandCount<Res["remainingAttackerHand"]>
        >;
        hasMultipleShortestFirstMoves: MultiFirst;
        hasMultipleSolutions: MultiFirst;
      }
  : never;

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
    ? Res extends RootMateSearchOutcome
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
            ? IterativeDeepening<
                Pos,
                MaxDepth,
                NextBudget,
                Rules,
                IncludeVariations,
                Add<CurrentDepth, 2>
              >
            : { status: "depth-limit" }
    : { status: "depth-limit" }
  : { status: "depth-limit" };
