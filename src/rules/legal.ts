import type { File, Rank, Square, SquaresBetween } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type {
  Board,
  FindSideSquares,
  MovePiece,
  OccupiedSquares,
} from "../position/board";
import type { AvailableHandKinds } from "../position/hand";
import type { HandKind, Piece, PieceSide, Side } from "../position/piece";
import type { BoardMove, DropMove, Move, Position } from "../position/position";
import type {
  CheckingSquaresUnchecked,
  FindKingUnchecked,
  IsInCheckUnchecked,
} from "./check";
import type {
  CanLegalDrop,
  ImmobileDropSquaresUnchecked,
  IsDropPawnMateUnchecked,
  PawnCheckDropSquareUnchecked,
  UnpromotedPawnFilesUnchecked,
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

type GenerateBoardMovesFromSquares<
  B extends Board,
  FromSqs extends Square,
> = FromSqs extends Square
  ? FromSqs extends keyof B
    ? [B[FromSqs]] extends [Piece]
      ? BuildBoardMovesForPiece<B, FromSqs, B[FromSqs]>
      : never
    : never
  : never;

type GeneratePseudoLegalBoardMovesUnchecked<
  B extends Board,
  Turn extends Side,
> = GenerateBoardMovesFromSquares<B, FindSideSquares<B, Turn>>;

type BuildDropMovesForKindFast<
  B extends Board,
  Turn extends Side,
  K extends HandKind,
  EmptySqs extends Square,
> = Exclude<EmptySqs, ImmobileDropSquaresUnchecked<Turn, K>> extends infer ValidSqs extends Square
  ? [K] extends ["P"]
    ? UnpromotedPawnFilesUnchecked<B, Turn> extends infer PawnFiles extends File
      ? ([PawnFiles] extends [never]
          ? ValidSqs
          : Exclude<ValidSqs, `${PawnFiles}${Rank}`>) extends infer NonNifuSqs extends Square
        ? NonNifuSqs extends Square
          ? { kind: "drop"; piece: "P"; to: NonNifuSqs }
          : never
        : never
      : never
    : ValidSqs extends Square
      ? { kind: "drop"; piece: K; to: ValidSqs }
      : never
  : never;

type GeneratePseudoLegalDropMovesUnchecked<
  P extends Position,
  CandidateSqs extends Square = Exclude<Square, OccupiedSquares<P["board"]>>,
> = AvailableHandKinds<P["hands"][P["turn"]]> extends infer K extends HandKind
  ? K extends HandKind
    ? BuildDropMovesForKindFast<P["board"], P["turn"], K, CandidateSqs>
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
    : [P["board"]] extends [never]
      ? never
      : [P["turn"]] extends [never]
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
    : [P["board"]] extends [never]
      ? never
      : [P["hands"]] extends [never]
        ? never
        : [P["turn"]] extends [never]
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

/**
 * 歩打ちのうち、相手玉正面1マスのみに限定して打ち歩詰めを判定する（他の約70マスでは判定をスキップ）。
 */
type FilterDropPawnMateFast<
  B extends Board,
  Turn extends Side,
  Moves extends DropMove,
  PawnCheckSq extends Square = PawnCheckDropSquareUnchecked<B, Turn>,
> = [PawnCheckSq] extends [never]
  ? Moves
  : Moves extends DropMove
    ? [Moves["piece"]] extends ["P"]
      ? [Moves["to"]] extends [PawnCheckSq]
        ? IsDropPawnMateUnchecked<B, Turn, PawnCheckSq> extends true
          ? never
          : Moves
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
          ? FindKingUnchecked<P["board"], P["turn"]> extends infer KingSq extends Square
            ? SquaresBetween<KingSq, Checkers> extends infer Between extends readonly Square[]
              ? [Between] extends [never]
                ? never
                : Between[number]
              : never
            : never
          : never
    : never;

/**
 * 構造検証済み単一局面向けの高速な合法盤上移動生成（内部用）。
 * - 自玉不在（片玉詰将棋の攻め方）では自玉放置チェックを丸ごとスキップ
 * - 両王手時は玉の移動のみを候補化
 */
export type GenerateLegalBoardMovesUnchecked<
  B extends Board,
  Turn extends Side,
> = FindKingUnchecked<B, Turn> extends infer KingSq
  ? [KingSq] extends [never]
    ? // 自玉不在：疑似合法盤上移動がそのまま合法手
      GeneratePseudoLegalBoardMovesUnchecked<B, Turn>
    : [KingSq] extends [Square]
      ? IsUnion<KingSq> extends true
        ? never
        : CheckingSquaresUnchecked<B, Turn> extends infer Checkers
          ? IsUnion<Checkers> extends true
            ? // 両王手：玉自身の移動のみが候補
              FilterLegalBoardMoves<
                B,
                Turn,
                GenerateBoardMovesFromSquares<B, KingSq>
              >
            : FilterLegalBoardMoves<
                B,
                Turn,
                GeneratePseudoLegalBoardMovesUnchecked<B, Turn>
              >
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
    : [P["board"]] extends [never]
      ? never
      : [P["turn"]] extends [never]
        ? never
        : IsUnion<P["board"]> extends true
          ? never
          : IsUnion<P["turn"]> extends true
            ? never
            : GenerateLegalBoardMovesUnchecked<P["board"], P["turn"]>;

/**
 * 単一局面における合法な駒打ちを Union で生成する（二歩・行き所のない駒・自玉放置・打ち歩詰めをすべて除外）。
 */
export type GenerateLegalDropMoves<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : [P["board"]] extends [never]
      ? never
      : [P["hands"]] extends [never]
        ? never
        : [P["turn"]] extends [never]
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
                    : FilterDropPawnMateFast<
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
        : [M["kind"]] extends [never]
          ? false
          : [P["board"]] extends [never]
            ? false
            : [P["hands"]] extends [never]
              ? false
              : [P["turn"]] extends [never]
                ? false
                : IsUnion<P["board"]> extends true
                  ? false
                  : IsUnion<P["hands"]> extends true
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
 * 単一局面において手番側に合法手が 1 つでも存在するかを判定する（盤上合法手で短絡評価）。
 */
export type HasLegalMoves<P extends Position> = [
  GenerateLegalBoardMoves<P>,
] extends [never]
  ? [GenerateLegalDropMoves<P>] extends [never]
    ? false
    : true
  : true;
