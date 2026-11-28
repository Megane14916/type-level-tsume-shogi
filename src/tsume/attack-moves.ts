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
  File,
  Files,
  OffsetSquare,
  Rank,
  Ranks,
  Square,
  StepSquare,
} from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, MovePiece, PutPiece } from "../position/board";
import type { HasInHand } from "../position/hand";
import type {
  HandKind,
  Opponent,
  Piece,
  PieceKind,
  PieceKindOf,
  PieceSide,
  Side,
} from "../position/piece";
import type { BoardMove, DropMove, Move, Position } from "../position/position";
import type { FindKingUnchecked, IsInCheckUnchecked } from "../rules/check";
import type {
  ImmobileDropSquaresUnchecked,
  IsDropPawnMateUnchecked,
  UnpromotedPawnFilesUnchecked,
} from "../rules/drop";
import type { PromotionOptions } from "../rules/promotion";

type StepOffset = readonly [CoordDelta, CoordDelta];

/**
 * 単一盤面から指定手番の駒が存在するマスを、決定的な順序（a段→i段、1筋→9筋）のタプルで収集する。
 * Union の順序に一切依存しない。
 */
type CollectSideSquaresInRank<
  B extends Board,
  S extends Side,
  R extends Rank,
  Fs extends readonly File[] = Files,
  Acc extends readonly Square[] = [],
> = Fs extends readonly [
  infer F extends File,
  ...infer Rest extends readonly File[],
]
  ? `${F}${R}` extends keyof B
    ? [B[`${F}${R}`]] extends [never]
      ? CollectSideSquaresInRank<B, S, R, Rest, Acc>
      : [B[`${F}${R}`]] extends [Piece]
        ? [PieceSide<B[`${F}${R}`]>] extends [S]
          ? CollectSideSquaresInRank<B, S, R, Rest, [...Acc, `${F}${R}`]>
          : CollectSideSquaresInRank<B, S, R, Rest, Acc>
        : CollectSideSquaresInRank<B, S, R, Rest, Acc>
    : CollectSideSquaresInRank<B, S, R, Rest, Acc>
  : Acc;

export type CollectSideSquaresTuple<
  B extends Board,
  S extends Side,
  Rs extends readonly Rank[] = Ranks,
  Acc extends readonly Square[] = [],
> = Rs extends readonly [
  infer R extends Rank,
  ...infer Rest extends readonly Rank[],
]
  ? CollectSideSquaresInRank<B, S, R> extends infer InRank extends readonly Square[]
    ? CollectSideSquaresTuple<B, S, Rest, [...Acc, ...InRank]>
    : Acc
  : Acc;

/**
 * 駒のステップ移動オフセットの決定的タプル。
 */
type PieceStepOffsetTuple<S extends Side, K extends PieceKind> = [S] extends [
  "b",
]
  ? K extends "P"
    ? readonly [readonly [0, -1]]
    : K extends "N"
      ? readonly [readonly [-1, -2], readonly [1, -2]]
      : K extends "S"
        ? readonly [
            readonly [0, -1],
            readonly [-1, -1],
            readonly [1, -1],
            readonly [-1, 1],
            readonly [1, 1],
          ]
        : K extends "G" | "+P" | "+L" | "+N" | "+S"
          ? readonly [
              readonly [0, -1],
              readonly [-1, -1],
              readonly [1, -1],
              readonly [-1, 0],
              readonly [1, 0],
              readonly [0, 1],
            ]
          : K extends "K"
            ? readonly [
                DirUp,
                DirUpRight,
                DirUpLeft,
                DirRight,
                DirLeft,
                DirDown,
                DirDownRight,
                DirDownLeft,
              ]
            : K extends "+B"
              ? readonly [DirUp, DirRight, DirLeft, DirDown]
              : K extends "+R"
                ? readonly [DirUpRight, DirUpLeft, DirDownRight, DirDownLeft]
                : readonly []
  : K extends "P"
    ? readonly [readonly [0, 1]]
    : K extends "N"
      ? readonly [readonly [-1, 2], readonly [1, 2]]
      : K extends "S"
        ? readonly [
            readonly [0, 1],
            readonly [-1, 1],
            readonly [1, 1],
            readonly [-1, -1],
            readonly [1, -1],
          ]
        : K extends "G" | "+P" | "+L" | "+N" | "+S"
          ? readonly [
              readonly [0, 1],
              readonly [-1, 1],
              readonly [1, 1],
              readonly [-1, 0],
              readonly [1, 0],
              readonly [0, -1],
            ]
          : K extends "K"
            ? readonly [
                DirDown,
                DirDownRight,
                DirDownLeft,
                DirRight,
                DirLeft,
                DirUp,
                DirUpRight,
                DirUpLeft,
              ]
            : K extends "+B"
              ? readonly [DirDown, DirRight, DirLeft, DirUp]
              : K extends "+R"
                ? readonly [DirDownRight, DirDownLeft, DirUpRight, DirUpLeft]
                : readonly [];

type PieceRayDirTuple<S extends Side, K extends PieceKind> = K extends "L"
  ? [S] extends ["b"]
    ? readonly [DirUp]
    : readonly [DirDown]
  : K extends "B" | "+B"
    ? readonly [DirUpRight, DirUpLeft, DirDownRight, DirDownLeft]
    : K extends "R" | "+R"
      ? readonly [DirUp, DirRight, DirLeft, DirDown]
      : readonly [];

type CanLandOnSquare<
  B extends Board,
  S extends Side,
  To extends Square,
> = To extends keyof B
  ? [B[To]] extends [never]
    ? true
    : [B[To]] extends [Piece]
      ? [PieceSide<B[To]>] extends [S]
        ? false
        : [PieceKindOf<B[To]>] extends ["K"]
          ? false
          : true
      : true
  : true;

type CollectStepTargets<
  B extends Board,
  From extends Square,
  S extends Side,
  Offsets extends readonly StepOffset[],
  Acc extends readonly Square[] = [],
> = Offsets extends readonly [
  infer Off extends StepOffset,
  ...infer Rest extends readonly StepOffset[],
]
  ? OffsetSquare<From, Off[0], Off[1]> extends infer To
    ? [To] extends [never]
      ? CollectStepTargets<B, From, S, Rest, Acc>
      : [To] extends [Square]
        ? CanLandOnSquare<B, S, To> extends true
          ? CollectStepTargets<B, From, S, Rest, [...Acc, To]>
          : CollectStepTargets<B, From, S, Rest, Acc>
        : CollectStepTargets<B, From, S, Rest, Acc>
    : CollectStepTargets<B, From, S, Rest, Acc>
  : Acc;

type WalkRayTargets<
  B extends Board,
  Curr extends Square,
  S extends Side,
  Dir extends Direction,
  Acc extends readonly Square[] = [],
> = StepSquare<Curr, Dir> extends infer Next
  ? [Next] extends [never]
    ? Acc
    : [Next] extends [Square]
      ? Next extends keyof B
        ? [B[Next]] extends [never]
          ? WalkRayTargets<B, Next, S, Dir, [...Acc, Next]>
          : [B[Next]] extends [Piece]
            ? CanLandOnSquare<B, S, Next> extends true
              ? [...Acc, Next]
              : Acc
            : WalkRayTargets<B, Next, S, Dir, [...Acc, Next]>
        : WalkRayTargets<B, Next, S, Dir, [...Acc, Next]>
      : Acc
  : Acc;

type CollectRayTargets<
  B extends Board,
  From extends Square,
  S extends Side,
  Dirs extends readonly Direction[],
  Acc extends readonly Square[] = [],
> = Dirs extends readonly [
  infer D extends Direction,
  ...infer Rest extends readonly Direction[],
]
  ? WalkRayTargets<B, From, S, D> extends infer Found extends readonly Square[]
    ? CollectRayTargets<B, From, S, Rest, [...Acc, ...Found]>
    : Acc
  : Acc;

type PieceDestinationsTuple<
  B extends Board,
  From extends Square,
  P extends Piece,
> = PieceSide<P> extends infer S extends Side
  ? PieceKindOf<P> extends infer K extends PieceKind
    ? [
        ...CollectStepTargets<B, From, S, PieceStepOffsetTuple<S, K>>,
        ...CollectRayTargets<B, From, S, PieceRayDirTuple<S, K>>,
      ]
    : readonly []
  : readonly [];

type PromoTuple<Opt extends boolean> = [Opt] extends [true]
  ? readonly [true]
  : [Opt] extends [false]
    ? readonly [false]
    : readonly [true, false];

type FilterCheckingBoardMovesForPromos<
  B extends Board,
  Turn extends Side,
  Opp extends Side,
  HasOwnKing extends boolean,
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
      ? FilterCheckingBoardMovesForPromos<
          B,
          Turn,
          Opp,
          HasOwnKing,
          From,
          To,
          Rest,
          Acc
        >
      : IsInCheckUnchecked<NextBoard, Opp> extends true
        ? HasOwnKing extends true
          ? IsInCheckUnchecked<NextBoard, Turn> extends true
            ? FilterCheckingBoardMovesForPromos<
                B,
                Turn,
                Opp,
                HasOwnKing,
                From,
                To,
                Rest,
                Acc
              >
            : FilterCheckingBoardMovesForPromos<
                B,
                Turn,
                Opp,
                HasOwnKing,
                From,
                To,
                Rest,
                [...Acc, { kind: "move"; from: From; to: To; promote: Prom }]
              >
          : FilterCheckingBoardMovesForPromos<
              B,
              Turn,
              Opp,
              HasOwnKing,
              From,
              To,
              Rest,
              [...Acc, { kind: "move"; from: From; to: To; promote: Prom }]
            >
        : FilterCheckingBoardMovesForPromos<
            B,
            Turn,
            Opp,
            HasOwnKing,
            From,
            To,
            Rest,
            Acc
          >
    : FilterCheckingBoardMovesForPromos<
        B,
        Turn,
        Opp,
        HasOwnKing,
        From,
        To,
        Rest,
        Acc
      >
  : Acc;

type CollectCheckingMovesForPiece<
  B extends Board,
  Turn extends Side,
  Opp extends Side,
  HasOwnKing extends boolean,
  From extends Square,
  P extends Piece,
  Targets extends readonly Square[],
  Acc extends readonly BoardMove[] = [],
> = Targets extends readonly [
  infer To extends Square,
  ...infer Rest extends readonly Square[],
]
  ? FilterCheckingBoardMovesForPromos<
      B,
      Turn,
      Opp,
      HasOwnKing,
      From,
      To,
      PromoTuple<PromotionOptions<P, From, To>>
    > extends infer ValidMoves extends readonly BoardMove[]
    ? CollectCheckingMovesForPiece<
        B,
        Turn,
        Opp,
        HasOwnKing,
        From,
        P,
        Rest,
        [...Acc, ...ValidMoves]
      >
    : Acc
  : Acc;

type CollectCheckingBoardMovesFromSquares<
  B extends Board,
  Turn extends Side,
  Opp extends Side,
  HasOwnKing extends boolean,
  Sqs extends readonly Square[],
  Acc extends readonly BoardMove[] = [],
> = Sqs extends readonly [
  infer From extends Square,
  ...infer Rest extends readonly Square[],
]
  ? From extends keyof B
    ? [B[From]] extends [Piece]
      ? CollectCheckingMovesForPiece<
          B,
          Turn,
          Opp,
          HasOwnKing,
          From,
          B[From],
          PieceDestinationsTuple<B, From, B[From]>
        > extends infer Found extends readonly BoardMove[]
        ? CollectCheckingBoardMovesFromSquares<
            B,
            Turn,
            Opp,
            HasOwnKing,
            Rest,
            [...Acc, ...Found]
          >
        : Acc
      : CollectCheckingBoardMovesFromSquares<
          B,
          Turn,
          Opp,
          HasOwnKing,
          Rest,
          Acc
        >
    : CollectCheckingBoardMovesFromSquares<B, Turn, Opp, HasOwnKing, Rest, Acc>
  : Acc;

/**
 * 相手玉の位置から逆算し、駒種 K を打つと王手になる空きマスのみを決定的な順序（玉に近い順）で収集する。
 * 駒打ちによる開き王手は原理上存在しないため、これで王手駒打ち候補を 100% 網羅しつつ全81マス走査を回避する。
 */
type WalkEmptyRayFromKing<
  B extends Board,
  Curr extends Square,
  Dir extends Direction,
  Acc extends readonly Square[] = [],
> = StepSquare<Curr, Dir> extends infer Next
  ? [Next] extends [never]
    ? Acc
    : [Next] extends [Square]
      ? Next extends keyof B
        ? [B[Next]] extends [never]
          ? Acc
          : [B[Next]] extends [undefined]
            ? WalkEmptyRayFromKing<B, Next, Dir, [...Acc, Next]>
            : Acc
        : WalkEmptyRayFromKing<B, Next, Dir, [...Acc, Next]>
      : Acc
  : Acc;

type CollectEmptyOffsetsFromKing<
  B extends Board,
  KingSq extends Square,
  Offsets extends readonly StepOffset[],
  Acc extends readonly Square[] = [],
> = Offsets extends readonly [
  infer Off extends StepOffset,
  ...infer Rest extends readonly StepOffset[],
]
  ? OffsetSquare<KingSq, Off[0], Off[1]> extends infer Sq
    ? [Sq] extends [never]
      ? CollectEmptyOffsetsFromKing<B, KingSq, Rest, Acc>
      : [Sq] extends [Square]
        ? Sq extends keyof B
          ? [B[Sq]] extends [never]
            ? CollectEmptyOffsetsFromKing<B, KingSq, Rest, Acc>
            : [B[Sq]] extends [undefined]
              ? CollectEmptyOffsetsFromKing<B, KingSq, Rest, [...Acc, Sq]>
              : CollectEmptyOffsetsFromKing<B, KingSq, Rest, Acc>
          : CollectEmptyOffsetsFromKing<B, KingSq, Rest, [...Acc, Sq]>
        : CollectEmptyOffsetsFromKing<B, KingSq, Rest, Acc>
    : CollectEmptyOffsetsFromKing<B, KingSq, Rest, Acc>
  : Acc;

type CollectEmptyRaysFromKing<
  B extends Board,
  KingSq extends Square,
  Dirs extends readonly Direction[],
  Acc extends readonly Square[] = [],
> = Dirs extends readonly [
  infer D extends Direction,
  ...infer Rest extends readonly Direction[],
]
  ? WalkEmptyRayFromKing<B, KingSq, D> extends infer Found extends readonly Square[]
    ? CollectEmptyRaysFromKing<B, KingSq, Rest, [...Acc, ...Found]>
    : Acc
  : Acc;

/**
 * 玉 KingSq に対し、攻め方 Attacker が駒種 K を打つと直接王手になる空きマスタプル。
 * 方向は玉から見た逆方向（先手が打つ場合、下側から前進して王手するため dRank = +1）。
 */
type CheckingDropCandidateSquares<
  B extends Board,
  Attacker extends Side,
  KingSq extends Square,
  K extends HandKind,
> = [Attacker] extends ["b"]
  ? K extends "G"
    ? CollectEmptyOffsetsFromKing<
        B,
        KingSq,
        readonly [
          readonly [0, 1],
          readonly [-1, 1],
          readonly [1, 1],
          readonly [-1, 0],
          readonly [1, 0],
          readonly [0, -1],
        ]
      >
    : K extends "S"
      ? CollectEmptyOffsetsFromKing<
          B,
          KingSq,
          readonly [
            readonly [0, 1],
            readonly [-1, 1],
            readonly [1, 1],
            readonly [-1, -1],
            readonly [1, -1],
          ]
        >
      : K extends "N"
        ? CollectEmptyOffsetsFromKing<
            B,
            KingSq,
            readonly [readonly [-1, 2], readonly [1, 2]]
          >
        : K extends "P"
          ? CollectEmptyOffsetsFromKing<B, KingSq, readonly [readonly [0, 1]]>
          : K extends "L"
            ? CollectEmptyRaysFromKing<B, KingSq, readonly [DirDown]>
            : K extends "R"
              ? CollectEmptyRaysFromKing<
                  B,
                  KingSq,
                  readonly [DirDown, DirRight, DirLeft, DirUp]
                >
              : K extends "B"
                ? CollectEmptyRaysFromKing<
                    B,
                    KingSq,
                    readonly [
                      DirDownRight,
                      DirDownLeft,
                      DirUpRight,
                      DirUpLeft,
                    ]
                  >
                : readonly []
  : K extends "G"
    ? CollectEmptyOffsetsFromKing<
        B,
        KingSq,
        readonly [
          readonly [0, -1],
          readonly [-1, -1],
          readonly [1, -1],
          readonly [-1, 0],
          readonly [1, 0],
          readonly [0, 1],
        ]
      >
    : K extends "S"
      ? CollectEmptyOffsetsFromKing<
          B,
          KingSq,
          readonly [
            readonly [0, -1],
            readonly [-1, -1],
            readonly [1, -1],
            readonly [-1, 1],
            readonly [1, 1],
          ]
        >
      : K extends "N"
        ? CollectEmptyOffsetsFromKing<
            B,
            KingSq,
            readonly [readonly [-1, -2], readonly [1, -2]]
          >
        : K extends "P"
          ? CollectEmptyOffsetsFromKing<B, KingSq, readonly [readonly [0, -1]]>
          : K extends "L"
            ? CollectEmptyRaysFromKing<B, KingSq, readonly [DirUp]>
            : K extends "R"
              ? CollectEmptyRaysFromKing<
                  B,
                  KingSq,
                  readonly [DirUp, DirRight, DirLeft, DirDown]
                >
              : K extends "B"
                ? CollectEmptyRaysFromKing<
                    B,
                    KingSq,
                    readonly [
                      DirUpRight,
                      DirUpLeft,
                      DirDownRight,
                      DirDownLeft,
                    ]
                  >
                : readonly [];

type FilterLegalCheckingDrops<
  B extends Board,
  Turn extends Side,
  HasOwnKing extends boolean,
  K extends HandKind,
  PawnFiles extends File,
  Sqs extends readonly Square[],
  Acc extends readonly DropMove[] = [],
> = Sqs extends readonly [
  infer To extends Square,
  ...infer Rest extends readonly Square[],
]
  ? [To] extends [ImmobileDropSquaresUnchecked<Turn, K>]
    ? FilterLegalCheckingDrops<B, Turn, HasOwnKing, K, PawnFiles, Rest, Acc>
    : ([K] extends ["P"]
        ? [PawnFiles] extends [never]
          ? false
          : [To] extends [`${PawnFiles}${Rank}`]
            ? true
            : false
        : false) extends true
      ? FilterLegalCheckingDrops<B, Turn, HasOwnKing, K, PawnFiles, Rest, Acc>
      : ([K] extends ["P"]
          ? IsDropPawnMateUnchecked<B, Turn, To>
          : false) extends true
        ? FilterLegalCheckingDrops<B, Turn, HasOwnKing, K, PawnFiles, Rest, Acc>
        : HasOwnKing extends true
          ? PutPiece<B, To, `${Turn}${K}`> extends infer NextBoard extends Board
            ? [NextBoard] extends [never]
              ? FilterLegalCheckingDrops<
                  B,
                  Turn,
                  HasOwnKing,
                  K,
                  PawnFiles,
                  Rest,
                  Acc
                >
              : IsInCheckUnchecked<NextBoard, Turn> extends true
                ? FilterLegalCheckingDrops<
                    B,
                    Turn,
                    HasOwnKing,
                    K,
                    PawnFiles,
                    Rest,
                    Acc
                  >
                : FilterLegalCheckingDrops<
                    B,
                    Turn,
                    HasOwnKing,
                    K,
                    PawnFiles,
                    Rest,
                    [...Acc, { kind: "drop"; piece: K; to: To }]
                  >
            : FilterLegalCheckingDrops<
                B,
                Turn,
                HasOwnKing,
                K,
                PawnFiles,
                Rest,
                Acc
              >
          : FilterLegalCheckingDrops<
              B,
              Turn,
              HasOwnKing,
              K,
              PawnFiles,
              Rest,
              [...Acc, { kind: "drop"; piece: K; to: To }]
            >
  : Acc;

// 詰将棋で詰みに結びつきやすい順（金・銀・飛・角・桂・香・歩）に駒打ちを探索
type AttackDropOrder = readonly ["G", "S", "R", "B", "N", "L", "P"];

type CollectCheckingDropMoves<
  P extends Position,
  Turn extends Side,
  DefKingSq extends Square,
  HasOwnKing extends boolean,
  PawnFiles extends File,
  Kinds extends readonly HandKind[] = AttackDropOrder,
  Acc extends readonly DropMove[] = [],
> = Kinds extends readonly [
  infer K extends HandKind,
  ...infer Rest extends readonly HandKind[],
]
  ? HasInHand<P["hands"][Turn], K> extends true
    ? FilterLegalCheckingDrops<
        P["board"],
        Turn,
        HasOwnKing,
        K,
        PawnFiles,
        CheckingDropCandidateSquares<P["board"], Turn, DefKingSq, K>
      > extends infer Found extends readonly DropMove[]
      ? CollectCheckingDropMoves<
          P,
          Turn,
          DefKingSq,
          HasOwnKing,
          PawnFiles,
          Rest,
          [...Acc, ...Found]
        >
      : Acc
    : CollectCheckingDropMoves<
        P,
        Turn,
        DefKingSq,
        HasOwnKing,
        PawnFiles,
        Rest,
        Acc
      >
  : Acc;

/**
 * 構造検証済み単一局面に対する高速な攻め方王手生成（決定的順序のタプル、内部用）。
 * 王手となるすべての合法手（直接王手・開き王手・両王手・駒打ち王手）を漏れなく生成する。
 */
export type GenerateAttackMovesTupleUnchecked<P extends Position> =
  P["turn"] extends infer Turn extends Side
    ? Opponent<Turn> extends infer Opp extends Side
      ? FindKingUnchecked<P["board"], Opp> extends infer DefKingSq extends Square
        ? [DefKingSq] extends [never]
          ? readonly []
          : IsUnion<DefKingSq> extends true
            ? readonly []
            : ([FindKingUnchecked<P["board"], Turn>] extends [never]
                ? false
                : true) extends infer HasOwnKing extends boolean
              ? [
                  ...CollectCheckingDropMoves<
                    P,
                    Turn,
                    DefKingSq,
                    HasOwnKing,
                    UnpromotedPawnFilesUnchecked<P["board"], Turn>
                  >,
                  ...CollectCheckingBoardMovesFromSquares<
                    P["board"],
                    Turn,
                    Opp,
                    HasOwnKing,
                    CollectSideSquaresTuple<P["board"], Turn>
                  >,
                ]
              : readonly []
        : readonly []
      : readonly []
    : readonly [];

/**
 * 単一局面における攻め方の王手合法手を決定的順序のタプルで生成する。
 * 不正／Union 局面の場合は `never`。
 */
export type GenerateAttackMovesTuple<P extends Position> = [P] extends [never]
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
                : GenerateAttackMovesTupleUnchecked<P>;

/**
 * 単一局面における攻め方の王手合法手を Union で生成する。
 */
export type GenerateAttackMoves<P extends Position> =
  GenerateAttackMovesTuple<P> extends infer Moves extends readonly Move[]
    ? [Moves] extends [never]
      ? never
      : Moves[number]
    : never;
