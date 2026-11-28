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
 * 盤面型を正規化する。
 * - never 盤面は never を伝播
 * - undefined / never なキーを除去
 * - Intersection Types およびエイリアス情報を単一の匿名オブジェクト型に正規化
 */
export type NormalizeBoard<B extends Board> = [B] extends [never]
  ? never
  : {
        [K in keyof B as K extends Square
          ? [B[K]] extends [never]
            ? never
            : [B[K]] extends [undefined]
              ? never
              : [Exclude<B[K], undefined>] extends [Piece]
                ? K
                : never
          : never]-?: Exclude<B[K], undefined>;
      } extends infer R
    ? { [K in keyof R]: R[K] }
    : never;

/**
 * 指定マスの駒を取得する。空きマスの場合は undefined。B または S が never の場合は never。
 */
export type GetPiece<B extends Board, S extends Square> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : S extends keyof B
      ? [B[S]] extends [never]
        ? undefined
        : [B[S]] extends [Piece]
          ? B[S]
          : undefined
      : undefined;

/**
 * 指定マスが空きマスであるかを判定する。盤外（never）は false。
 */
export type IsEmptySquare<B extends Board, S extends Square> = [B] extends [
  never,
]
  ? false
  : [S] extends [never]
    ? false
    : [GetPiece<B, S>] extends [undefined]
      ? true
      : false;

/**
 * 指定マスに駒が存在するかを判定する。盤外（never）は false。
 */
export type IsOccupiedSquare<B extends Board, S extends Square> = [B] extends [
  never,
]
  ? false
  : [S] extends [never]
    ? false
    : [GetPiece<B, S>] extends [Piece]
      ? true
      : false;

/**
 * 指定マスに駒を配置する（既に駒があれば上書き、正規化済みの盤面を返す）。
 * 引数が never や Union（マス・駒）の場合は never。
 */
export type PutPiece<B extends Board, S extends Square, P extends Piece> = [
  B,
] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : [P] extends [never]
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
 * 指定マスの駒を取り除く（正規化済みの盤面を返す）。B または S が never の場合は never。
 */
export type RemovePiece<B extends Board, S extends Square> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : {
          [K in keyof B as K extends S
            ? never
            : K extends Square
              ? [B[K]] extends [never]
                ? never
                : [B[K]] extends [undefined]
                  ? never
                  : K
              : never]-?: Exclude<B[K], undefined>;
        } extends infer R
      ? { [K in keyof R]: R[K] }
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
 * 盤上の駒を From から To へ 1 パスで移動する。
 * - 引数が never、From/To が Union または同一マス、From が空の場合は never
 * - Promote が true で成れない駒、または Promote が広い boolean の場合は never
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
        : IsUnion<From> extends true
          ? never
          : IsUnion<To> extends true
            ? never
            : Equal<From, To> extends true
              ? never
              : GetPiece<B, From> extends infer P
                ? [P] extends [never]
                  ? never
                  : [P] extends [Piece]
                    ? [Promote] extends [true]
                      ? PromotePiece<P> extends infer Promoted
                        ? [Promoted] extends [never]
                          ? never
                          : [Promoted] extends [Piece]
                            ? MovePieceApply<B, From, To, Promoted>
                            : never
                        : never
                      : [Promote] extends [false]
                        ? MovePieceApply<B, From, To, P>
                        : never
                    : never
                : never;

/**
 * 指定した手番の玉が存在するマスを取得する。
 * 存在しない場合は never、複数ある場合はマスの Union を返す。
 */
export type FindKing<B extends Board, S extends Side> = [B] extends [never]
  ? never
  : [S] extends [never]
    ? never
    : {
        [K in keyof B]: K extends Square
          ? [B[K]] extends [never]
            ? never
            : [B[K]] extends [`${S}K`]
              ? K
              : never
          : never;
      }[keyof B];

/**
 * 指定した駒 P が配置されているすべてのマスを Union として取得する。
 */
export type FindPieces<B extends Board, P extends Piece> = [B] extends [never]
  ? never
  : [P] extends [never]
    ? never
    : {
        [K in keyof B]: K extends Square
          ? [B[K]] extends [never]
            ? never
            : [B[K]] extends [P]
              ? K
              : never
          : never;
      }[keyof B];

/**
 * 指定した手番の駒が配置されているすべてのマスを Union として取得する。
 */
export type FindSideSquares<B extends Board, S extends Side> = [B] extends [
  never,
]
  ? never
  : [S] extends [never]
    ? never
    : {
        [K in keyof B]: K extends Square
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
 * 駒が存在するすべてのマスを Union として取得する。
 */
export type OccupiedSquares<B extends Board> = [B] extends [never]
  ? never
  : {
      [K in keyof B]: K extends Square
        ? [B[K]] extends [never]
          ? never
          : [B[K]] extends [Piece]
            ? K
            : never
        : never;
    }[keyof B];
