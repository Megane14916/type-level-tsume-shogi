import type { Square, SquaresBetween } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, MovePiece, PutPiece } from "../position/board";
import type { Opponent, Piece, Side } from "../position/piece";
import type { DropMove, Move, Position } from "../position/position";
import type {
  CheckingSquaresUnchecked,
  FindKingUnchecked,
  IsInCheckUnchecked,
} from "../rules/check";
import type { CanLegalDrop } from "../rules/drop";
import type { PromotionOptions } from "../rules/promotion";
import type { GenerateDefenseMovesTupleUnchecked } from "./defense-moves";

type EmptyHandInternal = { P: 0; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };

/**
 * 盤面上で、玉方 `DefSide` に「駒打ち以外の合法応手（玉逃げ・捕獲・移動合）」が存在しないかを判定する。
 * 応手生成が `never` になった場合は空タプルと区別して安全側（`false`＝除外しない）を返す。
 */
type HasNoNonDropDefenses<B extends Board, DefSide extends Side> =
  GenerateDefenseMovesTupleUnchecked<{
    board: B;
    hands: { b: EmptyHandInternal; w: EmptyHandInternal };
    turn: DefSide;
  }> extends infer Moves extends readonly Move[]
    ? [Moves] extends [never]
      ? false
      : [Moves] extends [readonly []]
        ? true
        : false
    : false;

type PromoTuple<Opt extends boolean> = [Opt] extends [true]
  ? readonly [true]
  : [Opt] extends [false]
    ? readonly [false]
    : readonly [true, false];

/**
 * 王手駒が `CheckerSq` から `TargetSq`（合駒マス）へ直接捕獲した後に、
 * 1) 攻め方自玉が王手にならず（双玉対応）
 * 2) 玉方に駒打ち以外の合法応手がなく
 * 3) `TargetSq` と `DefKingSq` の間に残るマスへの追加合駒もすべて同じ王手駒の前進だけで
 *    攻め方持ち駒を一切使わず即詰みにできるか（双玉では残余マスがある遠合は逆王手可能性のため保守的に false）
 * を検証する（docs/tsume-rules.md Section 4.2）。
 */
type TryCaptureInterpositionPromos<
  AfterDropBoard extends Board,
  Attacker extends Side,
  Defender extends Side,
  DefKingSq extends Square,
  HasAttackerKing extends boolean,
  CheckerSq extends Square,
  TargetSq extends Square,
  Promos extends readonly boolean[],
> = Promos extends readonly [
  infer Prom extends boolean,
  ...infer Rest extends readonly boolean[],
]
  ? MovePiece<
      AfterDropBoard,
      CheckerSq,
      TargetSq,
      Prom
    > extends infer CapBoard extends Board
    ? [CapBoard] extends [never]
      ? TryCaptureInterpositionPromos<
          AfterDropBoard,
          Attacker,
          Defender,
          DefKingSq,
          HasAttackerKing,
          CheckerSq,
          TargetSq,
          Rest
        >
      : IsInCheckUnchecked<CapBoard, Attacker> extends true
        ? TryCaptureInterpositionPromos<
            AfterDropBoard,
            Attacker,
            Defender,
            DefKingSq,
            HasAttackerKing,
            CheckerSq,
            TargetSq,
            Rest
          >
        : IsInCheckUnchecked<CapBoard, Defender> extends true
          ? HasNoNonDropDefenses<CapBoard, Defender> extends true
            ? (SquaresBetween<DefKingSq, TargetSq> extends infer Closer extends readonly Square[]
                ? [Closer] extends [never]
                  ? false
                  : [Closer] extends [readonly []]
                    ? true
                    : HasAttackerKing extends true
                      ? // 双玉で残余マスがある場合は後続合駒が逆王手になる可能性があるため保守的に除外しない
                        false
                      : AllCloserSquaresDirectMate<
                          CapBoard,
                          Attacker,
                          Defender,
                          DefKingSq,
                          TargetSq,
                          Closer
                        >
                : false) extends true
              ? true
              : TryCaptureInterpositionPromos<
                  AfterDropBoard,
                  Attacker,
                  Defender,
                  DefKingSq,
                  HasAttackerKing,
                  CheckerSq,
                  TargetSq,
                  Rest
                >
            : TryCaptureInterpositionPromos<
                AfterDropBoard,
                Attacker,
                Defender,
                DefKingSq,
                HasAttackerKing,
                CheckerSq,
                TargetSq,
                Rest
              >
          : TryCaptureInterpositionPromos<
              AfterDropBoard,
              Attacker,
              Defender,
              DefKingSq,
              HasAttackerKing,
              CheckerSq,
              TargetSq,
              Rest
            >
    : TryCaptureInterpositionPromos<
        AfterDropBoard,
        Attacker,
        Defender,
        DefKingSq,
        HasAttackerKing,
        CheckerSq,
        TargetSq,
        Rest
      >
  : false;

type AllCloserSquaresDirectMate<
  B extends Board,
  Attacker extends Side,
  Defender extends Side,
  DefKingSq extends Square,
  CheckerSq extends Square,
  Sqs extends readonly Square[],
> = Sqs extends readonly [
  infer Sq extends Square,
  ...infer Rest extends readonly Square[],
]
  ? PutPiece<B, Sq, `${Defender}P`> extends infer NextDropBoard extends Board
    ? [NextDropBoard] extends [never]
      ? false
      : CheckerSq extends keyof NextDropBoard
        ? [NextDropBoard[CheckerSq]] extends [Piece]
          ? TryCaptureInterpositionPromos<
              NextDropBoard,
              Attacker,
              Defender,
              DefKingSq,
              false,
              CheckerSq,
              Sq,
              PromoTuple<
                PromotionOptions<NextDropBoard[CheckerSq], CheckerSq, Sq>
              >
            > extends true
            ? AllCloserSquaresDirectMate<
                B,
                Attacker,
                Defender,
                DefKingSq,
                CheckerSq,
                Rest
              >
            : false
          : false
        : false
    : false
  : true;

/**
 * 構造検証済み単一局面において、玉方の打ち合 `M` が証明可能な無駄合であるかを判定する（内部用）。
 */
export type IsUselessDropInterpositionUnchecked<
  P extends Position,
  M extends DropMove,
> = P["turn"] extends infer Defender extends Side
  ? Opponent<Defender> extends infer Attacker extends Side
    ? FindKingUnchecked<P["board"], Defender> extends infer DefKingSq extends Square
      ? [DefKingSq] extends [never]
        ? false
        : CheckingSquaresUnchecked<P["board"], Defender> extends infer CheckerSq
          ? [CheckerSq] extends [never]
            ? false
            : IsUnion<CheckerSq> extends true
              ? false
              : CheckerSq extends Square
                ? SquaresBetween<
                    DefKingSq,
                    CheckerSq
                  > extends infer Between extends readonly Square[]
                  ? [Between] extends [never]
                    ? false
                    : M["to"] extends Between[number]
                      ? PutPiece<
                          P["board"],
                          M["to"],
                          `${Defender}${M["piece"]}`
                        > extends infer AfterDropBoard extends Board
                        ? [AfterDropBoard] extends [never]
                          ? false
                          : // 双玉で逆王手になる合駒は有効合として保護する
                            IsInCheckUnchecked<AfterDropBoard, Attacker> extends true
                            ? false
                            : CheckerSq extends keyof AfterDropBoard
                              ? [AfterDropBoard[CheckerSq]] extends [Piece]
                                ? TryCaptureInterpositionPromos<
                                    AfterDropBoard,
                                    Attacker,
                                    Defender,
                                    DefKingSq,
                                    [FindKingUnchecked<P["board"], Attacker>] extends [never]
                                      ? false
                                      : true,
                                    CheckerSq,
                                    M["to"],
                                    PromoTuple<
                                      PromotionOptions<
                                        AfterDropBoard[CheckerSq],
                                        CheckerSq,
                                        M["to"]
                                      >
                                    >
                                  >
                                : false
                              : false
                        : false
                      : false
                  : false
                : false
          : false
      : false
    : false
  : false;

/**
 * 玉方の応手 `M` が証明可能な無駄合（docs/tsume-rules.md Section 4.2）であるかを判定する公開 API。
 * 公開境界で `CanLegalDrop` により玉方の合法な打ち合であることを検証した上で判定する。
 * 移動合・違法な打ち合・不正／Union 入力に対しては安全側（`false`）を返す。
 */
export type IsUselessDropInterposition<P extends Position, M extends Move> = [
  P,
] extends [never]
  ? false
  : [M] extends [never]
    ? false
    : IsUnion<P> extends true
      ? false
      : IsUnion<M> extends true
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
                    : [M] extends [DropMove]
                      ? [M["piece"]] extends [never]
                        ? false
                        : [M["to"]] extends [never]
                          ? false
                          : IsUnion<M["piece"]> extends true
                            ? false
                            : IsUnion<M["to"]> extends true
                              ? false
                              : CanLegalDrop<
                                    P,
                                    M["piece"],
                                    M["to"]
                                  > extends true
                                ? IsUselessDropInterpositionUnchecked<P, M>
                                : false
                      : false;

/**
 * 玉方の合法応手タプルから、証明可能な無駄合（打ち合）を除外する（内部用）。
 * 移動合や玉逃げ・捕獲は一切除外しない。
 */
export type FilterUselessInterpositionsUnchecked<
  P extends Position,
  Moves extends readonly Move[],
  Acc extends readonly Move[] = [],
> = [Moves] extends [never]
  ? never
  : [Moves] extends [readonly []]
    ? Acc
    : Moves extends readonly [
          infer M extends Move,
          ...infer Rest extends readonly Move[],
        ]
      ? [M] extends [DropMove]
        ? IsUselessDropInterpositionUnchecked<P, M> extends infer IsUseless
          ? [IsUseless] extends [never]
            ? FilterUselessInterpositionsUnchecked<P, Rest, [...Acc, M]>
            : [IsUseless] extends [true]
              ? FilterUselessInterpositionsUnchecked<P, Rest, Acc>
              : FilterUselessInterpositionsUnchecked<P, Rest, [...Acc, M]>
          : FilterUselessInterpositionsUnchecked<P, Rest, [...Acc, M]>
        : FilterUselessInterpositionsUnchecked<P, Rest, [...Acc, M]>
      : never;

type FilterUselessInterpositionsSafe<
  P extends Position,
  Moves extends readonly Move[],
  Acc extends readonly Move[] = [],
> = [Moves] extends [readonly []]
  ? Acc
  : Moves extends readonly [
        infer M extends Move,
        ...infer Rest extends readonly Move[],
      ]
    ? [M] extends [never]
      ? FilterUselessInterpositionsSafe<P, Rest, [...Acc, M]>
      : IsUnion<M> extends true
        ? FilterUselessInterpositionsSafe<P, Rest, [...Acc, M]>
        : IsUselessDropInterposition<P, M> extends infer IsUseless
          ? [IsUseless] extends [never]
            ? FilterUselessInterpositionsSafe<P, Rest, [...Acc, M]>
            : [IsUseless] extends [true]
              ? FilterUselessInterpositionsSafe<P, Rest, Acc>
              : FilterUselessInterpositionsSafe<P, Rest, [...Acc, M]>
          : FilterUselessInterpositionsSafe<P, Rest, [...Acc, M]>
    : never;

/**
 * 玉方の合法応手タプルから、証明可能な無駄合を除外する公開ヘルパー。
 * 局面・タプルが `never` または Union、または可変長配列の場合は `never`。
 */
export type FilterUselessInterpositions<
  P extends Position,
  Moves extends readonly Move[],
> = [P] extends [never]
  ? never
  : [Moves] extends [never]
    ? never
    : IsUnion<P> extends true
      ? never
      : IsUnion<Moves> extends true
        ? never
        : [P["board"]] extends [never]
          ? never
          : [P["turn"]] extends [never]
            ? never
            : IsUnion<P["board"]> extends true
              ? never
              : IsUnion<P["turn"]> extends true
                ? never
                : number extends Moves["length"]
                  ? never
                  : FilterUselessInterpositionsSafe<P, Moves>;
