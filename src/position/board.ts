import type { Square } from "../core/coordinate";
import type { Equal } from "../core/types";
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
 * - undefined / never なキーを除去
 * - Intersection Types を単一のオブジェクト型に平坦化
 */
export type NormalizeBoard<B extends Board> = {
  [K in keyof B as K extends Square
    ? [B[K]] extends [undefined]
      ? never
      : [Exclude<B[K], undefined>] extends [never]
        ? never
        : [Exclude<B[K], undefined>] extends [Piece]
          ? K
          : never
    : never]-?: Exclude<B[K], undefined>;
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

/**
 * 指定マスの駒を取得する。空きマスの場合は undefined。
 */
export type GetPiece<B extends Board, S extends Square> = S extends keyof B
  ? B[S] extends Piece
    ? B[S]
    : undefined
  : undefined;

/**
 * 指定マスが空きマスであるかを判定する。
 */
export type IsEmptySquare<B extends Board, S extends Square> = [
  GetPiece<B, S>,
] extends [undefined]
  ? true
  : false;

/**
 * 指定マスに駒が存在するかを判定する。
 */
export type IsOccupiedSquare<B extends Board, S extends Square> = [
  GetPiece<B, S>,
] extends [undefined]
  ? false
  : true;

/**
 * 指定マスに駒を配置する（既に駒があれば上書き、正規化済みの盤面を返す）。
 */
export type PutPiece<B extends Board, S extends Square, P extends Piece> = {
  [K in keyof B | S as K extends S
    ? K
    : K extends Square
      ? K extends keyof B
        ? [B[K]] extends [undefined]
          ? never
          : K
        : never
      : never]-?: K extends S
    ? P
    : K extends keyof B
      ? Exclude<B[K], undefined>
      : never;
};

/**
 * 指定マスの駒を取り除く（正規化済みの盤面を返す）。
 */
export type RemovePiece<B extends Board, S extends Square> = {
  [K in keyof B as K extends S
    ? never
    : K extends Square
      ? [B[K]] extends [undefined]
        ? never
        : K
      : never]-?: Exclude<B[K], undefined>;
};

/**
 * 盤上の駒を From から To へ移動する。
 * - From が空、または From と To が同一マスの場合は never
 * - Promote が true で成れない駒の場合は never
 */
export type MovePiece<
  B extends Board,
  From extends Square,
  To extends Square,
  Promote extends boolean = false,
> = Equal<From, To> extends true
  ? never
  : GetPiece<B, From> extends infer P extends Piece
    ? [Promote] extends [true]
      ? PromotePiece<P> extends infer Promoted extends Piece
        ? [Promoted] extends [never]
          ? never
          : PutPiece<RemovePiece<B, From>, To, Promoted>
        : never
      : [Promote] extends [false]
        ? PutPiece<RemovePiece<B, From>, To, P>
        : never
    : never;

/**
 * 指定した手番の玉が存在するマスを取得する。
 * 存在しない場合は never、複数ある場合はマスの Union を返す。
 */
export type FindKing<B extends Board, S extends Side> = {
  [K in keyof B]: K extends Square
    ? [Exclude<B[K], undefined>] extends [never]
      ? never
      : [Exclude<B[K], undefined>] extends [`${S}K`]
        ? K
        : never
    : never;
}[keyof B];

/**
 * 指定した駒 P が配置されているすべてのマスを Union として取得する。
 */
export type FindPieces<B extends Board, P extends Piece> = {
  [K in keyof B]: K extends Square
    ? [Exclude<B[K], undefined>] extends [never]
      ? never
      : [Exclude<B[K], undefined>] extends [P]
        ? K
        : never
    : never;
}[keyof B];

/**
 * 指定した手番の駒が配置されているすべてのマスを Union として取得する。
 */
export type FindSideSquares<B extends Board, S extends Side> = {
  [K in keyof B]: K extends Square
    ? Exclude<B[K], undefined> extends infer P extends Piece
      ? [P] extends [never]
        ? never
        : [PieceSide<P>] extends [S]
          ? K
          : never
      : never
    : never;
}[keyof B];

/**
 * 駒が存在するすべてのマスを Union として取得する。
 */
export type OccupiedSquares<B extends Board> = {
  [K in keyof B]: K extends Square
    ? [Exclude<B[K], undefined>] extends [never]
      ? never
      : K
    : never;
}[keyof B];
