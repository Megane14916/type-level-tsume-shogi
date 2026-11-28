import type {
  Add,
  IsNonNegativeInteger,
  IsPositive,
  Sub,
  Sum,
} from "../core/arithmetic";
import type { IsUnion } from "../core/types";
import type { HandKind, Piece, ToHandKind } from "./piece";

/**
 * 片方の手番の持ち駒。玉および成駒は含めない。
 */
export type Hand = {
  P: number;
  L: number;
  N: number;
  S: number;
  G: number;
  B: number;
  R: number;
};

/**
 * 空の持ち駒。
 */
export type EmptyHand = {
  P: 0;
  L: 0;
  N: 0;
  S: 0;
  G: 0;
  B: 0;
  R: 0;
};

/**
 * 双方の持ち駒。
 */
export type Hands = {
  b: Hand;
  w: Hand;
};

/**
 * 双方とも空の持ち駒。
 */
export type EmptyHands = {
  b: EmptyHand;
  w: EmptyHand;
};

type ResolveHandCount<
  H extends Partial<Hand>,
  K extends HandKind,
> = K extends keyof H
  ? [H[K]] extends [never]
    ? never
    : [H[K]] extends [undefined]
      ? 0
      : Exclude<H[K], undefined>
  : 0;

/**
 * 部分的な持ち駒定義を不足キー 0 埋めで正規化する。
 * H が never の場合は never を伝播する。
 * 末尾の再マップによりエイリアス情報を剥がし、Equal での厳密一致を保証する。
 */
export type NormalizeHand<H extends Partial<Hand>> = [H] extends [never]
  ? never
  : {
        P: ResolveHandCount<H, "P">;
        L: ResolveHandCount<H, "L">;
        N: ResolveHandCount<H, "N">;
        S: ResolveHandCount<H, "S">;
        G: ResolveHandCount<H, "G">;
        B: ResolveHandCount<H, "B">;
        R: ResolveHandCount<H, "R">;
      } extends infer R
    ? { [K in keyof R]: R[K] }
    : never;

/**
 * 指定した駒種の持ち駒枚数を取得する。
 */
export type GetHandCount<H extends Hand, K extends HandKind> = [H] extends [
  never,
]
  ? never
  : [K] extends [never]
    ? never
    : H[K];

/**
 * 指定した駒種を 1 枚以上持っているかを判定する。
 */
export type HasInHand<H extends Hand, K extends HandKind> = [H] extends [never]
  ? false
  : [K] extends [never]
    ? false
    : IsPositive<H[K]>;

/**
 * 指定した駒種の持ち駒枚数を設定する（正規化済みの Hand を返す）。
 * 引数が never・Union 駒種・不正な数値の場合は never。
 */
export type SetHandCount<
  H extends Hand,
  K extends HandKind,
  N extends number,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<K> extends true
      ? never
      : IsNonNegativeInteger<N> extends true
        ? {
              P: K extends "P" ? N : H["P"];
              L: K extends "L" ? N : H["L"];
              N: K extends "N" ? N : H["N"];
              S: K extends "S" ? N : H["S"];
              G: K extends "G" ? N : H["G"];
              B: K extends "B" ? N : H["B"];
              R: K extends "R" ? N : H["R"];
            } extends infer R
          ? { [P in keyof R]: R[P] }
          : never
        : never;

/**
 * 持ち駒に指定駒種を追加する。
 */
export type AddToHand<
  H extends Hand,
  K extends HandKind,
  Count extends number = 1,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<K> extends true
      ? never
      : Add<H[K], Count> extends infer Next extends number
        ? [Next] extends [never]
          ? never
          : SetHandCount<H, K, Next>
        : never;

/**
 * 持ち駒から指定駒種を減らす。所持数が不足している場合は never。
 */
export type RemoveFromHand<
  H extends Hand,
  K extends HandKind,
  Count extends number = 1,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<K> extends true
      ? never
      : Sub<H[K], Count> extends infer Next extends number
        ? [Next] extends [never]
          ? never
          : SetHandCount<H, K, Next>
        : never;

/**
 * 盤上で捕獲した駒を成り解除して持ち駒に加える。玉・never・Union の場合は never。
 */
export type CaptureToHand<H extends Hand, Captured extends Piece> = [
  H,
] extends [never]
  ? never
  : [Captured] extends [never]
    ? never
    : IsUnion<Captured> extends true
      ? never
      : ToHandKind<Captured> extends infer K extends HandKind
        ? [K] extends [never]
          ? never
          : AddToHand<H, K, 1>
        : never;

/**
 * 1 枚以上所持している駒種を Union として取得する。
 */
export type AvailableHandKinds<H extends Hand> = [H] extends [never]
  ? never
  : {
      [K in HandKind]: IsPositive<H[K]> extends true ? K : never;
    }[HandKind];

/**
 * 持ち駒の合計枚数を計算する。
 */
export type TotalHandCount<H extends Hand> = [H] extends [never]
  ? never
  : Sum<[H["P"], H["L"], H["N"], H["S"], H["G"], H["B"], H["R"]]>;
