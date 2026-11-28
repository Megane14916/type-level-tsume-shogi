import type { TupleOf } from "./tuple";
import type { IsUnion } from "./types";

/**
 * 将棋の駒数（最大40）および通常の探索深さをカバーする高速インクリメント対応表。
 */
type IncTable = {
  0: 1;
  1: 2;
  2: 3;
  3: 4;
  4: 5;
  5: 6;
  6: 7;
  7: 8;
  8: 9;
  9: 10;
  10: 11;
  11: 12;
  12: 13;
  13: 14;
  14: 15;
  15: 16;
  16: 17;
  17: 18;
  18: 19;
  19: 20;
  20: 21;
  21: 22;
  22: 23;
  23: 24;
  24: 25;
  25: 26;
  26: 27;
  27: 28;
  28: 29;
  29: 30;
  30: 31;
  31: 32;
  32: 33;
  33: 34;
  34: 35;
  35: 36;
  36: 37;
  37: 38;
  38: 39;
  39: 40;
  40: 41;
};

/**
 * 高速デクリメント対応表。
 */
type DecTable = {
  1: 0;
  2: 1;
  3: 2;
  4: 3;
  5: 4;
  6: 5;
  7: 6;
  8: 7;
  9: 8;
  10: 9;
  11: 10;
  12: 11;
  13: 12;
  14: 13;
  15: 14;
  16: 15;
  17: 16;
  18: 17;
  19: 18;
  20: 19;
  21: 20;
  22: 21;
  23: 22;
  24: 23;
  25: 24;
  26: 25;
  27: 26;
  28: 27;
  29: 28;
  30: 29;
  31: 30;
  32: 31;
  33: 32;
  34: 33;
  35: 34;
  36: 35;
  37: 36;
  38: 37;
  39: 38;
  40: 39;
  41: 40;
};

/**
 * 具体的な単一の非負整数リテラル型であるかを判定する。
 * Union・負数・小数・指数表記・広い number・never は false。
 */
export type IsNonNegativeInteger<N extends number> = [N] extends [never]
  ? false
  : number extends N
    ? false
    : IsUnion<N> extends true
      ? false
      : `${N}` extends
            | `-${string}`
            | `${string}.${string}`
            | `${string}e${string}`
            | `${string}E${string}`
        ? false
        : true;

/**
 * 0 であるかを判定する。
 */
export type IsZero<N extends number> = [N] extends [never]
  ? false
  : [N] extends [0]
    ? true
    : false;

/**
 * 正の整数リテラル型であるかを判定する。
 */
export type IsPositive<N extends number> = IsNonNegativeInteger<N> extends true
  ? [N] extends [0]
    ? false
    : true
  : false;

/**
 * 非負整数を 1 増やす。
 */
export type Inc<N extends number> = IsNonNegativeInteger<N> extends true
  ? N extends keyof IncTable
    ? IncTable[N]
    : [...TupleOf<N>, unknown]["length"] extends infer R extends number
      ? R
      : never
  : never;

/**
 * 正の整数を 1 減らす。0 の場合は never。
 */
export type Dec<N extends number> = IsNonNegativeInteger<N> extends true
  ? [N] extends [0]
    ? never
    : N extends keyof DecTable
      ? DecTable[N]
      : TupleOf<N> extends readonly [unknown, ...infer Rest]
        ? Rest["length"]
        : never
  : never;

/**
 * 非負整数の加算。
 */
export type Add<A extends number, B extends number> =
  IsNonNegativeInteger<A> extends true
    ? IsNonNegativeInteger<B> extends true
      ? [A] extends [0]
        ? B
        : [B] extends [0]
          ? A
          : [B] extends [1]
            ? Inc<A>
            : [A] extends [1]
              ? Inc<B>
              : [...TupleOf<A>, ...TupleOf<B>]["length"] extends infer R extends number
                ? R
                : never
      : never
    : never;

/**
 * 非負整数の減算。A < B の場合は never。
 */
export type Sub<A extends number, B extends number> =
  IsNonNegativeInteger<A> extends true
    ? IsNonNegativeInteger<B> extends true
      ? [B] extends [0]
        ? A
        : [B] extends [1]
          ? Dec<A>
          : [A] extends [B]
            ? [B] extends [A]
              ? 0
              : never
            : TupleOf<A> extends [...TupleOf<B>, ...infer Rest]
              ? Rest["length"]
              : never
      : never
    : never;

/**
 * 非負整数の大小比較。A < B なら -1、A = B なら 0、A > B なら 1。
 */
export type Compare<A extends number, B extends number> =
  IsNonNegativeInteger<A> extends true
    ? IsNonNegativeInteger<B> extends true
      ? [A] extends [B]
        ? [B] extends [A]
          ? 0
          : never
        : [A] extends [0]
          ? -1
          : [B] extends [0]
            ? 1
            : [Sub<A, B>] extends [never]
              ? -1
              : 1
      : never
    : never;

/**
 * A < B
 */
export type Lt<A extends number, B extends number> =
  Compare<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [-1]
        ? true
        : false
    : never;

/**
 * A <= B
 */
export type Lte<A extends number, B extends number> =
  Compare<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [-1 | 0]
        ? true
        : false
    : never;

/**
 * A > B
 */
export type Gt<A extends number, B extends number> =
  Compare<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [1]
        ? true
        : false
    : never;

/**
 * A >= B
 */
export type Gte<A extends number, B extends number> =
  Compare<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [0 | 1]
        ? true
        : false
    : never;

/**
 * 小さい方の数値を返す。
 */
export type Min<A extends number, B extends number> =
  Lte<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [true]
        ? A
        : B
    : never;

/**
 * 大きい方の数値を返す。
 */
export type Max<A extends number, B extends number> =
  Gte<A, B> extends infer C
    ? [C] extends [never]
      ? never
      : [C] extends [true]
        ? A
        : B
    : never;

type SumImpl<
  T extends readonly number[],
  Acc extends number = 0,
> = T extends readonly [
  infer H extends number,
  ...infer Rest extends readonly number[],
]
  ? Add<Acc, H> extends infer Next extends number
    ? [Next] extends [never]
      ? never
      : SumImpl<Rest, Next>
    : never
  : Acc;

/**
 * 非負整数タプルの総和を計算する（末尾再帰）。可変長配列や不正な要素を含む場合は never。
 */
export type Sum<T extends readonly number[]> = [T] extends [never]
  ? never
  : number extends T["length"]
    ? never
    : SumImpl<T>;
