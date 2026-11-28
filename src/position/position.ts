import type { Square } from "../core/coordinate";
import type { All } from "../core/boolean";
import type { Equal, IsUnion } from "../core/types";
import type {
  Board,
  IsValidBoardInput,
  NormalizeBoardUnchecked,
} from "./board";
import type {
  AddToHand,
  EmptyHand,
  Hand,
  Hands,
  IsValidHandInput,
  IsValidPartialHandInput,
  NormalizeHandUnchecked,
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
 * 手番が具体的な単一リテラル型（`"b"` または `"w"`）であるかを判定する。
 */
export type IsValidTurn<T extends Side> = [T] extends [never]
  ? false
  : IsUnion<T> extends true
    ? false
    : true;

type IsValidPartialHandSlot<
  H extends { b?: Partial<Hand>; w?: Partial<Hand> },
  S extends Side,
> = S extends keyof H
  ? [H[S]] extends [never]
    ? false
    : [H[S]] extends [undefined]
      ? true
      : [H[S]] extends [Partial<Hand>]
        ? IsValidPartialHandInput<H[S]>
        : false
  : true;

/**
 * `CreatePosition` 用の部分双方持ち駒入力（`{ b?: Partial<Hand>; w?: Partial<Hand> }`）を構造検証する。
 * - `never`、Union、`"b" | "w"` 以外の余分なキーを拒否
 * - 省略可能な持ち駒スロット（例: `{ b?: { G: 1 } }`）や `never` 値を拒否
 * - キー省略および明示的な `undefined` のみのスロットは許容
 */
export type IsValidPartialHandsInput<
  H extends { b?: Partial<Hand>; w?: Partial<Hand> },
> = [H] extends [never]
  ? false
  : IsUnion<H> extends true
    ? false
    : [Exclude<keyof H, Side>] extends [never]
      ? All<[IsValidPartialHandSlot<H, "b">, IsValidPartialHandSlot<H, "w">]>
      : false;

/**
 * フル双方持ち駒（`Hands`）が構造的に妥当な単一オブジェクトであるかを検証する。
 */
export type IsValidHandsStructure<H extends Hands> = [H] extends [never]
  ? false
  : IsUnion<H> extends true
    ? false
    : [Exclude<keyof H, Side>] extends [never]
      ? All<[IsValidHandInput<H["b"]>, IsValidHandInput<H["w"]>]>
      : false;

type ResolvePartialHandSlotUnchecked<
  H extends { b?: Partial<Hand>; w?: Partial<Hand> },
  S extends Side,
> = S extends keyof H
  ? [H[S]] extends [undefined]
    ? EmptyHand
    : H[S] extends Partial<Hand>
      ? NormalizeHandUnchecked<H[S]>
      : EmptyHand
  : EmptyHand;

/**
 * 外部入力（盤面・部分持ち駒・手番）を正規化前に構造検証し、正規化済みの `Position` を構築する。
 * 不正な盤面・持ち駒・手番（省略可能な駒や枚数、`never`、不正キー、Union 等）は
 * 黙って補正せず `never` を返す。
 */
export type CreatePosition<
  B extends Board,
  H extends { b?: Partial<Hand>; w?: Partial<Hand> } = {},
  Turn extends Side = "b",
> = All<
  [IsValidBoardInput<B>, IsValidPartialHandsInput<H>, IsValidTurn<Turn>]
> extends true
  ? {
        board: NormalizeBoardUnchecked<B>;
        hands: {
          b: ResolvePartialHandSlotUnchecked<H, "b">;
          w: ResolvePartialHandSlotUnchecked<H, "w">;
        };
        turn: Turn;
      } extends infer R
    ? { [K in keyof R]: R[K] }
    : never
  : never;

/**
 * 構造検証済みの局面を正規化する内部ヘルパー。
 */
export type NormalizePositionUnchecked<P extends Position> = {
  board: NormalizeBoardUnchecked<P["board"]>;
  hands: {
    b: NormalizeHandUnchecked<P["hands"]["b"]>;
    w: NormalizeHandUnchecked<P["hands"]["w"]>;
  };
  turn: P["turn"];
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

/**
 * 局面全体を構造検証した上で正規化する。
 * 局面自体または内部フィールドが `never`・Union・構造不正の場合は `never` を返す。
 */
export type NormalizePosition<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : [Exclude<keyof P, "board" | "hands" | "turn">] extends [never]
      ? All<
          [
            IsValidTurn<P["turn"]>,
            IsValidBoardInput<P["board"]>,
            IsValidHandsStructure<P["hands"]>,
          ]
        > extends true
        ? NormalizePositionUnchecked<P>
        : never
      : never;

/**
 * 現在の手番を取得する（単一局面契約）。
 */
export type GetTurn<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : P["turn"];

/**
 * 検証済み単一局面の手番を反転した新しい局面を返す低コスト内部操作。
 */
export type SwitchTurn<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : IsValidTurn<P["turn"]> extends true
      ? {
          board: P["board"];
          hands: P["hands"];
          turn: Opponent<P["turn"]>;
        }
      : never;

/**
 * 検証済み単一局面の盤面を正規化済み単一盤面で更新する低コスト内部操作。
 * 探索中の大量更新を想定し、局面全体の再検証や盤面の再正規化は行わない。
 * 引数が `never` または Union の場合は `never` を伝播する。
 */
export type UpdateBoard<P extends Position, B extends Board> = [P] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : IsUnion<P> extends true
      ? never
      : IsUnion<B> extends true
        ? never
        : {
            board: B;
            hands: P["hands"];
            turn: P["turn"];
          };

/**
 * 検証済み単一局面の指定手番の持ち駒を正規化済み単一持ち駒で更新する低コスト内部操作。
 * 探索中の大量更新を想定し、局面全体の再検証や持ち駒の再正規化は行わない。
 * 引数が `never` または Union の場合は `never` を伝播する。
 */
export type UpdateHand<P extends Position, S extends Side, H extends Hand> = [
  P,
] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : [H] extends [never]
      ? never
      : IsUnion<P> extends true
        ? never
        : IsUnion<S> extends true
          ? never
          : IsUnion<H> extends true
            ? never
            : {
                board: P["board"];
                hands: {
                  b: S extends "b" ? H : P["hands"]["b"];
                  w: S extends "w" ? H : P["hands"]["w"];
                };
                turn: P["turn"];
              };

/**
 * 検証済み単一局面の指定手番の持ち駒を増やす低コスト内部操作。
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
    : IsUnion<P> extends true
      ? never
      : IsUnion<S> extends true
        ? never
        : AddToHand<P["hands"][S], K, Count> extends infer NextHand extends Hand
          ? [NextHand] extends [never]
            ? never
            : UpdateHand<P, S, NextHand>
          : never;

/**
 * 検証済み単一局面の指定手番の持ち駒を減らす低コスト内部操作。不足時は `never`。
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
    : IsUnion<P> extends true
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
 * 2つの単一局面が正規化後に厳密に同一であるかを判定する。
 * いずれかが構造不正または Union（正規化結果が `never`）の場合は `false`。
 */
export type PositionsEqual<A extends Position, B extends Position> =
  NormalizePosition<A> extends infer NA
    ? [NA] extends [never]
      ? false
      : NormalizePosition<B> extends infer NB
        ? [NB] extends [never]
          ? false
          : Equal<NA, NB>
        : false
    : false;
