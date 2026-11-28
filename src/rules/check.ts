import type { Square } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board } from "../position/board";
import type { Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { AttackersOfSquareUnchecked } from "./attack";

/**
 * 単一盤面・単一手番前提の高速な玉検索（内部用）。
 */
export type FindKingUnchecked<B extends Board, S extends Side> = {
  [K in keyof B]-?: K extends Square
    ? [B[K]] extends [never]
      ? never
      : [B[K]] extends [`${S}K`]
        ? K
        : never
    : never;
}[keyof B];

/**
 * 単一盤面・単一手番前提の高速な王手駒検出（内部用）。
 */
export type CheckingSquaresUnchecked<B extends Board, S extends Side> =
  FindKingUnchecked<B, S> extends infer KingSq
    ? [KingSq] extends [never]
      ? never
      : [KingSq] extends [Square]
        ? IsUnion<KingSq> extends true
          ? never
          : AttackersOfSquareUnchecked<B, KingSq, Opponent<S>>
        : never
    : never;

/**
 * 単一盤面・単一手番前提の高速な王手判定（内部用）。
 */
export type IsInCheckUnchecked<B extends Board, S extends Side> = [
  CheckingSquaresUnchecked<B, S>,
] extends [never]
  ? false
  : true;

/**
 * 単一盤面上で、`S` 側の玉に王手をかけている相手駒のマスを Union で返す。
 * 玉が存在しない場合（片玉詰将棋の攻め方など）や王手でない場合は `never`。
 * 玉が 2 枚以上存在する不正盤面・Union 引数でも安全に `never` を返す。
 */
export type CheckingSquaresOnBoard<B extends Board, S extends Side> = [
  B,
] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : IsUnion<S> extends true
        ? never
        : CheckingSquaresUnchecked<B, S>;

/**
 * 単一盤面上で、`S` 側の玉が王手を受けているかを判定する。
 * `S` 側の玉が存在しない場合は `false`。
 */
export type IsInCheckOnBoard<B extends Board, S extends Side> = [B] extends [
  never,
]
  ? false
  : [S] extends [never]
    ? false
    : IsUnion<B> extends true
      ? false
      : IsUnion<S> extends true
        ? false
        : IsInCheckUnchecked<B, S>;

/**
 * 単一局面上で、`S` 側の玉に王手をかけている相手駒のマスを Union で返す。
 */
export type CheckingSquares<P extends Position, S extends Side> = [P] extends [
  never,
]
  ? never
  : IsUnion<P> extends true
    ? never
    : CheckingSquaresOnBoard<P["board"], S>;

/**
 * 単一局面上で、`S` 側の玉が王手を受けているかを判定する。
 */
export type IsInCheck<P extends Position, S extends Side> = [P] extends [never]
  ? false
  : IsUnion<P> extends true
    ? false
    : IsInCheckOnBoard<P["board"], S>;

/**
 * 単一局面上で、`S` 側の玉が両王手（2枚以上の駒から同時に王手）を受けているかを判定する。
 */
export type IsDoubleCheck<P extends Position, S extends Side> = [P] extends [
  never,
]
  ? false
  : IsUnion<P> extends true
    ? false
    : IsUnion<CheckingSquaresOnBoard<P["board"], S>>;
