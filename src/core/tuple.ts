import type { Equal, IsUnion } from "./types";

type IsTupleLengthValid<N extends number> = [N] extends [never]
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

type BuildTuple<
  N extends number,
  Fill,
  Acc extends readonly Fill[] = [],
> = Acc["length"] extends N ? Acc : BuildTuple<N, Fill, [...Acc, Fill]>;

/**
 * 長さ N のタプルを生成する（末尾再帰）。負数・小数・広い number には never を返す。
 */
export type TupleOf<
  N extends number,
  Fill = unknown,
> = IsTupleLengthValid<N> extends true ? BuildTuple<N, Fill> : never;

/**
 * タプルの長さを取得する。
 */
export type Length<T extends readonly unknown[]> = T["length"];

/**
 * タプルが空であるかを判定する。
 */
export type IsEmpty<T extends readonly unknown[]> = [T] extends [never]
  ? false
  : [T] extends [readonly []]
    ? true
    : false;

/**
 * タプルの先頭要素を取得する。空の場合は never。
 */
export type Head<T extends readonly unknown[]> = T extends readonly [
  infer H,
  ...unknown[],
]
  ? H
  : never;

/**
 * タプルの先頭を除いた残りを取得する。空の場合は []。
 */
export type Tail<T extends readonly unknown[]> = T extends readonly [
  unknown,
  ...infer Rest,
]
  ? Rest
  : [];

/**
 * タプルの末尾要素を取得する。空の場合は never。
 */
export type Last<T extends readonly unknown[]> = T extends readonly [
  ...unknown[],
  infer L,
]
  ? L
  : never;

/**
 * タプルの末尾を除いた要素を取得する。空の場合は []。
 */
export type Init<T extends readonly unknown[]> = T extends readonly [
  ...infer Rest,
  unknown,
]
  ? Rest
  : [];

/**
 * タプルの末尾に要素を追加する。
 */
export type Push<T extends readonly unknown[], V> = [...T, V];

/**
 * タプルの先頭に要素を追加する。
 */
export type Unshift<T extends readonly unknown[], V> = [V, ...T];

/**
 * 2つのタプルを結合する。
 */
export type Concat<
  A extends readonly unknown[],
  B extends readonly unknown[],
> = [...A, ...B];

/**
 * タプルを反転する（末尾再帰）。
 */
export type Reverse<
  T extends readonly unknown[],
  Acc extends readonly unknown[] = [],
> = T extends readonly [infer H, ...infer Rest]
  ? Reverse<Rest, [H, ...Acc]>
  : Acc;

type TakeImpl<
  T extends readonly unknown[],
  N extends number,
  Acc extends readonly unknown[] = [],
> = Acc["length"] extends N
  ? Acc
  : T extends readonly [infer H, ...infer Rest]
    ? TakeImpl<Rest, N, [...Acc, H]>
    : Acc;

/**
 * タプルの先頭から最大 N 個の要素を取り出す（末尾再帰）。
 */
export type Take<
  T extends readonly unknown[],
  N extends number,
> = IsTupleLengthValid<N> extends true ? TakeImpl<T, N> : never;

type DropImpl<
  T extends readonly unknown[],
  N extends number,
  Count extends readonly unknown[] = [],
> = Count["length"] extends N
  ? [...T]
  : T extends readonly [unknown, ...infer Rest]
    ? DropImpl<Rest, N, [...Count, unknown]>
    : [];

/**
 * タプルの先頭から最大 N 個の要素を取り除く（末尾再帰）。
 */
export type Drop<
  T extends readonly unknown[],
  N extends number,
> = IsTupleLengthValid<N> extends true ? DropImpl<T, N> : never;

type SplitAtImpl<
  T extends readonly unknown[],
  N extends number,
  Left extends readonly unknown[] = [],
> = Left["length"] extends N
  ? [Left, [...T]]
  : T extends readonly [infer H, ...infer Rest]
    ? SplitAtImpl<Rest, N, [...Left, H]>
    : [Left, []];

/**
 * タプルを位置 N で2つに分割する（末尾再帰）。
 */
export type SplitAt<
  T extends readonly unknown[],
  N extends number,
> = IsTupleLengthValid<N> extends true ? SplitAtImpl<T, N> : never;

/**
 * タプル内に V と厳密に等しい要素が含まれるかを判定する（末尾再帰）。
 */
export type Includes<T extends readonly unknown[], V> = T extends readonly [
  infer H,
  ...infer Rest,
]
  ? Equal<H, V> extends true
    ? true
    : Includes<Rest, V>
  : false;

/**
 * タプルから V と厳密に等しい要素を除外する（末尾再帰）。
 */
export type FilterOut<
  T extends readonly unknown[],
  V,
  Acc extends readonly unknown[] = [],
> = T extends readonly [infer H, ...infer Rest]
  ? Equal<H, V> extends true
    ? FilterOut<Rest, V, Acc>
    : FilterOut<Rest, V, [...Acc, H]>
  : Acc;

/**
 * 1階層ネストされたタプルを平坦化する（末尾再帰）。
 */
export type Flatten<
  T extends readonly (readonly unknown[])[],
  Acc extends readonly unknown[] = [],
> = T extends readonly [
  infer H extends readonly unknown[],
  ...infer Rest extends readonly (readonly unknown[])[],
]
  ? Flatten<Rest, [...Acc, ...H]>
  : Acc;
