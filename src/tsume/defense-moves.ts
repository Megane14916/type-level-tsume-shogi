import type {
  DirDown,
  DirDownLeft,
  DirDownRight,
  DirLeft,
  DirRight,
  DirUp,
  DirUpLeft,
  DirUpRight,
  Direction,
  File,
  Rank,
  Square,
  SquaresBetween,
  StepSquare,
} from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, MovePiece } from "../position/board";
import type { HasInHand } from "../position/hand";
import type {
  HandKind,
  Opponent,
  Piece,
  PieceKindOf,
  PieceSide,
  Side,
} from "../position/piece";
import type { BoardMove, DropMove, Move, Position } from "../position/position";
import type { IsSquareAttackedUnchecked } from "../rules/attack";
import type {
  CheckingSquaresUnchecked,
  FindKingUnchecked,
  IsInCheckUnchecked,
} from "../rules/check";
import type {
  ImmobileDropSquaresUnchecked,
  IsDropPawnMateUnchecked,
  UnpromotedPawnFilesUnchecked,
} from "../rules/drop";
import type { PieceDestinationsFrom } from "../rules/movement";
import type { PromotionOptions } from "../rules/promotion";
import type { CollectSideSquaresTuple } from "./attack-moves";

type KingDirs = readonly [
  DirUp,
  DirUpRight,
  DirUpLeft,
  DirRight,
  DirLeft,
  DirDown,
  DirDownRight,
  DirDownLeft,
];

/**
 * 玉自身の安全な移動（王手駒の捕獲を含む）を決定的順序のタプルで収集する。
 */
type CollectKingEscapeMoves<
  B extends Board,
  DefSide extends Side,
  KingSq extends Square,
  Dirs extends readonly Direction[] = KingDirs,
  Acc extends readonly BoardMove[] = [],
> = Dirs extends readonly [
  infer D extends Direction,
  ...infer Rest extends readonly Direction[],
]
  ? StepSquare<KingSq, D> extends infer To
    ? [To] extends [never]
      ? CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
      : [To] extends [Square]
        ? (To extends keyof B
            ? [B[To]] extends [never]
              ? false
              : [B[To]] extends [Piece]
                ? [PieceSide<B[To]>] extends [DefSide]
                  ? false
                  : [PieceKindOf<B[To]>] extends ["K"]
                    ? false
                    : true
                : [B[To]] extends [undefined]
                  ? true
                  : false
            : true) extends true
          ? MovePiece<B, KingSq, To, false> extends infer NextBoard extends Board
            ? [NextBoard] extends [never]
              ? CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
              : IsSquareAttackedUnchecked<
                    NextBoard,
                    To,
                    Opponent<DefSide>
                  > extends true
                ? CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
                : CollectKingEscapeMoves<
                    B,
                    DefSide,
                    KingSq,
                    Rest,
                    [...Acc, { kind: "move"; from: KingSq; to: To; promote: false }]
                  >
            : CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
          : CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
        : CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
    : CollectKingEscapeMoves<B, DefSide, KingSq, Rest, Acc>
  : Acc;

type PromoTuple<Opt extends boolean> = [Opt] extends [true]
  ? readonly [true]
  : [Opt] extends [false]
    ? readonly [false]
    : readonly [true, false];

type CollectDefensePromos<
  B extends Board,
  DefSide extends Side,
  From extends Square,
  To extends Square,
  Promos extends readonly boolean[],
  Acc extends readonly BoardMove[] = [],
> = Promos extends readonly [
  infer Prom extends boolean,
  ...infer Rest extends readonly boolean[],
]
  ? MovePiece<B, From, To, Prom> extends infer NextBoard extends Board
    ? [NextBoard] extends [never]
      ? CollectDefensePromos<B, DefSide, From, To, Rest, Acc>
      : IsInCheckUnchecked<NextBoard, DefSide> extends true
        ? CollectDefensePromos<B, DefSide, From, To, Rest, Acc>
        : CollectDefensePromos<
            B,
            DefSide,
            From,
            To,
            Rest,
            [...Acc, { kind: "move"; from: From; to: To; promote: Prom }]
          >
    : CollectDefensePromos<B, DefSide, From, To, Rest, Acc>
  : Acc;

type CollectNonKingResponsesForPiece<
  B extends Board,
  DefSide extends Side,
  From extends Square,
  P extends Piece,
  Reachable extends Square,
  TargetSqs extends readonly Square[],
  Acc extends readonly BoardMove[] = [],
> = TargetSqs extends readonly [
  infer To extends Square,
  ...infer Rest extends readonly Square[],
]
  ? To extends Reachable
    ? CollectDefensePromos<
        B,
        DefSide,
        From,
        To,
        PromoTuple<PromotionOptions<P, From, To>>
      > extends infer Found extends readonly BoardMove[]
      ? CollectNonKingResponsesForPiece<
          B,
          DefSide,
          From,
          P,
          Reachable,
          Rest,
          [...Acc, ...Found]
        >
      : Acc
    : CollectNonKingResponsesForPiece<
        B,
        DefSide,
        From,
        P,
        Reachable,
        Rest,
        Acc
      >
  : Acc;

type CollectNonKingBoardDefenses<
  B extends Board,
  DefSide extends Side,
  KingSq extends Square,
  TargetSqs extends readonly Square[],
  PieceSqs extends readonly Square[],
  Acc extends readonly BoardMove[] = [],
> = PieceSqs extends readonly [
  infer From extends Square,
  ...infer Rest extends readonly Square[],
]
  ? [From] extends [KingSq]
    ? CollectNonKingBoardDefenses<B, DefSide, KingSq, TargetSqs, Rest, Acc>
    : From extends keyof B
      ? [B[From]] extends [Piece]
        ? CollectNonKingResponsesForPiece<
            B,
            DefSide,
            From,
            B[From],
            PieceDestinationsFrom<B, From, B[From]>,
            TargetSqs
          > extends infer Found extends readonly BoardMove[]
          ? CollectNonKingBoardDefenses<
              B,
              DefSide,
              KingSq,
              TargetSqs,
              Rest,
              [...Acc, ...Found]
            >
          : Acc
        : CollectNonKingBoardDefenses<B, DefSide, KingSq, TargetSqs, Rest, Acc>
      : CollectNonKingBoardDefenses<B, DefSide, KingSq, TargetSqs, Rest, Acc>
  : Acc;

// 玉方の合駒順序（安価な歩・香・桂・銀・金・角・飛の順）
type DefenseDropOrder = readonly ["P", "L", "N", "S", "G", "B", "R"];

type CollectInterposeDropsOnSquares<
  B extends Board,
  DefSide extends Side,
  K extends HandKind,
  PawnFiles extends File,
  Sqs extends readonly Square[],
  Acc extends readonly DropMove[] = [],
> = Sqs extends readonly [
  infer To extends Square,
  ...infer Rest extends readonly Square[],
]
  ? [To] extends [ImmobileDropSquaresUnchecked<DefSide, K>]
    ? CollectInterposeDropsOnSquares<B, DefSide, K, PawnFiles, Rest, Acc>
    : ([K] extends ["P"]
        ? [PawnFiles] extends [never]
          ? false
          : [To] extends [`${PawnFiles}${Rank}`]
            ? true
            : false
        : false) extends true
      ? CollectInterposeDropsOnSquares<B, DefSide, K, PawnFiles, Rest, Acc>
      : ([K] extends ["P"]
          ? IsDropPawnMateUnchecked<B, DefSide, To>
          : false) extends true
        ? CollectInterposeDropsOnSquares<B, DefSide, K, PawnFiles, Rest, Acc>
        : CollectInterposeDropsOnSquares<
            B,
            DefSide,
            K,
            PawnFiles,
            Rest,
            [...Acc, { kind: "drop"; piece: K; to: To }]
          >
  : Acc;

type CollectInterposeDropMoves<
  P extends Position,
  DefSide extends Side,
  BetweenSqs extends readonly Square[],
  PawnFiles extends File,
  Kinds extends readonly HandKind[] = DefenseDropOrder,
  Acc extends readonly DropMove[] = [],
> = BetweenSqs extends readonly []
  ? readonly []
  : Kinds extends readonly [
        infer K extends HandKind,
        ...infer Rest extends readonly HandKind[],
      ]
    ? HasInHand<P["hands"][DefSide], K> extends true
      ? CollectInterposeDropsOnSquares<
          P["board"],
          DefSide,
          K,
          PawnFiles,
          BetweenSqs
        > extends infer Found extends readonly DropMove[]
        ? CollectInterposeDropMoves<
            P,
            DefSide,
            BetweenSqs,
            PawnFiles,
            Rest,
            [...Acc, ...Found]
          >
        : Acc
      : CollectInterposeDropMoves<
          P,
          DefSide,
          BetweenSqs,
          PawnFiles,
          Rest,
          Acc
        >
    : Acc;

/**
 * 構造検証済み単一局面（玉方が王手を受けている局面）に対する高速な合法応手生成（決定的順序のタプル、内部用）。
 * 順序: 玉の逃げ（捕獲含む）→ 非玉駒による王手駒捕獲・移動合 → 打ち合
 * 両王手の場合は玉移動のみを返す。王手を受けていない場合は空タプルを返す。
 */
export type GenerateDefenseMovesTupleUnchecked<P extends Position> =
  P["turn"] extends infer DefSide extends Side
    ? FindKingUnchecked<P["board"], DefSide> extends infer KingSq extends Square
      ? [KingSq] extends [never]
        ? readonly []
        : IsUnion<KingSq> extends true
          ? readonly []
          : CheckingSquaresUnchecked<P["board"], DefSide> extends infer Checkers
            ? [Checkers] extends [never]
              ? readonly []
              : IsUnion<Checkers> extends true
                ? // 両王手：玉移動のみ
                  CollectKingEscapeMoves<P["board"], DefSide, KingSq>
                : Checkers extends Square
                  ? (SquaresBetween<KingSq, Checkers> extends infer Bw extends readonly Square[]
                      ? [Bw] extends [never]
                        ? readonly []
                        : Bw
                      : readonly []) extends infer BetweenSqs extends readonly Square[]
                    ? [
                        ...CollectKingEscapeMoves<P["board"], DefSide, KingSq>,
                        ...CollectNonKingBoardDefenses<
                          P["board"],
                          DefSide,
                          KingSq,
                          readonly [Checkers, ...BetweenSqs],
                          CollectSideSquaresTuple<P["board"], DefSide>
                        >,
                        ...CollectInterposeDropMoves<
                          P,
                          DefSide,
                          BetweenSqs,
                          UnpromotedPawnFilesUnchecked<P["board"], DefSide>
                        >,
                      ]
                    : readonly []
                  : readonly []
            : readonly []
      : readonly []
    : readonly [];

/**
 * 単一局面における玉方の王手解除合法手を決定的順序のタプルで生成する。
 * 不正／Union 局面の場合は `never`。王手がかかっていない場合は空タプル `[]`。
 */
export type GenerateDefenseMovesTuple<P extends Position> = [P] extends [never]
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
                : GenerateDefenseMovesTupleUnchecked<P>;

/**
 * 単一局面における玉方の王手解除合法手を Union で生成する。
 */
export type GenerateDefenseMoves<P extends Position> =
  GenerateDefenseMovesTuple<P> extends infer Moves extends readonly Move[]
    ? [Moves] extends [never]
      ? never
      : Moves[number]
    : never;
