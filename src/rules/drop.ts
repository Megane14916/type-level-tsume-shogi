import type {
  File,
  FileOf,
  OffsetSquare,
  Rank,
  RankOf,
  Ranks,
  Square,
} from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, FindKing, MovePiece, PutPiece } from "../position/board";
import type { HasInHand } from "../position/hand";
import type { HandKind, Opponent, Piece, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { AttackersOfSquareOnBoard, IsSquareAttackedOnBoard } from "./attack";
import type { IsInCheckOnBoard } from "./check";
import type { PieceDestinationsFrom } from "./movement";

/**
 * 指定マスへの指定駒種の打ち込みが「行き所のない駒」になるかを判定する。
 */
export type IsImmobileDrop<
  S extends Side,
  K extends HandKind,
  To extends Square,
> = [S] extends [never]
  ? false
  : [K] extends [never]
    ? false
    : [To] extends [never]
      ? false
      : IsUnion<S> extends true
        ? false
        : IsUnion<K> extends true
          ? false
          : IsUnion<To> extends true
            ? false
            : [S] extends ["b"]
              ? [K] extends ["P" | "L"]
                ? [RankOf<To>] extends ["a"]
                  ? true
                  : false
                : [K] extends ["N"]
                  ? [RankOf<To>] extends ["a" | "b"]
                    ? true
                    : false
                  : false
              : [K] extends ["P" | "L"]
                ? [RankOf<To>] extends ["i"]
                  ? true
                  : false
                : [K] extends ["N"]
                  ? [RankOf<To>] extends ["h" | "i"]
                    ? true
                    : false
                  : false;

type HasPawnInFileImpl<
  B extends Board,
  S extends Side,
  F extends File,
  Rs extends readonly Rank[] = Ranks,
> = Rs extends readonly [
  infer R extends Rank,
  ...infer Rest extends readonly Rank[],
]
  ? `${F}${R}` extends keyof B
    ? [B[`${F}${R}`]] extends [never]
      ? HasPawnInFileImpl<B, S, F, Rest>
      : [B[`${F}${R}`]] extends [`${S}P`]
        ? true
        : HasPawnInFileImpl<B, S, F, Rest>
    : HasPawnInFileImpl<B, S, F, Rest>
  : false;

/**
 * 指定筋に指定手番の未成歩が既に存在するかを判定する（二歩判定用）。
 */
export type HasUnpromotedPawnOnFile<
  B extends Board,
  S extends Side,
  F extends File,
> = [B] extends [never]
  ? false
  : [S] extends [never]
    ? false
    : [F] extends [never]
      ? false
      : IsUnion<B> extends true
        ? false
        : IsUnion<S> extends true
          ? false
          : IsUnion<F> extends true
            ? false
            : HasPawnInFileImpl<B, S, F>;

/**
 * 歩打ちが二歩になるかを判定する。
 */
export type IsDoublePawnDrop<
  B extends Board,
  S extends Side,
  To extends Square,
> = [To] extends [never]
  ? false
  : IsUnion<To> extends true
    ? false
    : HasUnpromotedPawnOnFile<B, S, FileOf<To>>;

/**
 * 玉が移動して王手（打ち歩）から逃げられるマスが存在するかを判定する。
 */
type HasKingEscapeFromPawnDrop<
  AfterBoard extends Board,
  DefSide extends Side,
  KingSq extends Square,
  Targets extends Square,
> = [
  Targets extends Square
    ? MovePiece<AfterBoard, KingSq, Targets, false> extends infer EscBoard extends Board
      ? [EscBoard] extends [never]
        ? never
        : IsSquareAttackedOnBoard<EscBoard, Targets, Opponent<DefSide>> extends false
          ? Targets
          : never
      : never
    : never,
] extends [never]
  ? false
  : true;

/**
 * 玉以外の玉方駒が打たれた歩（To）を捕獲して自玉を安全に保てるかを判定する。
 * 歩打ちは隣接王手のため合駒は不可能であり、捕獲か玉移動のみが合法応手となる。
 */
type HasNonKingCaptureOfDroppedPawn<
  AfterBoard extends Board,
  DefSide extends Side,
  KingSq extends Square,
  PawnSq extends Square,
  Capturers extends Square,
> = [
  Capturers extends Square
    ? [Capturers] extends [KingSq]
      ? never
      : MovePiece<AfterBoard, Capturers, PawnSq, false> extends infer CapBoard extends Board
        ? [CapBoard] extends [never]
          ? never
          : IsInCheckOnBoard<CapBoard, DefSide> extends false
            ? Capturers
            : never
        : never
    : never,
] extends [never]
  ? false
  : true;

/**
 * 歩を `To` に打つ手が「打ち歩詰め」に該当するかを判定する（探索エンジン非依存）。
 * - 相手玉の真正面（1マス前）への歩打ちでない場合は即座に `false`
 * - 歩を打った直後の盤面で、相手玉の移動または玉以外の駒による捕獲（ピンされていないもの）が
 *   1つも存在しない場合に `true`
 */
export type IsDropPawnMate<
  B extends Board,
  Attacker extends Side,
  To extends Square,
> = [B] extends [never]
  ? false
  : [Attacker] extends [never]
    ? false
    : [To] extends [never]
      ? false
      : IsUnion<B> extends true
        ? false
        : IsUnion<Attacker> extends true
          ? false
          : IsUnion<To> extends true
            ? false
            : Opponent<Attacker> extends infer Defender extends Side
              ? FindKing<B, Defender> extends infer DefKingSq extends Square
                ? [DefKingSq] extends [never]
                  ? false
                  : IsUnion<DefKingSq> extends true
                    ? false
                    : // 歩打ちが王手になるのは相手玉の正面1マスのみ
                      ([Attacker] extends ["b"]
                        ? OffsetSquare<To, 0, -1>
                        : OffsetSquare<To, 0, 1>) extends infer FrontSq
                      ? [FrontSq] extends [DefKingSq]
                        ? [DefKingSq] extends [FrontSq]
                          ? PutPiece<
                              B,
                              To,
                              `${Attacker}P`
                            > extends infer AfterBoard extends Board
                            ? [AfterBoard] extends [never]
                              ? false
                              : HasKingEscapeFromPawnDrop<
                                    AfterBoard,
                                    Defender,
                                    DefKingSq,
                                    PieceDestinationsFrom<
                                      AfterBoard,
                                      DefKingSq,
                                      `${Defender}K`
                                    >
                                  > extends true
                                ? false
                                : HasNonKingCaptureOfDroppedPawn<
                                      AfterBoard,
                                      Defender,
                                      DefKingSq,
                                      To,
                                      AttackersOfSquareOnBoard<
                                        AfterBoard,
                                        To,
                                        Defender
                                      >
                                    > extends true
                                  ? false
                                  : true
                            : false
                          : false
                        : false
                      : false
                : false
              : false;

/**
 * 駒打ちの疑似合法条件（所持・空きマス・行き所のない駒禁止・二歩禁止）を満たすかを判定する。
 * 自玉放置および打ち歩詰めは含まない。
 */
export type CanPseudoLegalDrop<
  P extends Position,
  K extends HandKind,
  To extends Square,
> = [P] extends [never]
  ? false
  : [K] extends [never]
    ? false
    : [To] extends [never]
      ? false
      : IsUnion<P> extends true
        ? false
        : IsUnion<K> extends true
          ? false
          : IsUnion<To> extends true
            ? false
            : IsUnion<P["turn"]> extends true
              ? false
              : HasInHand<P["hands"][P["turn"]], K> extends true
                ? To extends keyof P["board"]
                  ? [P["board"][To]] extends [undefined]
                    ? IsImmobileDrop<P["turn"], K, To> extends true
                      ? false
                      : [K] extends ["P"]
                        ? IsDoublePawnDrop<P["board"], P["turn"], To> extends true
                          ? false
                          : true
                        : true
                    : false
                  : IsImmobileDrop<P["turn"], K, To> extends true
                    ? false
                    : [K] extends ["P"]
                      ? IsDoublePawnDrop<P["board"], P["turn"], To> extends true
                        ? false
                        : true
                      : true
                : false;

/**
 * 駒打ちが将棋のすべての合法条件（所持・空きマス・行き所のない駒・二歩・自玉放置・打ち歩詰め）を満たすかを判定する。
 */
export type CanLegalDrop<
  P extends Position,
  K extends HandKind,
  To extends Square,
> = CanPseudoLegalDrop<P, K, To> extends true
  ? PutPiece<
      P["board"],
      To,
      `${P["turn"]}${K}`
    > extends infer NextBoard extends Board
    ? [NextBoard] extends [never]
      ? false
      : IsInCheckOnBoard<NextBoard, P["turn"]> extends true
        ? false
        : [K] extends ["P"]
          ? IsDropPawnMate<P["board"], P["turn"], To> extends true
            ? false
            : true
          : true
    : false
  : false;
