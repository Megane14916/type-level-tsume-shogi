import type { Gte, Inc, Lte } from "../core/arithmetic";
import type { All, Any } from "../core/boolean";
import type { File, Files, Rank, Ranks } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, IsValidBoardInput } from "./board";
import type { Hand, IsValidHandInput } from "./hand";
import type {
  CountBaseKindOnBoard,
  IsInventoryWithinLimitsUnchecked,
} from "./inventory";
import type { Piece, Side } from "./piece";
import type {
  IsValidHandsStructure,
  IsValidTurn,
  NormalizePositionUnchecked,
  Position,
} from "./position";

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
  | "invalid-position"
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
      position: NormalizePositionUnchecked<P>;
    }
  | {
      valid: false;
      reason: ValidationError;
    };

/**
 * 手番が具体的な単一リテラル型（`"b"` または `"w"`）であるかを判定する。
 */
export type HasValidTurn<T extends Side> = IsValidTurn<T>;

/**
 * 持ち駒が構造的に妥当な単一の `Hand` であるかを判定する。
 */
export type HasValidHand<H extends Hand> = IsValidHandInput<H>;

/**
 * 盤面が構造的に妥当な単一の `Board` であるかを判定する。
 * - 盤面自体の Union、`Square` 以外の不正キー、`never` 値、省略可能な駒、Union 駒を拒否する。
 */
export type HasValidBoardValues<B extends Board> = IsValidBoardInput<B>;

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
 * 単一盤上に行き所のない駒（先手の1段目歩香・1-2段目桂、後手の9段目歩香・8-9段目桂）が存在するかを判定する。
 * 盤面自体が Union の場合は単一盤面契約違反として `never` を返す。
 */
export type HasImmobilePieces<B extends Board> = [B] extends [never]
  ? false
  : IsUnion<B> extends true
    ? never
    : [
          {
            [K in keyof B]-?: K extends `${File}${infer R extends Rank}`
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
  ? `${F}${R}` extends keyof B
    ? [B[`${F}${R}`]] extends [never]
      ? CountUnpromotedPawnsInFile<B, S, F, Rest, Acc>
      : [B[`${F}${R}`]] extends [`${S}P`]
        ? CountUnpromotedPawnsInFile<B, S, F, Rest, Inc<Acc>>
        : CountUnpromotedPawnsInFile<B, S, F, Rest, Acc>
    : CountUnpromotedPawnsInFile<B, S, F, Rest, Acc>
  : Acc;

/**
 * 単一盤面の指定筋に指定手番の未成歩が 2 枚以上ある（二歩）かを判定する。
 * 盤面自体が Union の場合は単一盤面契約違反として `never` を返す。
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
      : IsUnion<B> extends true
        ? never
        : IsUnion<S> extends true
          ? never
          : IsUnion<F> extends true
            ? never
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
 * 単一盤面上で指定手番（または双方）に二歩が存在するかを判定する。
 * 盤面自体が Union の場合は単一盤面契約違反として `never` を返す。
 */
export type HasDoublePawn<B extends Board, S extends Side = Side> = [
  B,
] extends [never]
  ? false
  : [S] extends [never]
    ? false
    : IsUnion<B> extends true
      ? never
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

type IsValidModeSlot<Options extends ValidateOptions> =
  "mode" extends keyof Options
    ? [Options["mode"]] extends [never]
      ? false
      : [Options["mode"]] extends [undefined]
        ? true
        : [Options["mode"]] extends [ValidationMode]
          ? IsUnion<Options["mode"]> extends true
            ? false
            : true
          : false
    : true;

type IsValidDefenderSlot<Options extends ValidateOptions> =
  "defender" extends keyof Options
    ? [Options["defender"]] extends [never]
      ? false
      : [Options["defender"]] extends [undefined]
        ? true
        : [Options["defender"]] extends [Side]
          ? IsUnion<Options["defender"]> extends true
            ? false
            : true
          : false
    : true;

/**
 * `ValidateOptions` が構造的に妥当な単一オプションオブジェクトであるかを検証する。
 * - `never`、Union、`"mode" | "defender"` 以外の余剰キー、省略可能値（`T | undefined`）、Union 値を拒否
 * - キー省略および明示的な `undefined` のみのスロットは許容
 */
export type IsValidValidateOptions<Options extends ValidateOptions> = [
  Options,
] extends [never]
  ? false
  : IsUnion<Options> extends true
    ? false
    : [Exclude<keyof Options, "mode" | "defender">] extends [never]
      ? All<[IsValidModeSlot<Options>, IsValidDefenderSlot<Options>]>
      : false;

type ResolveModeUnchecked<Options extends ValidateOptions> =
  "mode" extends keyof Options
    ? [Options["mode"]] extends [undefined]
      ? "tsume"
      : Options["mode"] extends ValidationMode
        ? Options["mode"]
        : "tsume"
    : "tsume";

type ResolveDefenderUnchecked<Options extends ValidateOptions> =
  "defender" extends keyof Options
    ? [Options["defender"]] extends [undefined]
      ? "w"
      : Options["defender"] extends Side
        ? Options["defender"]
        : "w"
    : "w";

type CheckKings<
  B extends Board,
  Mode extends ValidationMode,
  Defender extends Side,
> = [Mode] extends [never]
  ? "invalid"
  : [Defender] extends [never]
    ? "invalid"
    : CountBaseKindOnBoard<B, "K", "b"> extends infer BK extends number
      ? CountBaseKindOnBoard<B, "K", "w"> extends infer WK extends number
        ? All<[Lte<BK, 1>, Lte<WK, 1>]> extends true
          ? [Mode] extends ["standard"]
            ? All<
                [[BK] extends [1] ? true : false, [WK] extends [1] ? true : false]
              > extends true
              ? "ok"
              : "missing-king"
            : [Defender] extends ["w"]
              ? [WK] extends [1]
                ? "ok"
                : "missing-king"
              : [BK] extends [1]
                ? "ok"
                : "missing-king"
          : "too-many-kings"
        : "too-many-kings"
      : "too-many-kings";

/**
 * 単一局面の構造的妥当性および将棋ルール上の基本制約を検証する。
 * すべての検証は正規化前の入力に対して実施し、成功時のみ正規化済み局面を返す。
 * 局面・盤面・持ち駒・手番・オプションのいずれかが `never` または曖昧な Union の場合は失敗として拒否する。
 */
export type ValidatePosition<
  P extends Position,
  Options extends ValidateOptions = {},
> = [P] extends [never]
  ? { valid: false; reason: "invalid-position" }
  : IsUnion<P> extends true
    ? { valid: false; reason: "invalid-position" }
    : IsValidValidateOptions<Options> extends true
      ? [Exclude<keyof P, "board" | "hands" | "turn">] extends [never]
        ? HasValidTurn<P["turn"]> extends true
          ? HasValidBoardValues<P["board"]> extends true
            ? IsValidHandsStructure<P["hands"]> extends true
              ? CheckKings<
                  P["board"],
                  ResolveModeUnchecked<Options>,
                  ResolveDefenderUnchecked<Options>
                > extends infer KingStatus
                ? [KingStatus] extends ["too-many-kings" | "missing-king"]
                  ? { valid: false; reason: KingStatus }
                  : [KingStatus] extends ["ok"]
                    ? IsInventoryWithinLimitsUnchecked<P> extends true
                      ? HasImmobilePieces<P["board"]> extends false
                        ? HasDoublePawn<P["board"]> extends false
                          ? {
                              valid: true;
                              position: NormalizePositionUnchecked<P>;
                            }
                          : { valid: false; reason: "double-pawn" }
                        : { valid: false; reason: "immobile-piece" }
                      : { valid: false; reason: "piece-limit-exceeded" }
                    : { valid: false; reason: "invalid-position" }
                : { valid: false; reason: "invalid-position" }
              : { valid: false; reason: "invalid-hand" }
            : { valid: false; reason: "invalid-board" }
          : { valid: false; reason: "invalid-turn" }
        : { valid: false; reason: "invalid-position" }
      : { valid: false; reason: "invalid-position" };

/**
 * 単一局面が構造的および基本ルール上妥当であるかを真偽値で判定する。
 */
export type IsValidPosition<
  P extends Position,
  Options extends ValidateOptions = {},
> = ValidatePosition<P, Options>["valid"];
