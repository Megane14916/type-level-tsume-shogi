import type { Square } from "../core/coordinate";
import type { Equal, IsUnion } from "../core/types";
import type { Piece, PieceSide, PromotePiece, Side } from "./piece";

/**
 * 盤面表現。空きマスはキーを省略する。
 */
export type Board = Partial<Record<Square, Piece>>;

/**
 * 空の盤面。
 */
export type EmptyBoard = {};

/**
 * 正規化前の盤面入力が構造的に妥当な単一盤面であるかを検証する。
 * - `never` および盤面自体の Union（包含関係・相互代入関係を含む）を拒否
 * - `Square` 以外の不正な座標キーを拒否
 * - `never` 値、省略可能な駒プロパティ（`Piece | undefined`）、Union 駒を拒否
 * - 空きマスのキー省略および明示的な `undefined` のみのキーは許容
 */
export type IsValidBoardInput<B extends Board> = [B] extends [never]
  ? false
  : IsUnion<B> extends true
    ? false
    : [
          {
            [K in keyof B]-?: K extends Square
              ? [B[K]] extends [never]
                ? "invalid"
                : [B[K]] extends [undefined]
                  ? never
                  : [B[K]] extends [Piece]
                    ? IsUnion<B[K]> extends true
                      ? "invalid"
                      : never
                    : "invalid"
              : "invalid";
          }[keyof B],
        ] extends [never]
      ? true
      : false;

/**
 * 構造検証済みの盤面を正規化する内部ヘルパー。
 * - 明示的な `undefined` キーを除去
 * - Intersection Types およびエイリアス情報を単一の匿名オブジェクト型に正規化
 */
export type NormalizeBoardUnchecked<B extends Board> = {
  -readonly [K in keyof B as K extends Square
    ? [B[K]] extends [undefined]
      ? never
      : K
    : never]-?: Exclude<B[K], undefined>;
} extends infer R
  ? { -readonly [K in keyof R]: R[K] }
  : never;

/**
 * 外部入力の盤面型を構造検証した上で正規化する。
 * 不正な入力（Union 盤面、不正座標キー、省略可能な駒、`never` 値、Union 駒など）を
 * 黙って削除・変換せず `never` を返す。
 */
export type NormalizeBoard<B extends Board> =
  IsValidBoardInput<B> extends true ? NormalizeBoardUnchecked<B> : never;

/**
 * 指定マスの駒を取得する（単一盤面・単一マス契約）。
 * 空きマスの場合は `undefined`。引数が `never` または Union の場合は `never`。
 */
export type GetPiece<B extends Board, S extends Square> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : IsUnion<S> extends true
        ? never
        : S extends keyof B
          ? [B[S]] extends [never]
            ? undefined
            : [B[S]] extends [Piece]
              ? B[S]
              : undefined
          : undefined;

/**
 * 指定マスが空きマスであるかを判定する（単一盤面・単一マス契約）。
 * 盤外（`never`）または Union 引数の場合は `false`。
 */
export type IsEmptySquare<B extends Board, S extends Square> = [B] extends [
  never,
]
  ? false
  : [S] extends [never]
    ? false
    : IsUnion<B> extends true
      ? false
      : IsUnion<S> extends true
        ? false
        : [GetPiece<B, S>] extends [undefined]
          ? true
          : false;

/**
 * 指定マスに駒が存在するかを判定する（単一盤面・単一マス契約）。
 * 盤外（`never`）または Union 引数の場合は `false`。
 */
export type IsOccupiedSquare<B extends Board, S extends Square> = [B] extends [
  never,
]
  ? false
  : [S] extends [never]
    ? false
    : IsUnion<B> extends true
      ? false
      : IsUnion<S> extends true
        ? false
        : [GetPiece<B, S>] extends [Piece]
          ? true
          : false;

/**
 * 検証済み単一盤面の指定マスに駒を配置する低コスト内部操作（既に駒があれば上書き）。
 * 引数が `never` または Union（盤面・マス・駒）の場合は `never`。
 */
export type PutPiece<B extends Board, S extends Square, P extends Piece> = [
  B,
] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : [P] extends [never]
      ? never
      : IsUnion<B> extends true
        ? never
        : IsUnion<S> extends true
          ? never
          : IsUnion<P> extends true
            ? never
            : {
                  [K in keyof B | S as K extends S
                    ? K
                    : K extends Square
                      ? K extends keyof B
                        ? [B[K]] extends [never]
                          ? never
                          : [B[K]] extends [undefined]
                            ? never
                            : K
                        : never
                      : never]-?: K extends S
                    ? P
                    : K extends keyof B
                      ? Exclude<B[K], undefined>
                      : never;
                } extends infer R
              ? { [K in keyof R]: R[K] }
              : never;

/**
 * 検証済み単一盤面の指定マスの駒を取り除く低コスト内部操作。
 * 引数が `never` または Union（盤面・マス）の場合は `never`。
 */
export type RemovePiece<B extends Board, S extends Square> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : IsUnion<S> extends true
        ? never
        : {
              -readonly [K in keyof B as K extends S
                ? never
                : K extends Square
                  ? [B[K]] extends [never]
                    ? never
                    : [B[K]] extends [undefined]
                      ? never
                      : K
                  : never]-?: Exclude<B[K], undefined>;
            } extends infer R
          ? { -readonly [K in keyof R]: R[K] }
          : never;

type MovePieceApply<
  B extends Board,
  From extends Square,
  To extends Square,
  FinalPiece extends Piece,
> = {
  [K in keyof B | To as K extends To
    ? K
    : K extends From
      ? never
      : K extends Square
        ? K extends keyof B
          ? [B[K]] extends [never]
            ? never
            : [B[K]] extends [undefined]
              ? never
              : K
          : never
        : never]-?: K extends To
    ? FinalPiece
    : K extends keyof B
      ? Exclude<B[K], undefined>
      : never;
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

/**
 * 検証済み単一盤面上の駒を `From` から `To` へ 1 パスで移動する低コスト内部操作。
 * - 引数が `never`、盤面・`From`・`To` が Union、同一マス、`From` が空の場合は `never`
 * - `Promote` が `true` で成れない駒、または `Promote` が広い `boolean` の場合は `never`
 */
export type MovePiece<
  B extends Board,
  From extends Square,
  To extends Square,
  Promote extends boolean = false,
> = [B] extends [never]
  ? never
  : [From] extends [never]
    ? never
    : [To] extends [never]
      ? never
      : [Promote] extends [never]
        ? never
        : IsUnion<B> extends true
          ? never
          : IsUnion<From> extends true
            ? never
            : IsUnion<To> extends true
              ? never
              : Equal<From, To> extends true
                ? never
                : From extends keyof B
                  ? [B[From]] extends [never]
                    ? never
                    : [B[From]] extends [Piece]
                      ? [Promote] extends [true]
                        ? PromotePiece<B[From]> extends infer Promoted
                          ? [Promoted] extends [never]
                            ? never
                            : [Promoted] extends [Piece]
                              ? MovePieceApply<B, From, To, Promoted>
                              : never
                          : never
                        : [Promote] extends [false]
                          ? MovePieceApply<B, From, To, B[From]>
                          : never
                      : never
                  : never;

/**
 * 指定した手番の玉が存在するマスを取得する（単一盤面契約）。
 * 存在しない場合・Union 盤面の場合は `never`、複数ある場合はマスの Union を返す。
 */
export type FindKing<B extends Board, S extends Side> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : {
          [K in keyof B]-?: K extends Square
            ? [B[K]] extends [never]
              ? never
              : [B[K]] extends [`${S}K`]
                ? K
                : never
            : never;
        }[keyof B];

/**
 * 指定した駒 `P` が配置されているすべてのマスを Union として取得する（単一盤面契約）。
 */
export type FindPieces<B extends Board, P extends Piece> = [B] extends [never]
  ? never
  : [P] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : {
          [K in keyof B]-?: K extends Square
            ? [B[K]] extends [never]
              ? never
              : [B[K]] extends [P]
                ? K
                : never
            : never;
        }[keyof B];

/**
 * 指定した手番の駒が配置されているすべてのマスを Union として取得する（単一盤面契約）。
 */
export type FindSideSquares<B extends Board, S extends Side> = [B] extends [
  never,
]
  ? never
  : [S] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : {
          [K in keyof B]-?: K extends Square
            ? [B[K]] extends [never]
              ? never
              : [B[K]] extends [Piece]
                ? [PieceSide<B[K]>] extends [S]
                  ? K
                  : never
                : never
            : never;
        }[keyof B];

/**
 * 駒が存在するすべてのマスを Union として取得する（単一盤面契約）。
 */
export type OccupiedSquares<B extends Board> = [B] extends [never]
  ? never
  : IsUnion<B> extends true
    ? never
    : {
        [K in keyof B]-?: K extends Square
          ? [B[K]] extends [never]
            ? never
            : [B[K]] extends [Piece]
              ? K
              : never
          : never;
      }[keyof B];
