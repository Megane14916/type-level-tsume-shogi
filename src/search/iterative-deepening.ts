import type { Add, Gte, IsPositive, Lte } from "../core/arithmetic";
import type { TotalHandCount } from "../position/hand";
import type { Move, Position } from "../position/position";
import type {
  CollectRootVariations,
  RootMateSearchOutcome,
  RootSearchOutcome,
  SearchAtDepth,
} from "./and-or";
import type { NodeBudget } from "./budget";
import type { SearchRulesMode } from "./types";

type FormatSolvedResult<
  Pos extends Position,
  Res extends RootMateSearchOutcome,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  InitialBudget extends NodeBudget,
> = [IncludeVariations] extends [true]
  ? {
      status: "solved";
      mateIn: Res["length"];
      solution: Res["line"];
      firstMoves: Res["firstMoves"];
      remainingAttackerHand: Res["remainingAttackerHand"];
      hasExtraPieces: IsPositive<TotalHandCount<Res["remainingAttackerHand"]>>;
      hasMultipleSolutions: Gte<Res["firstMoves"]["length"], 2>;
      solutions: Res["solutions"];
      variations: Res["firstMoves"] extends readonly [
        infer First extends Move,
        ...readonly Move[],
      ]
        ? CollectRootVariations<Pos, First, Res["length"], InitialBudget, Rules>
        : readonly [];
    }
  : {
      status: "solved";
      mateIn: Res["length"];
      solution: Res["line"];
      firstMoves: Res["firstMoves"];
      remainingAttackerHand: Res["remainingAttackerHand"];
      hasExtraPieces: IsPositive<TotalHandCount<Res["remainingAttackerHand"]>>;
      hasMultipleSolutions: Gte<Res["firstMoves"]["length"], 2>;
    };

/**
 * 1, 3, 5, ... と奇数手数を段階的に深くしながら同一の AND/OR 探索エンジンで探索する反復深化探索。
 */
export type IterativeDeepening<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
  CurrentDepth extends number = 1,
  InitialBudget extends NodeBudget = Budget,
> = Lte<CurrentDepth, MaxDepth> extends true
  ? SearchAtDepth<Pos, CurrentDepth, Budget, Rules> extends infer Res extends RootSearchOutcome
    ? Res extends RootMateSearchOutcome
      ? FormatSolvedResult<Pos, Res, Rules, IncludeVariations, InitialBudget>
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
                Add<CurrentDepth, 2>,
                InitialBudget
              >
            : { status: "depth-limit" }
    : { status: "depth-limit" }
  : { status: "depth-limit" };
