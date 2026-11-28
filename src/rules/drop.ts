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
import type { Board, MovePiece, PutPiece } from "../position/board";
import type { HasInHand } from "../position/hand";
import type { HandKind, Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type {
  AttackersOfSquareUnchecked,
  IsSquareAttackedUnchecked,
} from "./attack";
import type { FindKingUnchecked, IsInCheckUnchecked } from "./check";
import type { PieceDestinationsFrom } from "./movement";

/**
 * 単一手番・単一持ち駒種前提の「行き所のない駒」マス集合（内部用）。
 */
export type ImmobileDropSquaresUnchecked<S extends Side, K extends HandKind> = [
  S,
] extends ["b"]
  ? [K] extends ["P" | "L"]
    ? `${File}a`
    : [K] extends ["N"]
      ? `${File}${"a" | "b"}`
      : never
  : [K] extends ["P" | "L"]
    ? `${File}i`
    : [K] extends ["N"]
      ? `${File}${"h" | "i"}`
      : never;

/**
 * 指定手番・指定持ち駒種で「行き所のない駒」になる段のマス集合（O(1) 除外用）。
 */
export type ImmobileDropSquares<S extends Side, K extends HandKind> = [
  S,
] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : IsUnion<S> extends true
      ? never
      : IsUnion<K> extends true
        ? never
        : ImmobileDropSquaresUnchecked<S, K>;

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
            : [To] extends [ImmobileDropSquares<S, K>]
              ? true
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
 * 盤面上の指定手番の未成歩が存在する筋を 1 回のマップ型で一括抽出する（内部高速用）。
 */
export type UnpromotedPawnFilesUnchecked<B extends Board, S extends Side> = {
  [K in keyof B]-?: K extends `${infer F extends File}${Rank}`
    ? [B[K]] extends [never]
      ? never
      : [B[K]] extends [`${S}P`]
        ? F
        : never
    : never;
}[keyof B];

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
    ? MovePiece<
        AfterBoard,
        KingSq,
        Targets,
        false
      > extends infer EscBoard extends Board
      ? [EscBoard] extends [never]
        ? never
        : IsSquareAttackedUnchecked<
              EscBoard,
              Targets,
              Opponent<DefSide>
            > extends false
          ? Targets
          : never
      : never
    : never,
] extends [never]
  ? false
  : true;

/**
 * 玉以外の玉方駒が打たれた歩（PawnSq）を捕獲して自玉を安全に保てるかを判定する。
 * 歩打ちは隣接王手のため合駒は不可能であり、捕獲か玉移動のみが合法応手となる。
 * なお強制成りが必須な駒（例: 8-9段目の後手桂）でも、捕獲後の相手駒の利き・遮蔽は
 * 成り／不成で同一でありかつ強制成り対象駒は常に成れるため、Promote = false での自玉安全判定と厳密に等価。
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
      : MovePiece<
            AfterBoard,
            Capturers,
            PawnSq,
            false
          > extends infer CapBoard extends Board
        ? [CapBoard] extends [never]
          ? never
          : IsInCheckUnchecked<CapBoard, DefSide> extends false
            ? Capturers
            : never
        : never
    : never,
] extends [never]
  ? false
  : true;

/**
 * 相手玉に歩打ちで王手がかかる唯一のマス（相手玉の正面1マス）を返す（内部用）。
 */
export type PawnCheckDropSquareUnchecked<
  B extends Board,
  Attacker extends Side,
> = FindKingUnchecked<B, Opponent<Attacker>> extends infer DefKingSq extends Square
  ? [DefKingSq] extends [never]
    ? never
    : IsUnion<DefKingSq> extends true
      ? never
      : [Attacker] extends ["b"]
        ? OffsetSquare<DefKingSq, 0, 1>
        : OffsetSquare<DefKingSq, 0, -1>
  : never;

/**
 * 単一盤面・空きマス前提の高速な打ち歩詰め判定（内部用）。
 */
export type IsDropPawnMateUnchecked<
  B extends Board,
  Attacker extends Side,
  To extends Square,
> = Opponent<Attacker> extends infer Defender extends Side
  ? FindKingUnchecked<B, Defender> extends infer DefKingSq extends Square
    ? [DefKingSq] extends [never]
      ? false
      : IsUnion<DefKingSq> extends true
        ? false
        : ([Attacker] extends ["b"]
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
                          AttackersOfSquareUnchecked<AfterBoard, To, Defender>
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
 * 歩を `To` に打つ手が「打ち歩詰め」に該当するかを判定する（探索エンジン非依存）。
 * - `To` が空きマスでない場合や、相手玉の真正面（1マス前）でない場合は即座に `false`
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
            : To extends keyof B
              ? [B[To]] extends [never]
                ? false
                : [B[To]] extends [undefined]
                  ? IsDropPawnMateUnchecked<B, Attacker, To>
                  : false
              : IsDropPawnMateUnchecked<B, Attacker, To>;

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
                        : HasInHand<P["hands"][P["turn"]], K> extends true
                          ? To extends keyof P["board"]
                            ? [P["board"][To]] extends [never]
                              ? false
                              : [P["board"][To]] extends [undefined]
                                ? IsImmobileDrop<P["turn"], K, To> extends true
                                  ? false
                                  : [K] extends ["P"]
                                    ? IsDoublePawnDrop<
                                        P["board"],
                                        P["turn"],
                                        To
                                      > extends true
                                      ? false
                                      : true
                                    : true
                                : false
                            : IsImmobileDrop<P["turn"], K, To> extends true
                              ? false
                              : [K] extends ["P"]
                                ? IsDoublePawnDrop<
                                    P["board"],
                                    P["turn"],
                                    To
                                  > extends true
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
      : IsInCheckUnchecked<NextBoard, P["turn"]> extends true
        ? false
        : [K] extends ["P"]
          ? IsDropPawnMateUnchecked<P["board"], P["turn"], To> extends true
            ? false
            : true
          : true
    : false
  : false;
