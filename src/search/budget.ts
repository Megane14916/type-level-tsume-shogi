import type { IsNonNegativeInteger } from "../core/arithmetic";

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type DecDigitMap = {
  "1": "0";
  "2": "1";
  "3": "2";
  "4": "3";
  "5": "4";
  "6": "5";
  "7": "6";
  "8": "7";
  "9": "8";
};

/**
 * 大きな探索ノード上限（例: 10000）を TS2589 を起こさずに O(1) 償却でデクリメントするための
 * 逆順10進桁タプル表現（例: 120 → ["0", "2", "1"]、0 → []）。
 */
export type NodeBudget = readonly Digit[];

export type ZeroBudget = [];

type StripLeadingZeros<S extends string> = S extends `0${infer Rest}`
  ? Rest extends ""
    ? ""
    : StripLeadingZeros<Rest>
  : S;

type StringToRevDigits<
  S extends string,
  Acc extends readonly Digit[] = [],
> = S extends `${infer First extends Digit}${infer Rest}`
  ? StringToRevDigits<Rest, [First, ...Acc]>
  : Acc;

/**
 * 非負整数リテラル型から `NodeBudget` を生成する。
 * 0 は `[]`、不正な数値は `never`。
 */
export type CreateBudget<N extends number> =
  IsNonNegativeInteger<N> extends true
    ? StripLeadingZeros<`${N}`> extends infer Norm extends string
      ? Norm extends ""
        ? ZeroBudget
        : StringToRevDigits<Norm>
      : never
    : never;

/**
 * 残ノード予算が 0（枯渇）であるかを O(1) で判定する。
 */
export type IsBudgetExhausted<B extends NodeBudget> = [B] extends [never]
  ? true
  : B extends readonly []
    ? true
    : false;

type TrimTrailingZeros<D extends readonly Digit[]> = D extends readonly [
  ...infer Init extends readonly Digit[],
  "0",
]
  ? TrimTrailingZeros<Init>
  : D;

type DecRevDigits<D extends readonly Digit[]> = D extends readonly [
  infer Head extends Digit,
  ...infer Tail extends readonly Digit[],
]
  ? Head extends keyof DecDigitMap
    ? [DecDigitMap[Head], ...Tail]
    : Tail extends readonly []
      ? ZeroBudget
      : ["9", ...DecRevDigits<Tail>]
  : ZeroBudget;

/**
 * 残ノード予算を 1 消費する（償却 O(1)、最悪でも桁数ステップ）。
 * 既に 0 の場合は `ZeroBudget` を返す。
 */
export type ConsumeNode<B extends NodeBudget> = [B] extends [never]
  ? ZeroBudget
  : B extends readonly []
    ? ZeroBudget
    : TrimTrailingZeros<DecRevDigits<B>>;
