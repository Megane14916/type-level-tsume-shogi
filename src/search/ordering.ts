import type { ChebyshevDistance, Square } from "../core/coordinate";
import type { Board } from "../position/board";
import type { Move, Position } from "../position/position";
import type { FindKingUnchecked } from "../rules/check";
import type { Opponent } from "../position/piece";

/**
 * 攻め方の候補手を「玉に隣接する手（距離 1）→ 捕獲手 → その他」の優先順へ安定的に並べ替える。
 * 合法手を除外せず順序のみを最適化する（docs/plan.md Section 12.2）。
 */
type PartitionAttackMoves<
  B extends Board,
  DefKingSq extends Square,
  Moves extends readonly Move[],
  Near extends readonly Move[] = [],
  Captures extends readonly Move[] = [],
  RestMoves extends readonly Move[] = [],
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? [ChebyshevDistance<M["to"], DefKingSq>] extends [1]
    ? PartitionAttackMoves<B, DefKingSq, Rest, [...Near, M], Captures, RestMoves>
    : M["to"] extends keyof B
      ? PartitionAttackMoves<
          B,
          DefKingSq,
          Rest,
          Near,
          [...Captures, M],
          RestMoves
        >
      : PartitionAttackMoves<
          B,
          DefKingSq,
          Rest,
          Near,
          Captures,
          [...RestMoves, M]
        >
  : [...Near, ...Captures, ...RestMoves];

/**
 * 攻め方の王手候補タプルを探索効率の良い決定的な順序に整列する。
 */
export type OrderAttackMoves<
  P extends Position,
  Moves extends readonly Move[],
> = FindKingUnchecked<
  P["board"],
  Opponent<P["turn"]>
> extends infer DefKingSq extends Square
  ? [DefKingSq] extends [never]
    ? Moves
    : PartitionAttackMoves<P["board"], DefKingSq, Moves>
  : Moves;

/**
 * 玉方の応手候補タプルを整列する（既に玉逃げ→捕獲/移動合→打ち合の逃れやすい順で生成済み）。
 */
export type OrderDefenseMoves<
  _P extends Position,
  Moves extends readonly Move[],
> = Moves;
