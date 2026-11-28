import type { Square, SquaresBetween } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type {
  Board,
  FindKing,
  FindSideSquares,
  MovePiece,
  OccupiedSquares,
} from "../position/board";
import type { AvailableHandKinds } from "../position/hand";
import type { HandKind, Piece, PieceSide, Side } from "../position/piece";
import type { BoardMove, DropMove, Move, Position } from "../position/position";
import type {
  CheckingSquaresUnchecked,
  IsInCheckUnchecked,
} from "./check";
import type {
  CanLegalDrop,
  IsDoublePawnDrop,
  IsDropPawnMate,
  IsImmobileDrop,
} from "./drop";
import type { PieceDestinationsFrom } from "./movement";
import type { PromotionOptions } from "./promotion";

type BuildBoardMovesForPiece<
  B extends Board,
  From extends Square,
  P extends Piece,
> = PieceDestinationsFrom<B, From, P> extends infer To extends Square
  ? To extends Square
    ? PromotionOptions<P, From, To> extends infer Prom extends boolean
      ? Prom extends boolean
        ? {
            kind: "move";
            from: From;
            to: To;
            promote: Prom;
          }
        : never
      : never
    : never
  : never;

type GeneratePseudoLegalBoardMovesUnchecked<
  B extends Board,
  Turn extends Side,
> = FindSideSquares<B, Turn> extends infer From extends Square
  ? From extends Square
    ? From extends keyof B
      ? [B[From]] extends [Piece]
        ? BuildBoardMovesForPiece<B, From, B[From]>
        : never
      : never
    : never
  : never;

type BuildDropMovesForKindOnSquares<
  B extends Board,
  Turn extends Side,
  K extends HandKind,
  EmptySqs extends Square,
> = EmptySqs extends Square
  ? IsImmobileDrop<Turn, K, EmptySqs> extends true
    ? never
    : [K] extends ["P"]
      ? IsDoublePawnDrop<B, Turn, EmptySqs> extends true
        ? never
        : {
            kind: "drop";
            piece: K;
            to: EmptySqs;
          }
      : {
          kind: "drop";
          piece: K;
          to: EmptySqs;
        }
  : never;

type GeneratePseudoLegalDropMovesUnchecked<
  P extends Position,
  CandidateSqs extends Square = Exclude<Square, OccupiedSquares<P["board"]>>,
> = AvailableHandKinds<P["hands"][P["turn"]]> extends infer K extends HandKind
  ? K extends HandKind
    ? BuildDropMovesForKindOnSquares<P["board"], P["turn"], K, CandidateSqs>
    : never
  : never;

/**
 * 単一局面における盤上移動の疑似合法手を Union で生成する（玉捕獲は除外、自玉放置は未除外）。
 */
export type GeneratePseudoLegalBoardMoves<P extends Position> = [P] extends [
  never,
]
  ? never
  : IsUnion<P> extends true
    ? never
    : IsUnion<P["board"]> extends true
      ? never
      : IsUnion<P["turn"]> extends true
        ? never
        : GeneratePseudoLegalBoardMovesUnchecked<P["board"], P["turn"]>;

/**
 * 単一局面における駒打ちの疑似合法手を Union で生成する（二歩・行き所のない駒は除外、自玉放置・打ち歩詰めは未除外）。
 */
export type GeneratePseudoLegalDropMoves<P extends Position> = [P] extends [
  never,
]
  ? never
  : IsUnion<P> extends true
    ? never
    : IsUnion<P["board"]> extends true
      ? never
      : IsUnion<P["hands"]> extends true
        ? never
        : IsUnion<P["turn"]> extends true
          ? never
          : GeneratePseudoLegalDropMovesUnchecked<P>;

/**
 * 単一局面におけるすべての疑似合法手を Union で生成する。
 */
export type GeneratePseudoLegalMoves<P extends Position> =
  | GeneratePseudoLegalBoardMoves<P>
  | GeneratePseudoLegalDropMoves<P>;

type FilterLegalBoardMoves<
  B extends Board,
  Turn extends Side,
  Moves extends BoardMove,
> = Moves extends BoardMove
  ? MovePiece<
      B,
      Moves["from"],
      Moves["to"],
      Moves["promote"]
    > extends infer NextBoard extends Board
    ? [NextBoard] extends [never]
      ? never
      : IsInCheckUnchecked<NextBoard, Turn> extends true
        ? never
        : Moves
    : never
  : never;

type FilterDropPawnMate<
  B extends Board,
  Turn extends Side,
  Moves extends DropMove,
> = Moves extends DropMove
  ? [Moves["piece"]] extends ["P"]
    ? IsDropPawnMate<B, Turn, Moves["to"]> extends true
      ? never
      : Moves
    : Moves
  : never;

/**
 * 王手を受けているときに合駒で王手を遮断できる空きマス集合を計算する。
 * - 両王手または隣接王手（経路マスなし）の場合は `never`
 * - 単一の飛び駒王手の場合は王手駒と玉の間にある空きマスのみ
 */
type DropCandidateSquares<P extends Position> =
  CheckingSquaresUnchecked<P["board"], P["turn"]> extends infer Checkers
    ? [Checkers] extends [never]
      ? // 王手を受けていない（または自玉なし）：任意の空きマスに打っても自玉が王手になることはない
        Exclude<Square, OccupiedSquares<P["board"]>>
      : IsUnion<Checkers> extends true
        ? // 両王手：駒打ちでは絶対に防げない
          never
        : Checkers extends Square
          ? FindKing<P["board"], P["turn"]> extends infer KingSq extends Square
            ? SquaresBetween<KingSq, Checkers> extends infer Between extends readonly Square[]
              ? [Between] extends [never]
                ? never
                : Between[number]
              : never
            : never
          : never
    : never;

/**
 * 単一局面における合法な盤上移動を Union で生成する。
 */
export type GenerateLegalBoardMoves<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : IsUnion<P["board"]> extends true
      ? never
      : IsUnion<P["turn"]> extends true
        ? never
        : FilterLegalBoardMoves<
            P["board"],
            P["turn"],
            GeneratePseudoLegalBoardMovesUnchecked<P["board"], P["turn"]>
          >;

/**
 * 単一局面における合法な駒打ちを Union で生成する（二歩・行き所のない駒・自玉放置・打ち歩詰めをすべて除外）。
 */
export type GenerateLegalDropMoves<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : IsUnion<P["board"]> extends true
      ? never
      : IsUnion<P["hands"]> extends true
        ? never
        : IsUnion<P["turn"]> extends true
          ? never
          : DropCandidateSquares<P> extends infer CandSqs extends Square
            ? [CandSqs] extends [never]
              ? never
              : FilterDropPawnMate<
                  P["board"],
                  P["turn"],
                  GeneratePseudoLegalDropMovesUnchecked<P, CandSqs>
                >
            : never;

/**
 * 単一局面におけるすべての合法手を Union で生成する。
 */
export type GenerateLegalMoves<P extends Position> =
  | GenerateLegalBoardMoves<P>
  | GenerateLegalDropMoves<P>;

type IsLegalBoardMoveUnchecked<
  P extends Position,
  M extends BoardMove,
> = M["from"] extends keyof P["board"]
  ? [P["board"][M["from"]]] extends [never]
    ? false
    : [P["board"][M["from"]]] extends [Piece]
      ? [PieceSide<P["board"][M["from"]]>] extends [P["turn"]]
        ? M["to"] extends PieceDestinationsFrom<
            P["board"],
            M["from"],
            P["board"][M["from"]]
          >
          ? M["promote"] extends PromotionOptions<
              P["board"][M["from"]],
              M["from"],
              M["to"]
            >
            ? IsUnion<M["promote"]> extends true
              ? false
              : MovePiece<
                    P["board"],
                    M["from"],
                    M["to"],
                    M["promote"]
                  > extends infer NextBoard extends Board
                ? [NextBoard] extends [never]
                  ? false
                  : IsInCheckUnchecked<NextBoard, P["turn"]> extends true
                    ? false
                    : true
                : false
            : false
          : false
        : false
      : false
  : false;

/**
 * 単一局面・単一の指し手が将棋のルール上合法であるかを判定する。
 */
export type IsLegalMove<P extends Position, M extends Move> = [P] extends [
  never,
]
  ? false
  : [M] extends [never]
    ? false
    : IsUnion<P> extends true
      ? false
      : IsUnion<M> extends true
        ? false
        : IsUnion<P["board"]> extends true
          ? false
          : IsUnion<P["turn"]> extends true
            ? false
            : [M] extends [BoardMove]
              ? IsUnion<M["from"]> extends true
                ? false
                : IsUnion<M["to"]> extends true
                  ? false
                  : IsLegalBoardMoveUnchecked<P, M>
              : [M] extends [DropMove]
                ? CanLegalDrop<P, M["piece"], M["to"]>
                : false;

/**
 * 単一局面において手番側に合法手が 1 つでも存在するかを判定する。
 */
export type HasLegalMoves<P extends Position> = [
  GenerateLegalMoves<P>,
] extends [never]
  ? false
  : true;
