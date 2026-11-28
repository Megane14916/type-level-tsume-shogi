import type { Add, Lte } from "../core/arithmetic";
import type { Position } from "../position/position";
import type { RootMateSearchOutcome, RootSearchOutcome, SearchAtDepth } from "./and-or";
import type { NodeBudget } from "./budget";
import type { SolvePositionResult } from "./types";

/**
 * 1, 3, 5, ... と奇数手数を段階的に深くしながら同一の AND/OR 探索エンジンで探索する反復深化探索。
 * - `mate` 発見時: それ以前の奇数手数はすべて node-limit なしで完了しているため最短手数が保証される。
 * - `no-mate` 発見時: 探索木全体で不詰が証明されたため即座に終了する。
 * - `node-limit` 到達時: 未確定のまま即座に終了する（最短手数や不詰と誤認しない）。
 * - `CurrentDepth > MaxDepth`: 上限手数内で詰み未発見のため `depth-limit` を返す。
 */
export type IterativeDeepening<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  CurrentDepth extends number = 1,
> = Lte<CurrentDepth, MaxDepth> extends true
  ? SearchAtDepth<Pos, CurrentDepth, Budget> extends infer Res extends RootSearchOutcome
    ? Res extends RootMateSearchOutcome
      ? {
          status: "solved";
          mateIn: Res["length"];
          solution: Res["line"];
          firstMoves: Res["firstMoves"];
          remainingAttackerHand: Res["remainingAttackerHand"];
        }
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
                Add<CurrentDepth, 2>
              >
            : { status: "depth-limit" }
    : { status: "depth-limit" }
  : { status: "depth-limit" };
