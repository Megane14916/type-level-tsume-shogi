import type { Square } from "../core/coordinate";
import type { Equal, IsUnion } from "../core/types";
import type { Board, NormalizeBoard } from "./board";
import type {
  AddToHand,
  EmptyHand,
  Hand,
  Hands,
  NormalizeHand,
  RemoveFromHand,
} from "./hand";
import type { HandKind, Opponent, Side } from "./piece";

/**
 * 同一局面判定に必要な情報（盤面・双方の持ち駒・手番）を保持する局面型。
 */
export type Position = {
  board: Board;
  hands: Hands;
  turn: Side;
};

/**
 * 盤上の駒を移動する指し手。
 */
export type BoardMove = {
  kind: "move";
  from: Square;
  to: Square;
  promote: boolean;
};

/**
 * 持ち駒を打つ指し手。
 */
export type DropMove = {
  kind: "drop";
  piece: HandKind;
  to: Square;
};

/**
 * 内部表現としての指し手。
 */
export type Move = BoardMove | DropMove;

/**
 * 盤面・部分持ち駒・手番から正規化済みの Position を構築する。
 */
export type CreatePosition<
  B extends Board,
  H extends { b?: Partial<Hand>; w?: Partial<Hand> } = {},
  Turn extends Side = "b",
> = [B] extends [never]
  ? never
  : [Turn] extends [never]
    ? never
    : IsUnion<Turn> extends true
      ? never
      : {
            board: NormalizeBoard<B>;
            hands: {
              b: H extends { b: infer BH extends Partial<Hand> }
                ? NormalizeHand<BH>
                : EmptyHand;
              w: H extends { w: infer WH extends Partial<Hand> }
                ? NormalizeHand<WH>
                : EmptyHand;
            };
            turn: Turn;
          } extends infer R
        ? { [K in keyof R]: R[K] }
        : never;

/**
 * 局面全体を正規化する。P が never の場合は never を伝播する。
 */
export type NormalizePosition<P extends Position> = [P] extends [never]
  ? never
  : {
        board: NormalizeBoard<P["board"]>;
        hands: {
          b: NormalizeHand<P["hands"]["b"]>;
          w: NormalizeHand<P["hands"]["w"]>;
        };
        turn: P["turn"];
      } extends infer R
    ? { [K in keyof R]: R[K] }
    : never;

/**
 * 現在の手番を取得する。
 */
export type GetTurn<P extends Position> = [P] extends [never]
  ? never
  : P["turn"];

/**
 * 手番を反転した新しい局面を返す。
 */
export type SwitchTurn<P extends Position> = [P] extends [never]
  ? never
  : {
      board: P["board"];
      hands: P["hands"];
      turn: Opponent<P["turn"]>;
    };

/**
 * 盤面を更新した新しい局面を返す。P または B が never の場合は never を伝播する。
 */
export type UpdateBoard<P extends Position, B extends Board> = [P] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : {
        board: NormalizeBoard<B>;
        hands: P["hands"];
        turn: P["turn"];
      };

/**
 * 指定手番の持ち駒を更新した新しい局面を返す。
 * P・S・H のいずれかが never または S が Union の場合は never を伝播する。
 */
export type UpdateHand<P extends Position, S extends Side, H extends Hand> = [
  P,
] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<S> extends true
      ? never
      : [H] extends [never]
        ? never
        : {
            board: P["board"];
            hands: {
              b: S extends "b" ? NormalizeHand<H> : P["hands"]["b"];
              w: S extends "w" ? NormalizeHand<H> : P["hands"]["w"];
            };
            turn: P["turn"];
          };

/**
 * 指定手番の持ち駒を増やした新しい局面を返す。
 */
export type AddPieceToHand<
  P extends Position,
  S extends Side,
  K extends HandKind,
  Count extends number = 1,
> = [P] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<S> extends true
      ? never
      : AddToHand<P["hands"][S], K, Count> extends infer NextHand extends Hand
        ? [NextHand] extends [never]
          ? never
          : UpdateHand<P, S, NextHand>
        : never;

/**
 * 指定手番の持ち駒を減らした新しい局面を返す。不足時は never。
 */
export type RemovePieceFromHand<
  P extends Position,
  S extends Side,
  K extends HandKind,
  Count extends number = 1,
> = [P] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<S> extends true
      ? never
      : RemoveFromHand<
            P["hands"][S],
            K,
            Count
          > extends infer NextHand extends Hand
        ? [NextHand] extends [never]
          ? never
          : UpdateHand<P, S, NextHand>
        : never;

/**
 * 2つの局面が正規化後に厳密に同一であるかを判定する。
 */
export type PositionsEqual<A extends Position, B extends Position> = Equal<
  NormalizePosition<A>,
  NormalizePosition<B>
>;
