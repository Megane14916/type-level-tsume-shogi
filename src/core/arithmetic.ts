import type { IsUnion } from "./types";

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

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
 * 1桁の大小比較 O(1) 対応表（A < B なら -1、A = B なら 0、A > B なら 1）。
 */
type CompareDigitMap = {
  "0": { "0": 0; "1": -1; "2": -1; "3": -1; "4": -1; "5": -1; "6": -1; "7": -1; "8": -1; "9": -1 };
  "1": { "0": 1; "1": 0; "2": -1; "3": -1; "4": -1; "5": -1; "6": -1; "7": -1; "8": -1; "9": -1 };
  "2": { "0": 1; "1": 1; "2": 0; "3": -1; "4": -1; "5": -1; "6": -1; "7": -1; "8": -1; "9": -1 };
  "3": { "0": 1; "1": 1; "2": 1; "3": 0; "4": -1; "5": -1; "6": -1; "7": -1; "8": -1; "9": -1 };
  "4": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 0; "5": -1; "6": -1; "7": -1; "8": -1; "9": -1 };
  "5": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 1; "5": 0; "6": -1; "7": -1; "8": -1; "9": -1 };
  "6": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 1; "5": 1; "6": 0; "7": -1; "8": -1; "9": -1 };
  "7": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 1; "5": 1; "6": 1; "7": 0; "8": -1; "9": -1 };
  "8": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 1; "5": 1; "6": 1; "7": 1; "8": 0; "9": -1 };
  "9": { "0": 1; "1": 1; "2": 1; "3": 1; "4": 1; "5": 1; "6": 1; "7": 1; "8": 1; "9": 0 };
};

type IncDigitMap = {
  "0": "1";
  "1": "2";
  "2": "3";
  "3": "4";
  "4": "5";
  "5": "6";
  "6": "7";
  "7": "8";
  "8": "9";
};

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
 * 1桁加算（キャリーあり／なし）O(1) 対応表: [結果桁, 次のキャリー]。
 */
type AddDigitNoCarry = {
  "0": { "0": readonly ["0", 0]; "1": readonly ["1", 0]; "2": readonly ["2", 0]; "3": readonly ["3", 0]; "4": readonly ["4", 0]; "5": readonly ["5", 0]; "6": readonly ["6", 0]; "7": readonly ["7", 0]; "8": readonly ["8", 0]; "9": readonly ["9", 0] };
  "1": { "0": readonly ["1", 0]; "1": readonly ["2", 0]; "2": readonly ["3", 0]; "3": readonly ["4", 0]; "4": readonly ["5", 0]; "5": readonly ["6", 0]; "6": readonly ["7", 0]; "7": readonly ["8", 0]; "8": readonly ["9", 0]; "9": readonly ["0", 1] };
  "2": { "0": readonly ["2", 0]; "1": readonly ["3", 0]; "2": readonly ["4", 0]; "3": readonly ["5", 0]; "4": readonly ["6", 0]; "5": readonly ["7", 0]; "6": readonly ["8", 0]; "7": readonly ["9", 0]; "8": readonly ["0", 1]; "9": readonly ["1", 1] };
  "3": { "0": readonly ["3", 0]; "1": readonly ["4", 0]; "2": readonly ["5", 0]; "3": readonly ["6", 0]; "4": readonly ["7", 0]; "5": readonly ["8", 0]; "6": readonly ["9", 0]; "7": readonly ["0", 1]; "8": readonly ["1", 1]; "9": readonly ["2", 1] };
  "4": { "0": readonly ["4", 0]; "1": readonly ["5", 0]; "2": readonly ["6", 0]; "3": readonly ["7", 0]; "4": readonly ["8", 0]; "5": readonly ["9", 0]; "6": readonly ["0", 1]; "7": readonly ["1", 1]; "8": readonly ["2", 1]; "9": readonly ["3", 1] };
  "5": { "0": readonly ["5", 0]; "1": readonly ["6", 0]; "2": readonly ["7", 0]; "3": readonly ["8", 0]; "4": readonly ["9", 0]; "5": readonly ["0", 1]; "6": readonly ["1", 1]; "7": readonly ["2", 1]; "8": readonly ["3", 1]; "9": readonly ["4", 1] };
  "6": { "0": readonly ["6", 0]; "1": readonly ["7", 0]; "2": readonly ["8", 0]; "3": readonly ["9", 0]; "4": readonly ["0", 1]; "5": readonly ["1", 1]; "6": readonly ["2", 1]; "7": readonly ["3", 1]; "8": readonly ["4", 1]; "9": readonly ["5", 1] };
  "7": { "0": readonly ["7", 0]; "1": readonly ["8", 0]; "2": readonly ["9", 0]; "3": readonly ["0", 1]; "4": readonly ["1", 1]; "5": readonly ["2", 1]; "6": readonly ["3", 1]; "7": readonly ["4", 1]; "8": readonly ["5", 1]; "9": readonly ["6", 1] };
  "8": { "0": readonly ["8", 0]; "1": readonly ["9", 0]; "2": readonly ["0", 1]; "3": readonly ["1", 1]; "4": readonly ["2", 1]; "5": readonly ["3", 1]; "6": readonly ["4", 1]; "7": readonly ["5", 1]; "8": readonly ["6", 1]; "9": readonly ["7", 1] };
  "9": { "0": readonly ["9", 0]; "1": readonly ["0", 1]; "2": readonly ["1", 1]; "3": readonly ["2", 1]; "4": readonly ["3", 1]; "5": readonly ["4", 1]; "6": readonly ["5", 1]; "7": readonly ["6", 1]; "8": readonly ["7", 1]; "9": readonly ["8", 1] };
};

type AddDigitWithCarry = {
  "0": { "0": readonly ["1", 0]; "1": readonly ["2", 0]; "2": readonly ["3", 0]; "3": readonly ["4", 0]; "4": readonly ["5", 0]; "5": readonly ["6", 0]; "6": readonly ["7", 0]; "7": readonly ["8", 0]; "8": readonly ["9", 0]; "9": readonly ["0", 1] };
  "1": { "0": readonly ["2", 0]; "1": readonly ["3", 0]; "2": readonly ["4", 0]; "3": readonly ["5", 0]; "4": readonly ["6", 0]; "5": readonly ["7", 0]; "6": readonly ["8", 0]; "7": readonly ["9", 0]; "8": readonly ["0", 1]; "9": readonly ["1", 1] };
  "2": { "0": readonly ["3", 0]; "1": readonly ["4", 0]; "2": readonly ["5", 0]; "3": readonly ["6", 0]; "4": readonly ["7", 0]; "5": readonly ["8", 0]; "6": readonly ["9", 0]; "7": readonly ["0", 1]; "8": readonly ["1", 1]; "9": readonly ["2", 1] };
  "3": { "0": readonly ["4", 0]; "1": readonly ["5", 0]; "2": readonly ["6", 0]; "3": readonly ["7", 0]; "4": readonly ["8", 0]; "5": readonly ["9", 0]; "6": readonly ["0", 1]; "7": readonly ["1", 1]; "8": readonly ["2", 1]; "9": readonly ["3", 1] };
  "4": { "0": readonly ["5", 0]; "1": readonly ["6", 0]; "2": readonly ["7", 0]; "3": readonly ["8", 0]; "4": readonly ["9", 0]; "5": readonly ["0", 1]; "6": readonly ["1", 1]; "7": readonly ["2", 1]; "8": readonly ["3", 1]; "9": readonly ["4", 1] };
  "5": { "0": readonly ["6", 0]; "1": readonly ["7", 0]; "2": readonly ["8", 0]; "3": readonly ["9", 0]; "4": readonly ["0", 1]; "5": readonly ["1", 1]; "6": readonly ["2", 1]; "7": readonly ["3", 1]; "8": readonly ["4", 1]; "9": readonly ["5", 1] };
  "6": { "0": readonly ["7", 0]; "1": readonly ["8", 0]; "2": readonly ["9", 0]; "3": readonly ["0", 1]; "4": readonly ["1", 1]; "5": readonly ["2", 1]; "6": readonly ["3", 1]; "7": readonly ["4", 1]; "8": readonly ["5", 1]; "9": readonly ["6", 1] };
  "7": { "0": readonly ["8", 0]; "1": readonly ["9", 0]; "2": readonly ["0", 1]; "3": readonly ["1", 1]; "4": readonly ["2", 1]; "5": readonly ["3", 1]; "6": readonly ["4", 1]; "7": readonly ["5", 1]; "8": readonly ["6", 1]; "9": readonly ["7", 1] };
  "8": { "0": readonly ["9", 0]; "1": readonly ["0", 1]; "2": readonly ["1", 1]; "3": readonly ["2", 1]; "4": readonly ["3", 1]; "5": readonly ["4", 1]; "6": readonly ["5", 1]; "7": readonly ["6", 1]; "8": readonly ["7", 1]; "9": readonly ["8", 1] };
  "9": { "0": readonly ["0", 1]; "1": readonly ["1", 1]; "2": readonly ["2", 1]; "3": readonly ["3", 1]; "4": readonly ["4", 1]; "5": readonly ["5", 1]; "6": readonly ["6", 1]; "7": readonly ["7", 1]; "8": readonly ["8", 1]; "9": readonly ["9", 1] };
};

/**
 * 1桁減算（ボローあり／なし）O(1) 対応表: [結果桁, 次のボロー]。
 */
type SubDigitNoBorrow = {
  "0": { "0": readonly ["0", 0]; "1": readonly ["9", 1]; "2": readonly ["8", 1]; "3": readonly ["7", 1]; "4": readonly ["6", 1]; "5": readonly ["5", 1]; "6": readonly ["4", 1]; "7": readonly ["3", 1]; "8": readonly ["2", 1]; "9": readonly ["1", 1] };
  "1": { "0": readonly ["1", 0]; "1": readonly ["0", 0]; "2": readonly ["9", 1]; "3": readonly ["8", 1]; "4": readonly ["7", 1]; "5": readonly ["6", 1]; "6": readonly ["5", 1]; "7": readonly ["4", 1]; "8": readonly ["3", 1]; "9": readonly ["2", 1] };
  "2": { "0": readonly ["2", 0]; "1": readonly ["1", 0]; "2": readonly ["0", 0]; "3": readonly ["9", 1]; "4": readonly ["8", 1]; "5": readonly ["7", 1]; "6": readonly ["6", 1]; "7": readonly ["5", 1]; "8": readonly ["4", 1]; "9": readonly ["3", 1] };
  "3": { "0": readonly ["3", 0]; "1": readonly ["2", 0]; "2": readonly ["1", 0]; "3": readonly ["0", 0]; "4": readonly ["9", 1]; "5": readonly ["8", 1]; "6": readonly ["7", 1]; "7": readonly ["6", 1]; "8": readonly ["5", 1]; "9": readonly ["4", 1] };
  "4": { "0": readonly ["4", 0]; "1": readonly ["3", 0]; "2": readonly ["2", 0]; "3": readonly ["1", 0]; "4": readonly ["0", 0]; "5": readonly ["9", 1]; "6": readonly ["8", 1]; "7": readonly ["7", 1]; "8": readonly ["6", 1]; "9": readonly ["5", 1] };
  "5": { "0": readonly ["5", 0]; "1": readonly ["4", 0]; "2": readonly ["3", 0]; "3": readonly ["2", 0]; "4": readonly ["1", 0]; "5": readonly ["0", 0]; "6": readonly ["9", 1]; "7": readonly ["8", 1]; "8": readonly ["7", 1]; "9": readonly ["6", 1] };
  "6": { "0": readonly ["6", 0]; "1": readonly ["5", 0]; "2": readonly ["4", 0]; "3": readonly ["3", 0]; "4": readonly ["2", 0]; "5": readonly ["1", 0]; "6": readonly ["0", 0]; "7": readonly ["9", 1]; "8": readonly ["8", 1]; "9": readonly ["7", 1] };
  "7": { "0": readonly ["7", 0]; "1": readonly ["6", 0]; "2": readonly ["5", 0]; "3": readonly ["4", 0]; "4": readonly ["3", 0]; "5": readonly ["2", 0]; "6": readonly ["1", 0]; "7": readonly ["0", 0]; "8": readonly ["9", 1]; "9": readonly ["8", 1] };
  "8": { "0": readonly ["8", 0]; "1": readonly ["7", 0]; "2": readonly ["6", 0]; "3": readonly ["5", 0]; "4": readonly ["4", 0]; "5": readonly ["3", 0]; "6": readonly ["2", 0]; "7": readonly ["1", 0]; "8": readonly ["0", 0]; "9": readonly ["9", 1] };
  "9": { "0": readonly ["9", 0]; "1": readonly ["8", 0]; "2": readonly ["7", 0]; "3": readonly ["6", 0]; "4": readonly ["5", 0]; "5": readonly ["4", 0]; "6": readonly ["3", 0]; "7": readonly ["2", 0]; "8": readonly ["1", 0]; "9": readonly ["0", 0] };
};

type SubDigitWithBorrow = {
  "0": { "0": readonly ["9", 1]; "1": readonly ["8", 1]; "2": readonly ["7", 1]; "3": readonly ["6", 1]; "4": readonly ["5", 1]; "5": readonly ["4", 1]; "6": readonly ["3", 1]; "7": readonly ["2", 1]; "8": readonly ["1", 1]; "9": readonly ["0", 1] };
  "1": { "0": readonly ["0", 0]; "1": readonly ["9", 1]; "2": readonly ["8", 1]; "3": readonly ["7", 1]; "4": readonly ["6", 1]; "5": readonly ["5", 1]; "6": readonly ["4", 1]; "7": readonly ["3", 1]; "8": readonly ["2", 1]; "9": readonly ["1", 1] };
  "2": { "0": readonly ["1", 0]; "1": readonly ["0", 0]; "2": readonly ["9", 1]; "3": readonly ["8", 1]; "4": readonly ["7", 1]; "5": readonly ["6", 1]; "6": readonly ["5", 1]; "7": readonly ["4", 1]; "8": readonly ["3", 1]; "9": readonly ["2", 1] };
  "3": { "0": readonly ["2", 0]; "1": readonly ["1", 0]; "2": readonly ["0", 0]; "3": readonly ["9", 1]; "4": readonly ["8", 1]; "5": readonly ["7", 1]; "6": readonly ["6", 1]; "7": readonly ["5", 1]; "8": readonly ["4", 1]; "9": readonly ["3", 1] };
  "4": { "0": readonly ["3", 0]; "1": readonly ["2", 0]; "2": readonly ["1", 0]; "3": readonly ["0", 0]; "4": readonly ["9", 1]; "5": readonly ["8", 1]; "6": readonly ["7", 1]; "7": readonly ["6", 1]; "8": readonly ["5", 1]; "9": readonly ["4", 1] };
  "5": { "0": readonly ["4", 0]; "1": readonly ["3", 0]; "2": readonly ["2", 0]; "3": readonly ["1", 0]; "4": readonly ["0", 0]; "5": readonly ["9", 1]; "6": readonly ["8", 1]; "7": readonly ["7", 1]; "8": readonly ["6", 1]; "9": readonly ["5", 1] };
  "6": { "0": readonly ["5", 0]; "1": readonly ["4", 0]; "2": readonly ["3", 0]; "3": readonly ["2", 0]; "4": readonly ["1", 0]; "5": readonly ["0", 0]; "6": readonly ["9", 1]; "7": readonly ["8", 1]; "8": readonly ["7", 1]; "9": readonly ["6", 1] };
  "7": { "0": readonly ["6", 0]; "1": readonly ["5", 0]; "2": readonly ["4", 0]; "3": readonly ["3", 0]; "4": readonly ["2", 0]; "5": readonly ["1", 0]; "6": readonly ["0", 0]; "7": readonly ["9", 1]; "8": readonly ["8", 1]; "9": readonly ["7", 1] };
  "8": { "0": readonly ["7", 0]; "1": readonly ["6", 0]; "2": readonly ["5", 0]; "3": readonly ["4", 0]; "4": readonly ["3", 0]; "5": readonly ["2", 0]; "6": readonly ["1", 0]; "7": readonly ["0", 0]; "8": readonly ["9", 1]; "9": readonly ["8", 1] };
  "9": { "0": readonly ["8", 0]; "1": readonly ["7", 0]; "2": readonly ["6", 0]; "3": readonly ["5", 0]; "4": readonly ["4", 0]; "5": readonly ["3", 0]; "6": readonly ["2", 0]; "7": readonly ["1", 0]; "8": readonly ["0", 0]; "9": readonly ["9", 1] };
};

type MaxSafeIntegerString = "9007199254740991";

type ReverseStr<
  S extends string,
  Acc extends string = "",
> = S extends `${infer First}${infer Rest}`
  ? ReverseStr<Rest, `${First}${Acc}`>
  : Acc;

type TrimLeadingZerosStr<S extends string> = S extends `0${infer Rest}`
  ? Rest extends ""
    ? "0"
    : TrimLeadingZerosStr<Rest>
  : S;

/**
 * 10進整数文字列を安全な非負整数リテラル型（0〜9007199254740991）へ変換する。
 * 安全範囲超過・広い number へのフォールバック・精度喪失（文字列表現の不一致）はすべて never で拒否する。
 */
type ParseDecimalInt<S extends string> =
  TrimLeadingZerosStr<S> extends infer Norm extends string
    ? CompareDecimalStrings<Norm, MaxSafeIntegerString> extends -1 | 0
      ? Norm extends `${infer N extends number}`
        ? number extends N
          ? never
          : `${N}` extends Norm
            ? N
            : never
        : never
      : never
    : never;

type CompareDecimalStrings<
  A extends string,
  B extends string,
  Diff extends -1 | 0 | 1 = 0,
> = A extends `${infer DA extends Digit}${infer RA}`
  ? B extends `${infer DB extends Digit}${infer RB}`
    ? CompareDecimalStrings<
        RA,
        RB,
        Diff extends 0 ? CompareDigitMap[DA][DB] : Diff
      >
    : 1
  : B extends `${Digit}${string}`
    ? -1
    : Diff;

type IncRevStr<S extends string, Acc extends string = ""> =
  S extends `${infer D extends Digit}${infer Rest}`
    ? D extends keyof IncDigitMap
      ? `${ReverseStr<Rest>}${IncDigitMap[D]}${Acc}`
      : IncRevStr<Rest, `0${Acc}`>
    : `1${Acc}`;

type DecRevStr<S extends string, Acc extends string = ""> =
  S extends `${infer D extends Digit}${infer Rest}`
    ? D extends keyof DecDigitMap
      ? `${ReverseStr<Rest>}${DecDigitMap[D]}${Acc}`
      : DecRevStr<Rest, `9${Acc}`>
    : Acc;

type AddRevStr<
  A extends string,
  B extends string,
  Carry extends 0 | 1 = 0,
  Acc extends string = "",
> = A extends `${infer DA extends Digit}${infer RA}`
  ? B extends `${infer DB extends Digit}${infer RB}`
    ? (Carry extends 0
        ? AddDigitNoCarry[DA][DB]
        : AddDigitWithCarry[DA][DB]) extends readonly [
          infer SumD extends Digit,
          infer NextC extends 0 | 1,
        ]
      ? AddRevStr<RA, RB, NextC, `${SumD}${Acc}`>
      : never
    : Carry extends 0
      ? `${ReverseStr<A>}${Acc}`
      : `${IncRevStr<A>}${Acc}`
  : B extends `${Digit}${string}`
    ? Carry extends 0
      ? `${ReverseStr<B>}${Acc}`
      : `${IncRevStr<B>}${Acc}`
    : Carry extends 1
      ? `1${Acc}`
      : Acc;

type SubRevStr<
  A extends string,
  B extends string,
  Borrow extends 0 | 1 = 0,
  Acc extends string = "",
> = A extends `${infer DA extends Digit}${infer RA}`
  ? B extends `${infer DB extends Digit}${infer RB}`
    ? (Borrow extends 0
        ? SubDigitNoBorrow[DA][DB]
        : SubDigitWithBorrow[DA][DB]) extends readonly [
          infer DiffD extends Digit,
          infer NextB extends 0 | 1,
        ]
      ? SubRevStr<RA, RB, NextB, `${DiffD}${Acc}`>
      : never
    : Borrow extends 0
      ? `${ReverseStr<A>}${Acc}`
      : `${DecRevStr<A>}${Acc}`
  : Acc;

/**
 * 具体的な単一の安全な非負整数リテラル型（0〜9007199254740991）であるかを判定する。
 * 0〜40 は O(1) 高速パスで判定し、それ以外は 10進文字列比較で安全範囲内かを検証する。
 * Union・負数・小数・指数表記・安全範囲外（> 9007199254740991）・広い number・never は false。
 */
export type IsNonNegativeInteger<N extends number> = [N] extends [never]
  ? false
  : number extends N
    ? false
    : IsUnion<N> extends true
      ? false
      : N extends keyof IncTable
        ? true
        : `${N}` extends
              | `-${string}`
              | `${string}.${string}`
              | `${string}e${string}`
              | `${string}E${string}`
          ? false
          : CompareDecimalStrings<`${N}`, MaxSafeIntegerString> extends -1 | 0
            ? true
            : false;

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
 * 非負整数を 1 増やす（0〜40 は O(1) テーブル、それ以上は 10進桁演算で TS2589 を回避）。
 */
export type Inc<N extends number> = IsNonNegativeInteger<N> extends true
  ? N extends keyof IncTable
    ? IncTable[N]
    : ParseDecimalInt<IncRevStr<ReverseStr<`${N}`>>>
  : never;

/**
 * 正の整数を 1 減らす。0 の場合は never（1〜41 は O(1) テーブル、それ以上は 10進桁演算）。
 */
export type Dec<N extends number> = IsNonNegativeInteger<N> extends true
  ? [N] extends [0]
    ? never
    : N extends keyof DecTable
      ? DecTable[N]
      : ParseDecimalInt<DecRevStr<ReverseStr<`${N}`>>>
  : never;

/**
 * 非負整数の加算（O(桁数) 10進桁演算により巨大な非負整数でもタプル生成を伴わず安全に計算）。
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
              : ParseDecimalInt<AddRevStr<ReverseStr<`${A}`>, ReverseStr<`${B}`>>>
      : never
    : never;

/**
 * 非負整数の減算。A < B の場合は never（O(桁数) 10進桁演算により巨大数値でも安全）。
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
            : CompareDecimalStrings<`${A}`, `${B}`> extends -1
              ? never
              : ParseDecimalInt<
                  SubRevStr<ReverseStr<`${A}`>, ReverseStr<`${B}`>>
                >
      : never
    : never;

/**
 * 非負整数の大小比較（O(桁数) 10進文字列比較）。A < B なら -1、A = B なら 0、A > B なら 1。
 * 巨大な非負整数でもタプルを生成せず TS2589 を回避する。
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
            : CompareDecimalStrings<`${A}`, `${B}`>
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
> = T extends readonly []
  ? Acc
  : T extends readonly [
        infer H extends number,
        ...infer Rest extends readonly number[],
      ]
    ? Add<Acc, H> extends infer Next extends number
      ? [Next] extends [never]
        ? never
        : SumImpl<Rest, Next>
      : never
    : never;

/**
 * 非負整数タプルの総和を計算する（末尾再帰）。可変長配列や不正な要素を含む場合は never。
 */
export type Sum<T extends readonly number[]> = [T] extends [never]
  ? never
  : IsUnion<T> extends true
    ? never
    : number extends T["length"]
      ? never
      : IsUnion<T["length"]> extends true
        ? never
        : SumImpl<T>;
