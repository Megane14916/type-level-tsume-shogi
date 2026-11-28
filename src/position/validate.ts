import type { Gte, Inc, IsNonNegativeInteger, Lte } from "../core/arithmetic";
import type { All, Any } from "../core/boolean";
import type { File, Files, Rank, Ranks, Square } from "../core/coordinate";
import type { Equal, IsUnion } from "../core/types";
import type { Board, GetPiece } from "./board";
import type { Hand } from "./hand";
import type { CountBaseKindOnBoard, IsInventoryWithinLimits } from "./inventory";
import type { Piece, Side } from "./piece";
import type { NormalizePosition, Position } from "./position";

/**
 * 局面検証モード。
 * - "tsume": 詰将棋（玉方の玉が1枚必須、攻め方の玉は0または1枚）
 * - "standard": 通常将棋（先後それぞれ玉が1枚必須）
 */
export type ValidationMode = "tsume" | "standard";

/**
 * 局面検証オプション。
 * デフォルトは mode = "tsume", defender = "w"（FillDefenderHand と統一）。
 */
export type ValidateOptions = {
  mode?: ValidationMode;
  defender?: Side;
};

/**
 * 局面検証エラー理由。
 */
export type ValidationError =
  | "invalid-turn"
  | "invalid-board"
  | "invalid-hand"
  | "too-many-kings"
  | "missing-king"
  | "piece-limit-exceeded"
  | "immobile-piece"
  | "double-pawn";

/**
 * 局面検証結果。
 */
export type ValidationResult<P extends Position = Position> =
  | {
      valid: true;
      position: NormalizePosition<P>;
    }
  | {
      valid: false;
      reason: ValidationError;
    };

/**
 * 手番が具体的な単一リテラル型（"b" または "w"）であるかを判定する。
 */
export type HasValidTurn<T extends Side> = [T] extends [never]
  ? false
  : IsUnion<T> extends true
    ? false
    : true;

/**
 * 持ち駒のすべての駒種枚数が具体的な単一の非負整数リテラルであるかを判定する。
 */
export type HasValidHand<H extends Hand> = [H] extends [never]
  ? false
  : All<
      [
        IsNonNegativeInteger<H["P"]>,
        IsNonNegativeInteger<H["L"]>,
        IsNonNegativeInteger<H["N"]>,
        IsNonNegativeInteger<H["S"]>,
        IsNonNegativeInteger<H["G"]>,
        IsNonNegativeInteger<H["B"]>,
        IsNonNegativeInteger<H["R"]>,
      ]
    >;

/**
 * 盤面上のすべてのキー・値が具体的な単一の Square / Piece（または明示的な undefined のみ）であるかを判定する。
 * - never 値や省略可能駒プロパティ（Piece | undefined）、Union 駒は拒否する。
 */
export type HasValidBoardValues<B extends Board> = [B] extends [never]
  ? false
  : [
        {
          [K in keyof B]: K extends Square
            ? [B[K]] extends [never]
              ? "invalid"
              : [B[K]] extends [undefined]
                ? never
                : [B[K]] extends [Piece]
                  ? IsUnion<B[K]> extends true
                    ? "invalid"
                    : never
                  : "invalid"
            : "invalid";
        }[keyof B],
      ] extends [never]
    ? true
    : false;

type IsImmobileAt<P extends Piece, R extends Rank> = P extends "bP" | "bL"
  ? R extends "a"
    ? true
    : false
  : P extends "bN"
    ? R extends "a" | "b"
      ? true
      : false
    : P extends "wP" | "wL"
      ? R extends "i"
        ? true
        : false
      : P extends "wN"
        ? R extends "h" | "i"
          ? true
          : false
        : false;

/**
 * 盤上に行き所のない駒（先手の1段目歩香・1-2段目桂、後手の9段目歩香・8-9段目桂）が存在するかを判定する。
 */
export type HasImmobilePieces<B extends Board> = [B] extends [never]
  ? false
  : [
        {
          [K in keyof B]: K extends `${File}${infer R extends Rank}`
            ? [B[K]] extends [never]
              ? never
              : [B[K]] extends [Piece]
                ? IsImmobileAt<B[K], R> extends true
                  ? K
                  : never
                : never
            : never;
        }[keyof B],
      ] extends [never]
    ? false
    : true;

type CountUnpromotedPawnsInFile<
  B extends Board,
  S extends Side,
  F extends File,
  Rs extends readonly Rank[] = Ranks,
  Acc extends number = 0,
> = Rs extends readonly [
  infer R extends Rank,
  ...infer Rest extends readonly Rank[],
]
  ? Equal<GetPiece<B, `${F}${R}`>, `${S}P`> extends true
    ? CountUnpromotedPawnsInFile<B, S, F, Rest, Inc<Acc>>
    : CountUnpromotedPawnsInFile<B, S, F, Rest, Acc>
  : Acc;

/**
 * 指定筋に指定手番の未成歩が 2 枚以上ある（二歩）かを判定する。
 */
export type HasDoublePawnOnFile<
  B extends Board,
  S extends Side,
  F extends File,
> = [B] extends [never]
  ? false
  : [S] extends [never]
    ? false
    : [F] extends [never]
      ? false
      : Gte<CountUnpromotedPawnsInFile<B, S, F>, 2>;

type HasDoublePawnAcrossFiles<
  B extends Board,
  S extends Side,
  Fs extends readonly File[] = Files,
> = Fs extends readonly [
  infer F extends File,
  ...infer Rest extends readonly File[],
]
  ? HasDoublePawnOnFile<B, S, F> extends true
    ? true
    : HasDoublePawnAcrossFiles<B, S, Rest>
  : false;

/**
 * 指定手番（または双方）に二歩が存在するかを判定する。
 */
export type HasDoublePawn<B extends Board, S extends Side = Side> = [
  B,
] extends [never]
  ? false
  : [S] extends [never]
    ? false
    : [S] extends ["b"]
      ? HasDoublePawnAcrossFiles<B, "b">
      : [S] extends ["w"]
        ? HasDoublePawnAcrossFiles<B, "w">
        : Any<
            [
              HasDoublePawnAcrossFiles<B, "b">,
              HasDoublePawnAcrossFiles<B, "w">,
            ]
          >;

type ResolveMode<Options extends ValidateOptions> = Options extends {
  mode: infer M extends ValidationMode;
}
  ? M
  : "tsume";

type ResolveDefender<Options extends ValidateOptions> = Options extends {
  defender: infer D extends Side;
}
  ? D
  : "w";

type CheckKings<
  B extends Board,
  Mode extends ValidationMode,
  Defender extends Side,
> = CountBaseKindOnBoard<B, "K", "b"> extends infer BK extends number
  ? CountBaseKindOnBoard<B, "K", "w"> extends infer WK extends number
    ? All<[Lte<BK, 1>, Lte<WK, 1>]> extends false
      ? "too-many-kings"
      : Mode extends "standard"
        ? All<[BK extends 1 ? true : false, WK extends 1 ? true : false]> extends true
          ? "ok"
          : "missing-king"
        : Defender extends "w"
          ? WK extends 1
            ? "ok"
            : "missing-king"
          : BK extends 1
            ? "ok"
            : "missing-king"
    : "too-many-kings"
  : "too-many-kings";

/**
 * 局面の構造的妥当性を検証し、成功時は正規化済み局面、失敗時はエラー理由を返す。
 */
export type ValidatePosition<
  P extends Position,
  Options extends ValidateOptions = {},
> = [P] extends [never]
  ? { valid: false; reason: "invalid-board" }
  : HasValidTurn<P["turn"]> extends false
    ? { valid: false; reason: "invalid-turn" }
    : HasValidBoardValues<P["board"]> extends false
      ? { valid: false; reason: "invalid-board" }
      : All<
            [HasValidHand<P["hands"]["b"]>, HasValidHand<P["hands"]["w"]>]
          > extends false
        ? { valid: false; reason: "invalid-hand" }
        : CheckKings<
              P["board"],
              ResolveMode<Options>,
              ResolveDefender<Options>
            > extends infer KingStatus
          ? KingStatus extends "too-many-kings" | "missing-king"
            ? { valid: false; reason: KingStatus }
            : IsInventoryWithinLimits<P> extends false
              ? { valid: false; reason: "piece-limit-exceeded" }
              : HasImmobilePieces<P["board"]> extends true
                ? { valid: false; reason: "immobile-piece" }
                : HasDoublePawn<P["board"]> extends true
                  ? { valid: false; reason: "double-pawn" }
                  : { valid: true; position: NormalizePosition<P> }
          : { valid: false; reason: "invalid-board" };

/**
 * 局面が構造的に妥当であるかを真偽値で判定する。
 */
export type IsValidPosition<
  P extends Position,
  Options extends ValidateOptions = {},
> = ValidatePosition<P, Options>["valid"];
