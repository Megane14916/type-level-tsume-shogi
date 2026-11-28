import type {
  Add,
  IsNonNegativeInteger,
  IsPositive,
  Sub,
  Sum,
} from "../core/arithmetic";
import type { All } from "../core/boolean";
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

/**
 * 正規化前の部分持ち駒入力（`Partial<Hand>`）が構造的に妥当な単一オブジェクトであるかを検証する。
 * - `never` および持ち駒自体の Union を拒否
 * - `HandKind` 以外の不正なキー（例: `"K"`, `"+P"` 等）を拒否
 * - `never` 値、省略可能な枚数プロパティ（`number | undefined`）、負数・小数・Union・広い `number` を拒否
 * - 不足キーの省略および明示的な `undefined` のみのキーは許容（正規化時に 0 埋め）
 */
export type IsValidPartialHandInput<H extends Partial<Hand>> = [H] extends [
  never,
]
  ? false
  : IsUnion<H> extends true
    ? false
    : [
          {
            [K in keyof H]-?: K extends HandKind
              ? [H[K]] extends [never]
                ? "invalid"
                : [H[K]] extends [undefined]
                  ? never
                  : [H[K]] extends [number]
                    ? IsNonNegativeInteger<H[K]> extends true
                      ? never
                      : "invalid"
                    : "invalid"
              : "invalid";
          }[keyof H],
        ] extends [never]
      ? true
      : false;

/**
 * フル持ち駒型（`Hand`）が構造的に妥当な単一オブジェクトであるかを検証する。
 * - `never`、Union、`HandKind` 以外の余分なキーを拒否
 * - 全 7 駒種が具体的な単一の非負整数リテラルであることを検証
 */
export type IsValidHandInput<H extends Hand> = [H] extends [never]
  ? false
  : IsUnion<H> extends true
    ? false
    : [Exclude<keyof H, HandKind>] extends [never]
      ? All<
          [
            IsNonNegativeInteger<H["P"]>,
            IsNonNegativeInteger<H["L"]>,
            IsNonNegativeInteger<H["N"]>,
            IsNonNegativeInteger<H["S"]>,
            IsNonNegativeInteger<H["G"]>,
            IsNonNegativeInteger<H["B"]>,
            IsNonNegativeInteger<H["R"]>,
          ]
        >
      : false;

type ResolveHandCountUnchecked<
  H extends Partial<Hand>,
  K extends HandKind,
> = K extends keyof H
  ? [H[K]] extends [undefined]
    ? 0
    : Exclude<H[K], undefined>
  : 0;

/**
 * 構造検証済みの部分持ち駒を不足キー 0 埋めで正規化する内部ヘルパー。
 * 末尾の再マップによりエイリアス情報を剥がし、`Equal` での厳密一致を保証する。
 */
export type NormalizeHandUnchecked<H extends Partial<Hand>> = {
  P: ResolveHandCountUnchecked<H, "P">;
  L: ResolveHandCountUnchecked<H, "L">;
  N: ResolveHandCountUnchecked<H, "N">;
  S: ResolveHandCountUnchecked<H, "S">;
  G: ResolveHandCountUnchecked<H, "G">;
  B: ResolveHandCountUnchecked<H, "B">;
  R: ResolveHandCountUnchecked<H, "R">;
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

/**
 * 外部入力の部分持ち駒定義を構造検証した上で、不足キー 0 埋めで正規化する。
 * 不正な入力（Union 持ち駒、不正駒種キー、省略可能な枚数、`never`、負数、広い `number` 等）を
 * 黙って変換せず `never` を返す。
 */
export type NormalizeHand<H extends Partial<Hand>> =
  IsValidPartialHandInput<H> extends true ? NormalizeHandUnchecked<H> : never;

/**
 * 指定した駒種の持ち駒枚数を取得する（単一持ち駒・単一駒種契約）。
 */
export type GetHandCount<H extends Hand, K extends HandKind> = [H] extends [
  never,
]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<H> extends true
      ? never
      : IsUnion<K> extends true
        ? never
        : H[K];

/**
 * 指定した駒種を 1 枚以上持っているかを判定する（単一持ち駒・単一駒種契約）。
 */
export type HasInHand<H extends Hand, K extends HandKind> = [H] extends [never]
  ? false
  : [K] extends [never]
    ? false
    : IsUnion<H> extends true
      ? false
      : IsUnion<K> extends true
        ? false
        : IsPositive<H[K]>;

/**
 * 検証済み単一持ち駒の指定駒種枚数を設定する低コスト内部操作（正規化済みの `Hand` を返す）。
 * 引数が `never`・Union（持ち駒・駒種）・不正な数値の場合は `never`。
 */
export type SetHandCount<
  H extends Hand,
  K extends HandKind,
  N extends number,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<H> extends true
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
 * 検証済み単一持ち駒に指定駒種を追加する低コスト内部操作。
 */
export type AddToHand<
  H extends Hand,
  K extends HandKind,
  Count extends number = 1,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<H> extends true
      ? never
      : IsUnion<K> extends true
        ? never
        : Add<H[K], Count> extends infer Next extends number
          ? [Next] extends [never]
            ? never
            : SetHandCount<H, K, Next>
          : never;

/**
 * 検証済み単一持ち駒から指定駒種を減らす低コスト内部操作。所持数が不足している場合は `never`。
 */
export type RemoveFromHand<
  H extends Hand,
  K extends HandKind,
  Count extends number = 1,
> = [H] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<H> extends true
      ? never
      : IsUnion<K> extends true
        ? never
        : Sub<H[K], Count> extends infer Next extends number
          ? [Next] extends [never]
            ? never
            : SetHandCount<H, K, Next>
          : never;

/**
 * 盤上で捕獲した駒を成り解除して単一持ち駒に加える低コスト内部操作。玉・`never`・Union の場合は `never`。
 */
export type CaptureToHand<H extends Hand, Captured extends Piece> = [
  H,
] extends [never]
  ? never
  : [Captured] extends [never]
    ? never
    : IsUnion<H> extends true
      ? never
      : IsUnion<Captured> extends true
        ? never
        : ToHandKind<Captured> extends infer K extends HandKind
          ? [K] extends [never]
            ? never
            : AddToHand<H, K, 1>
          : never;

/**
 * 1 枚以上所持している駒種を Union として取得する（単一持ち駒契約）。
 */
export type AvailableHandKinds<H extends Hand> = [H] extends [never]
  ? never
  : IsUnion<H> extends true
    ? never
    : {
        [K in HandKind]: IsPositive<H[K]> extends true ? K : never;
      }[HandKind];

/**
 * 持ち駒の合計枚数を計算する（単一持ち駒契約）。
 */
export type TotalHandCount<H extends Hand> = [H] extends [never]
  ? never
  : IsUnion<H> extends true
    ? never
    : Sum<[H["P"], H["L"], H["N"], H["S"], H["G"], H["B"], H["R"]]>;
