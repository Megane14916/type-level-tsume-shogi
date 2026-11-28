import type { Gte, Inc } from "../core/arithmetic";
import type { Equal, IsUnion } from "../core/types";
import type { Position, PositionsEqual } from "../position/position";

/**
 * 探索経路上の局面履歴（正規化済み `Position` のタプル）。
 */
export type PositionHistory = readonly Position[];

type HasPositionInHistoryUnchecked<
  P extends Position,
  H extends PositionHistory,
> = H extends readonly [
  infer Head extends Position,
  ...infer Rest extends PositionHistory,
]
  ? Equal<P, Head> extends true
    ? true
    : HasPositionInHistoryUnchecked<P, Rest>
  : false;

/**
 * 構造検証・正規化済みの単一局面が経路履歴内に既に存在するかを高速判定する（内部用）。
 */
export type IsPerpetualCheckRepetitionUnchecked<
  P extends Position,
  H extends PositionHistory,
> = HasPositionInHistoryUnchecked<P, H>;

/**
 * 局面 `P` が履歴 `H` 内に既に存在するかを正規化後の厳密一致で判定する。
 * 盤面・双方の持ち駒・手番のすべてが一致する場合に `true`。
 */
export type HasPositionInHistory<
  P extends Position,
  H extends PositionHistory,
> = [P] extends [never]
  ? false
  : [H] extends [never]
    ? false
    : IsUnion<P> extends true
      ? false
      : IsUnion<H> extends true
        ? false
        : number extends H["length"]
          ? false
          : H extends readonly [
                infer Head extends Position,
                ...infer Rest extends PositionHistory,
              ]
            ? PositionsEqual<P, Head> extends true
              ? true
              : HasPositionInHistory<P, Rest>
            : false;

type CountPositionInHistoryImpl<
  P extends Position,
  H extends PositionHistory,
  Acc extends number = 0,
> = H extends readonly [
  infer Head extends Position,
  ...infer Rest extends PositionHistory,
]
  ? PositionsEqual<P, Head> extends true
    ? CountPositionInHistoryImpl<P, Rest, Inc<Acc>>
    : CountPositionInHistoryImpl<P, Rest, Acc>
  : Acc;

/**
 * 局面 `P` が履歴 `H` 内に何回出現するかを数える。
 */
export type CountPositionInHistory<
  P extends Position,
  H extends PositionHistory,
> = [P] extends [never]
  ? never
  : [H] extends [never]
    ? never
    : IsUnion<P> extends true
      ? never
      : IsUnion<H> extends true
        ? never
        : number extends H["length"]
          ? never
          : CountPositionInHistoryImpl<P, H>;

/**
 * 詰将棋探索における連続王手の千日手（同一探索経路上の同一局面再出現）を判定する。
 */
export type IsPerpetualCheckRepetition<
  P extends Position,
  H extends PositionHistory,
> = HasPositionInHistory<P, H>;

/**
 * 通常将棋の千日手（現在の局面を含めて同一局面が 4 回出現、すなわち履歴内に 3 回以上存在）を判定する。
 */
export type IsFourfoldRepetition<
  P extends Position,
  H extends PositionHistory,
> = CountPositionInHistory<P, H> extends infer C extends number
  ? [C] extends [never]
    ? false
    : Gte<C, 3>
  : false;
