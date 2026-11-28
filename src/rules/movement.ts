import type {
  CoordDelta,
  DirDown,
  DirDownLeft,
  DirDownRight,
  DirLeft,
  DirRight,
  DirUp,
  DirUpLeft,
  DirUpRight,
  Direction,
  OffsetSquare,
  Square,
  StepSquare,
} from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board } from "../position/board";
import type {
  Piece,
  PieceKind,
  PieceKindOf,
  PieceSide,
  Side,
} from "../position/piece";

type OrthogonalDirs = DirUp | DirDown | DirLeft | DirRight;
type DiagonalDirs = DirUpLeft | DirUpRight | DirDownLeft | DirDownRight;
type AllDirs = OrthogonalDirs | DiagonalDirs;

type StepOffset = readonly [CoordDelta, CoordDelta];

/**
 * 駒の1ステップ（非飛び利き）移動オフセット集合。
 * dRank: -1 が先手前方（a段側）、+1 が後手前方（i段側）。
 */
type PieceStepOffsets<S extends Side, K extends PieceKind> = S extends "b"
  ? K extends "P"
    ? readonly [0, -1]
    : K extends "N"
      ? readonly [-1, -2] | readonly [1, -2]
      : K extends "S"
        ?
            | readonly [0, -1]
            | readonly [-1, -1]
            | readonly [1, -1]
            | readonly [-1, 1]
            | readonly [1, 1]
        : K extends "G" | "+P" | "+L" | "+N" | "+S"
          ?
              | readonly [0, -1]
              | readonly [-1, -1]
              | readonly [1, -1]
              | readonly [-1, 0]
              | readonly [1, 0]
              | readonly [0, 1]
          : K extends "K"
            ? AllDirs
            : K extends "+B"
              ? OrthogonalDirs
              : K extends "+R"
                ? DiagonalDirs
                : never
  : K extends "P"
    ? readonly [0, 1]
    : K extends "N"
      ? readonly [-1, 2] | readonly [1, 2]
      : K extends "S"
        ?
            | readonly [0, 1]
            | readonly [-1, 1]
            | readonly [1, 1]
            | readonly [-1, -1]
            | readonly [1, -1]
        : K extends "G" | "+P" | "+L" | "+N" | "+S"
          ?
              | readonly [0, 1]
              | readonly [-1, 1]
              | readonly [1, 1]
              | readonly [-1, 0]
              | readonly [1, 0]
              | readonly [0, -1]
          : K extends "K"
            ? AllDirs
            : K extends "+B"
              ? OrthogonalDirs
              : K extends "+R"
                ? DiagonalDirs
                : never;

/**
 * 駒の飛び利き（直線移動）方向集合。
 */
type PieceRayDirs<S extends Side, K extends PieceKind> = K extends "L"
  ? S extends "b"
    ? DirUp
    : DirDown
  : K extends "B" | "+B"
    ? DiagonalDirs
    : K extends "R" | "+R"
      ? OrthogonalDirs
      : never;

type ApplyStepOffsets<From extends Square, Offsets extends StepOffset> =
  Offsets extends readonly [
    infer DF extends CoordDelta,
    infer DR extends CoordDelta,
  ]
    ? OffsetSquare<From, DF, DR>
    : never;

/**
 * 指定マスから指定方向へ飛び利きを伸ばし、到達可能なすべてのマス（最初にぶつかる駒のマスを含む）を Union で返す。
 */
type RayReachableSquares<
  B extends Board,
  Curr extends Square,
  Dir extends Direction,
  Acc extends Square = never,
> = StepSquare<Curr, Dir> extends infer Next extends Square
  ? [Next] extends [never]
    ? Acc
    : Next extends keyof B
      ? [B[Next]] extends [never]
        ? RayReachableSquares<B, Next, Dir, Acc | Next>
        : [B[Next]] extends [Piece]
          ? Acc | Next
          : RayReachableSquares<B, Next, Dir, Acc | Next>
      : RayReachableSquares<B, Next, Dir, Acc | Next>
  : Acc;

type ApplyRayDirs<
  B extends Board,
  From extends Square,
  Dirs extends Direction,
> = Dirs extends Direction ? RayReachableSquares<B, From, Dirs> : never;

/**
 * 単一盤面上で、指定マス `From` にある駒 `P` が利きを及ぼしているすべてのマスを Union で返す。
 * 味方・敵の駒が存在するマスも利き先として含む（飛び駒はその駒で遮蔽され奥へ進めない）。
 */
export type PieceAttacksFrom<
  B extends Board,
  From extends Square,
  P extends Piece,
> = [B] extends [never]
  ? never
  : [From] extends [never]
    ? never
    : [P] extends [never]
      ? never
      : IsUnion<B> extends true
        ? never
        : IsUnion<From> extends true
          ? never
          : IsUnion<P> extends true
            ? never
            : PieceSide<P> extends infer S extends Side
              ? PieceKindOf<P> extends infer K extends PieceKind
                ?
                    | ApplyStepOffsets<From, PieceStepOffsets<S, K>>
                    | ApplyRayDirs<B, From, PieceRayDirs<S, K>>
                : never
              : never;

type FilterDestinationSquares<
  B extends Board,
  S extends Side,
  Targets extends Square,
> = Targets extends Square
  ? Targets extends keyof B
    ? [B[Targets]] extends [never]
      ? Targets
      : [B[Targets]] extends [Piece]
        ? [PieceSide<B[Targets]>] extends [S]
          ? never
          : [PieceKindOf<B[Targets]>] extends ["K"]
            ? never
            : Targets
        : Targets
    : Targets
  : never;

/**
 * 単一盤面上で、指定マス `From` にある駒 `P` の移動先候補マスを Union で返す。
 * 味方の駒があるマスおよび敵玉のマス（玉の捕獲禁止）は除外する。
 */
export type PieceDestinationsFrom<
  B extends Board,
  From extends Square,
  P extends Piece,
> = PieceAttacksFrom<B, From, P> extends infer Targets extends Square
  ? [Targets] extends [never]
    ? never
    : FilterDestinationSquares<B, PieceSide<P>, Targets>
  : never;

/**
 * 単一盤面上の指定マス `From` に配置されている駒の移動先候補マスを取得する。
 * 空きマスや不正引数の場合は `never`。
 */
export type SquareDestinations<B extends Board, From extends Square> = [
  B,
] extends [never]
  ? never
  : [From] extends [never]
    ? never
    : IsUnion<B> extends true
      ? never
      : IsUnion<From> extends true
        ? never
        : From extends keyof B
          ? [B[From]] extends [never]
            ? never
            : [B[From]] extends [Piece]
              ? PieceDestinationsFrom<B, From, B[From]>
              : never
          : never;
