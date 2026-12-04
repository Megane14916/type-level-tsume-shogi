import type { Add, Compare, Inc, Lte } from "../../../core/arithmetic";
import type { PNInf, ProofNumber } from "./types";

/**
 * 0〜20 の小整数同士に対する O(1) 加算テーブル。
 * PN-search の 99% 以上の証明数・反証数加算（分岐数 1〜20 程度）で
 * `Add`（10進文字列反転・安全範囲検証）を経由せず 1 ホップで解決する。
 * 21 以上の有限値は既存の 10 進桁演算 `Add` へフォールバックする（巨大タプルは作らない）。
 */
type SmallInt =
  | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
  | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;

type SmallAddTable = {
  0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  2: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
  3: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
  4: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
  5: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];
  6: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26];
  7: [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27];
  8: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28];
  9: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];
  10: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];
  11: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31];
  12: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
  13: [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33];
  14: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34];
  15: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35];
  16: [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36];
  17: [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37];
  18: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38];
  19: [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39];
  20: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40];
};

type SmallLtTable = {
  0: [false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  1: [false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  2: [false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  3: [false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  4: [false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  5: [false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  6: [false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
  7: [false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true, true];
  8: [false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true, true];
  9: [false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true, true];
  10: [false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true, true];
  11: [false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true, true];
  12: [false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true, true];
  13: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true, true];
  14: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true, true];
  15: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true, true];
  16: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true, true];
  17: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true, true];
  18: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true, true];
  19: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, true];
  20: [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false];
};

/**
 * 証明数・反証数が 0（証明または反証完了）であるかを非分配で判定する。
 */
export type PNIsZero<A extends ProofNumber> = [A] extends [never]
  ? false
  : [A] extends [0]
    ? true
    : false;

/**
 * 証明数・反証数が無限大（`"infinity"`）であるかを非分配で判定する。
 */
export type PNIsInf<A extends ProofNumber> = [A] extends [never]
  ? false
  : [A] extends [PNInf]
    ? true
    : false;

/**
 * 有限値および無限大に対応した証明数加算。
 * - `∞ + x = ∞`、`x + ∞ = ∞`
 * - `0..20` 同士は O(1) ルックアップテーブル `SmallAddTable` で即座に計算。
 * - 21 以上の有限値は `src/core/arithmetic.ts` の 10 進桁加算 `Add` を再利用（巨大タプルを生成しない）。
 */
export type PNAdd<A extends ProofNumber, B extends ProofNumber> = [A] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [PNInf]
      ? PNInf
      : [B] extends [PNInf]
        ? PNInf
        : [A] extends [0]
          ? B
          : [B] extends [0]
            ? A
            : A extends SmallInt
              ? B extends SmallInt
                ? SmallAddTable[A][B]
                : A extends 1
                  ? B extends number
                    ? Inc<B>
                    : never
                  : B extends number
                    ? Add<A, B>
                    : never
              : [B] extends [1]
                ? A extends number
                  ? Inc<A>
                  : never
                : A extends number
                  ? B extends number
                    ? Add<A, B>
                    : never
                  : never;

/**
 * 証明数の大小比較（`A < B` → `-1`、`A = B` → `0`、`A > B` → `1`）。
 * 無限大は任意の有限値より大きく、無限大同士は等しい（`0`）。
 */
export type PNCompare<A extends ProofNumber, B extends ProofNumber> = [
  A,
] extends [never]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [PNInf]
      ? [B] extends [PNInf]
        ? 0
        : 1
      : [B] extends [PNInf]
        ? -1
        : [A] extends [B]
          ? [B] extends [A]
            ? 0
            : never
          : [A] extends [0]
            ? -1
            : [B] extends [0]
              ? 1
              : A extends SmallInt
                ? B extends SmallInt
                  ? SmallLtTable[A][B] extends true
                    ? -1
                    : 1
                  : -1
                : B extends SmallInt
                  ? 1
                  : A extends number
                    ? B extends number
                      ? Compare<A, B>
                      : never
                    : never;

/**
 * `A < B`（証明数比較、0..20 は O(1) ルックアップ）。
 */
export type PNLt<A extends ProofNumber, B extends ProofNumber> = [A] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [PNInf]
      ? false
      : [B] extends [PNInf]
        ? true
        : [A] extends [B]
          ? [B] extends [A]
            ? false
            : never
          : A extends SmallInt
            ? B extends SmallInt
              ? SmallLtTable[A][B]
              : true
            : B extends SmallInt
              ? false
              : A extends number
                ? B extends number
                  ? Compare<A, B> extends -1
                    ? true
                    : false
                  : never
                : never;

/**
 * `A <= B`（証明数比較）。
 */
export type PNLte<A extends ProofNumber, B extends ProofNumber> = [A] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : [B] extends [PNInf]
      ? true
      : [A] extends [PNInf]
        ? false
        : [A] extends [B]
          ? [B] extends [A]
            ? true
            : never
          : PNLt<A, B>;

/**
 * 2 つの証明数の最小値を返す（`0` / `"infinity"` / `0..20` O(1) 短絡付き）。
 */
export type PNMin<A extends ProofNumber, B extends ProofNumber> = [A] extends [
  never,
]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [0]
      ? 0
      : [B] extends [0]
        ? 0
        : [A] extends [PNInf]
          ? B
          : [B] extends [PNInf]
            ? A
            : [A] extends [B]
              ? [B] extends [A]
                ? A
                : never
              : A extends SmallInt
                ? B extends SmallInt
                  ? SmallLtTable[A][B] extends true
                    ? A
                    : B
                  : A
                : B extends SmallInt
                  ? B
                  : A extends number
                    ? B extends number
                      ? Lte<A, B> extends true
                        ? A
                        : B
                      : never
                    : never;

/**
 * 証明数タプルの最小値（空タプルは `"infinity"`）。末尾再帰。
 */
export type PNMinList<
  List extends readonly ProofNumber[],
  Acc extends ProofNumber = PNInf,
> = [Acc] extends [0]
  ? 0
  : List extends readonly [
        infer Head extends ProofNumber,
        ...infer Rest extends readonly ProofNumber[],
      ]
    ? PNMin<Acc, Head> extends infer Next extends ProofNumber
      ? PNMinList<Rest, Next>
      : never
    : Acc;

/**
 * 証明数タプルの総和（空タプルは `0`、いずれかが `"infinity"` なら即座に `"infinity"`）。末尾再帰。
 */
export type PNSumList<
  List extends readonly ProofNumber[],
  Acc extends ProofNumber = 0,
> = [Acc] extends [PNInf]
  ? PNInf
  : List extends readonly [
        infer Head extends ProofNumber,
        ...infer Rest extends readonly ProofNumber[],
      ]
    ? PNAdd<Acc, Head> extends infer Next extends ProofNumber
      ? PNSumList<Rest, Next>
      : never
    : Acc;

/**
 * 攻め方（OR）ノードの基本証明数集約: `pn = min(child.pn)`, `dn = sum(child.dn)`。
 */
export type AggregateORProofNumbers<
  Children extends readonly {
    readonly pn: ProofNumber;
    readonly dn: ProofNumber;
  }[],
  AccPN extends ProofNumber = PNInf,
  AccDN extends ProofNumber = 0,
> = Children extends readonly [
  infer Head extends { readonly pn: ProofNumber; readonly dn: ProofNumber },
  ...infer Rest extends readonly {
    readonly pn: ProofNumber;
    readonly dn: ProofNumber;
  }[],
]
  ? PNMin<AccPN, Head["pn"]> extends infer NextPN extends ProofNumber
    ? PNAdd<AccDN, Head["dn"]> extends infer NextDN extends ProofNumber
      ? AggregateORProofNumbers<Rest, NextPN, NextDN>
      : never
    : never
  : { readonly pn: AccPN; readonly dn: AccDN };

/**
 * 玉方（AND）ノードの基本証明数集約: `pn = sum(child.pn)`, `dn = min(child.dn)`。
 */
export type AggregateANDProofNumbers<
  Children extends readonly {
    readonly pn: ProofNumber;
    readonly dn: ProofNumber;
  }[],
  AccPN extends ProofNumber = 0,
  AccDN extends ProofNumber = PNInf,
> = Children extends readonly [
  infer Head extends { readonly pn: ProofNumber; readonly dn: ProofNumber },
  ...infer Rest extends readonly {
    readonly pn: ProofNumber;
    readonly dn: ProofNumber;
  }[],
]
  ? PNAdd<AccPN, Head["pn"]> extends infer NextPN extends ProofNumber
    ? PNMin<AccDN, Head["dn"]> extends infer NextDN extends ProofNumber
      ? AggregateANDProofNumbers<Rest, NextPN, NextDN>
      : never
    : never
  : { readonly pn: AccPN; readonly dn: AccDN };
