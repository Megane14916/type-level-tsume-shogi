import type { All } from "../core/boolean";
import type { File, Rank } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, EmptyBoard } from "../position/board";
import type { AddToHand, EmptyHand, Hand } from "../position/hand";
import type {
  FillDefenderHandUnchecked,
  IsInventoryWithinLimitsUnchecked,
} from "../position/inventory";
import type { HandKind, Opponent, Piece, Side } from "../position/piece";
import type {
  IsValidTurn,
  NormalizePosition,
  Position,
} from "../position/position";
import type {
  HasDoublePawn,
  HasImmobilePieces,
  ValidatePosition,
  ValidationError,
  ValidationMode,
} from "../position/validate";
import type { IsInCheckUnchecked } from "../rules/check";

/**
 * SFEN 解析エラー理由。
 */
export type SFENParseError =
  | "invalid-sfen-format"
  | "invalid-sfen-board"
  | "invalid-sfen-turn"
  | "invalid-sfen-hand"
  | "invalid-sfen-move-number"
  | ValidationError;

/**
 * SFEN 解析結果の判別可能 Union。
 */
export type ParseSFENOutcome =
  | {
      ok: true;
      position: Position;
      moveNumber: string;
    }
  | {
      ok: false;
      status: "invalid-position";
      reason: SFENParseError;
    };

type UnpromotedSFENPieceMap = {
  P: "bP";
  L: "bL";
  N: "bN";
  S: "bS";
  G: "bG";
  B: "bB";
  R: "bR";
  K: "bK";
  p: "wP";
  l: "wL";
  n: "wN";
  s: "wS";
  g: "wG";
  b: "wB";
  r: "wR";
  k: "wK";
};

type PromotedSFENPieceMap = {
  P: "b+P";
  L: "b+L";
  N: "b+N";
  S: "b+S";
  B: "b+B";
  R: "b+R";
  p: "w+P";
  l: "w+L";
  n: "w+N";
  s: "w+S";
  b: "w+B";
  r: "w+R";
};

type HandSFENCharMap = {
  P: readonly ["b", "P"];
  L: readonly ["b", "L"];
  N: readonly ["b", "N"];
  S: readonly ["b", "S"];
  G: readonly ["b", "G"];
  B: readonly ["b", "B"];
  R: readonly ["b", "R"];
  p: readonly ["w", "P"];
  l: readonly ["w", "L"];
  n: readonly ["w", "N"];
  s: readonly ["w", "S"];
  g: readonly ["w", "G"];
  b: readonly ["w", "B"];
  r: readonly ["w", "R"];
};

type EmptyDigit = "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

/**
 * SFEN の1段は左（9筋）から右（1筋）へ読む。残余筋リストから N マス進める。
 */
type SkipFiles<
  Rem extends readonly File[],
  D extends EmptyDigit,
> = D extends "1"
  ? Rem extends readonly [File, ...infer R extends readonly File[]]
    ? R
    : never
  : D extends "2"
    ? Rem extends readonly [File, File, ...infer R extends readonly File[]]
      ? R
      : never
    : D extends "3"
      ? Rem extends readonly [
          File,
          File,
          File,
          ...infer R extends readonly File[],
        ]
        ? R
        : never
      : D extends "4"
        ? Rem extends readonly [
            File,
            File,
            File,
            File,
            ...infer R extends readonly File[],
          ]
          ? R
          : never
        : D extends "5"
          ? Rem extends readonly [
              File,
              File,
              File,
              File,
              File,
              ...infer R extends readonly File[],
            ]
            ? R
            : never
          : D extends "6"
            ? Rem extends readonly [
                File,
                File,
                File,
                File,
                File,
                File,
                ...infer R extends readonly File[],
              ]
              ? R
              : never
            : D extends "7"
              ? Rem extends readonly [
                  File,
                  File,
                  File,
                  File,
                  File,
                  File,
                  File,
                  ...infer R extends readonly File[],
                ]
                ? R
                : never
              : D extends "8"
                ? Rem extends readonly [
                    File,
                    File,
                    File,
                    File,
                    File,
                    File,
                    File,
                    File,
                    ...infer R extends readonly File[],
                  ]
                  ? R
                  : never
                : D extends "9"
                  ? Rem extends readonly [
                      File,
                      File,
                      File,
                      File,
                      File,
                      File,
                      File,
                      File,
                      File,
                      ...infer R extends readonly File[],
                    ]
                    ? R
                    : never
                  : never;

type FullFilesDesc = readonly [9, 8, 7, 6, 5, 4, 3, 2, 1];
type AllRanksTuple = readonly ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

type PutSquareFast<B extends Board, Sq extends string, P extends Piece> = {
  [K in keyof B | Sq]: K extends Sq ? P : K extends keyof B ? B[K] : never;
};

type ParseRank<
  Str extends string,
  R extends Rank,
  RemFiles extends readonly File[] = FullFilesDesc,
  Acc extends Board = EmptyBoard,
  PrevWasDigit extends boolean = false,
> = Str extends ""
  ? RemFiles extends readonly []
    ? Acc
    : never
  : Str extends `+${infer PChar}${infer Rest}`
    ? PChar extends keyof PromotedSFENPieceMap
      ? RemFiles extends readonly [
          infer F extends File,
          ...infer NextFiles extends readonly File[],
        ]
        ? ParseRank<
            Rest,
            R,
            NextFiles,
            PutSquareFast<Acc, `${F}${R}`, PromotedSFENPieceMap[PChar]>,
            false
          >
        : never
      : never
    : Str extends `${infer Ch}${infer Rest}`
      ? Ch extends EmptyDigit
        ? PrevWasDigit extends true
          ? // 連続数字（例: "45"）は SFEN 仕様上不正
            never
          : SkipFiles<RemFiles, Ch> extends infer NextFiles extends readonly File[]
            ? [NextFiles] extends [never]
              ? never
              : ParseRank<Rest, R, NextFiles, Acc, true>
            : never
        : Ch extends keyof UnpromotedSFENPieceMap
          ? RemFiles extends readonly [
              infer F extends File,
              ...infer NextFiles extends readonly File[],
            ]
            ? ParseRank<
                Rest,
                R,
                NextFiles,
                PutSquareFast<Acc, `${F}${R}`, UnpromotedSFENPieceMap[Ch]>,
                false
              >
            : never
          : never
      : never;

type MergeBoards<A extends Board, B extends Board> = {
  [K in keyof A | keyof B]: K extends keyof B
    ? B[K]
    : K extends keyof A
      ? A[K]
      : never;
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

type ParseBoardRanks<
  Str extends string,
  Rs extends readonly Rank[] = AllRanksTuple,
  Acc extends Board = EmptyBoard,
> = Rs extends readonly [
  infer R extends Rank,
  ...infer RestRanks extends readonly Rank[],
]
  ? RestRanks extends readonly []
    ? // 最終段（i段）には "/" を含んではならない
      Str extends `${string}/${string}`
      ? never
      : ParseRank<Str, R> extends infer RankBoard extends Board
        ? [RankBoard] extends [never]
          ? never
          : [keyof RankBoard] extends [never]
            ? Acc
            : MergeBoards<Acc, RankBoard>
        : never
    : Str extends `${infer RankStr}/${infer RestStr}`
      ? ParseRank<RankStr, R> extends infer RankBoard extends Board
        ? [RankBoard] extends [never]
          ? never
          : ParseBoardRanks<
              RestStr,
              RestRanks,
              [keyof RankBoard] extends [never]
                ? Acc
                : MergeBoards<Acc, RankBoard>
            >
        : never
      : never
  : never;

type DigitChar = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

/**
 * 持ち駒枚数文字列（"2"〜"18"）を非負整数リテラル型に変換する。
 * SFEN 仕様上 "0"・"1"・先頭ゼロ・19以上は不正。
 */
type HandCountMap = {
  "2": 2;
  "3": 3;
  "4": 4;
  "5": 5;
  "6": 6;
  "7": 7;
  "8": 8;
  "9": 9;
  "10": 10;
  "11": 11;
  "12": 12;
  "13": 13;
  "14": 14;
  "15": 15;
  "16": 16;
  "17": 17;
  "18": 18;
};

type ExtractDigits<
  Str extends string,
  Acc extends string = "",
> = Str extends `${infer D extends DigitChar}${infer Rest}`
  ? ExtractDigits<Rest, `${Acc}${D}`>
  : readonly [Acc, Str];

type ParseHandsTokens<
  Str extends string,
  BHand extends Hand = EmptyHand,
  WHand extends Hand = EmptyHand,
  Seen extends string = never,
> = Str extends ""
  ? { b: BHand; w: WHand }
  : ExtractDigits<Str> extends readonly [
        infer NumStr extends string,
        infer AfterNum extends string,
      ]
    ? AfterNum extends `${infer PChar}${infer Rest}`
      ? PChar extends keyof HandSFENCharMap
        ? PChar extends Seen
          ? // 同一持ち駒種の重複指定（例: "GG", "2PP"）は SFEN 仕様上不正
            never
          : (NumStr extends ""
              ? 1
              : NumStr extends keyof HandCountMap
                ? HandCountMap[NumStr]
                : never) extends infer Count extends number
            ? [Count] extends [never]
              ? never
              : HandSFENCharMap[PChar] extends readonly [
                    infer S extends Side,
                    infer K extends HandKind,
                  ]
                ? [S] extends ["b"]
                  ? AddToHand<BHand, K, Count> extends infer NextB extends Hand
                    ? [NextB] extends [never]
                      ? never
                      : ParseHandsTokens<Rest, NextB, WHand, Seen | PChar>
                    : never
                  : AddToHand<WHand, K, Count> extends infer NextW extends Hand
                    ? [NextW] extends [never]
                      ? never
                      : ParseHandsTokens<Rest, BHand, NextW, Seen | PChar>
                    : never
                : never
            : never
        : never
      : never
    : never;

type ParseSFENHands<Str extends string> = Str extends "-"
  ? { b: EmptyHand; w: EmptyHand }
  : Str extends ""
    ? never
    : ParseHandsTokens<Str>;

type IsDigitsOnly<S extends string> = S extends ""
  ? false
  : S extends `${DigitChar}${infer Rest}`
    ? Rest extends ""
      ? true
      : IsDigitsOnly<Rest>
    : false;

type IsValidMoveNumber<S extends string> = S extends `0${string}`
  ? false
  : IsDigitsOnly<S>;

type SplitSFENFields<S extends string> =
  S extends `${infer BoardStr} ${infer TurnStr} ${infer HandsStr} ${infer MoveStr}`
    ? MoveStr extends `${string} ${string}`
      ? never
      : readonly [BoardStr, TurnStr, HandsStr, MoveStr]
    : never;

type ParseSFENCore<S extends string> = SplitSFENFields<S> extends infer Fields
  ? [Fields] extends [never]
    ? { ok: false; status: "invalid-position"; reason: "invalid-sfen-format" }
    : Fields extends readonly [
          infer BoardStr extends string,
          infer TurnStr extends string,
          infer HandsStr extends string,
          infer MoveStr extends string,
        ]
      ? ParseBoardRanks<BoardStr> extends infer B extends Board
        ? [B] extends [never]
          ? {
              ok: false;
              status: "invalid-position";
              reason: "invalid-sfen-board";
            }
          : TurnStr extends Side
            ? IsUnion<TurnStr> extends true
              ? {
                  ok: false;
                  status: "invalid-position";
                  reason: "invalid-sfen-turn";
                }
              : ParseSFENHands<HandsStr> extends infer H extends {
                    b: Hand;
                    w: Hand;
                  }
                ? [H] extends [never]
                  ? {
                      ok: false;
                      status: "invalid-position";
                      reason: "invalid-sfen-hand";
                    }
                  : IsValidMoveNumber<MoveStr> extends true
                    ? {
                        ok: true;
                        position: {
                          board: B;
                          hands: H;
                          turn: TurnStr;
                        };
                        moveNumber: MoveStr;
                      }
                    : {
                        ok: false;
                        status: "invalid-position";
                        reason: "invalid-sfen-move-number";
                      }
                : {
                    ok: false;
                    status: "invalid-position";
                    reason: "invalid-sfen-hand";
                  }
            : {
                ok: false;
                status: "invalid-position";
                reason: "invalid-sfen-turn";
              }
        : { ok: false; status: "invalid-position"; reason: "invalid-sfen-board" }
      : { ok: false; status: "invalid-position"; reason: "invalid-sfen-format" }
  : { ok: false; status: "invalid-position"; reason: "invalid-sfen-format" };

/**
 * SFEN 文字列を通常の将棋局面として解析し、詳細な判別可能 Union を返す。
 * 玉方の残り駒補完は行わない（詰将棋用補完は `ParseTsumeSFEN` と分離）。
 */
export type ParseSFENResult<S extends string> = [S] extends [never]
  ? { ok: false; status: "invalid-position"; reason: "invalid-sfen-format" }
  : string extends S
    ? { ok: false; status: "invalid-position"; reason: "invalid-sfen-format" }
    : IsUnion<S> extends true
      ? {
          ok: false;
          status: "invalid-position";
          reason: "invalid-sfen-format";
        }
      : ParseSFENCore<S>;

/**
 * SFEN 文字列を通常の将棋局面（`Position`）として解析する。
 * 不正な SFEN の場合は `{ status: "invalid-position"; reason: SFENParseError }` を返す。
 */
export type ParseSFEN<S extends string> = ParseSFENResult<S> extends infer R
  ? R extends { ok: true; position: infer Pos extends Position }
    ? Pos
    : R extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends SFENParseError;
        }
      ? { status: "invalid-position"; reason: Reason }
      : { status: "invalid-position"; reason: "invalid-sfen-format" }
  : { status: "invalid-position"; reason: "invalid-sfen-format" };

/**
 * SFEN / `Position` の共通局面解決オプション。
 * - `fillDefenderHand`: `true` のとき `ValidatePosition`（詰将棋／指定モード）後に玉方の残り駒を補完する。
 * - `mode`: `"tsume"`（玉方玉1枚必須・攻め方玉0〜1枚）または `"standard"`（双方玉1枚必須）。
 */
export type PositionResolveOptions = {
  fillDefenderHand?: boolean;
  mode?: ValidationMode;
};

type IsValidResolveFillSlot<Options extends PositionResolveOptions> =
  "fillDefenderHand" extends keyof Options
    ? [Options["fillDefenderHand"]] extends [never]
      ? false
      : [Options["fillDefenderHand"]] extends [undefined]
        ? true
        : [Options["fillDefenderHand"]] extends [boolean]
          ? IsUnion<Options["fillDefenderHand"]> extends true
            ? false
            : true
          : false
    : true;

type IsValidResolveModeSlot<Options extends PositionResolveOptions> =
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

/**
 * `PositionResolveOptions` の構造的妥当性を検証する。
 */
export type IsValidPositionResolveOptions<
  Options extends PositionResolveOptions,
> = [Options] extends [never]
  ? false
  : IsUnion<Options> extends true
    ? false
    : [Exclude<keyof Options, keyof PositionResolveOptions>] extends [never]
      ? All<
          [IsValidResolveFillSlot<Options>, IsValidResolveModeSlot<Options>]
        >
      : false;

type ResolveFillOption<
  Options extends PositionResolveOptions,
  DefaultFill extends boolean,
> = "fillDefenderHand" extends keyof Options
  ? [Options["fillDefenderHand"]] extends [undefined]
    ? DefaultFill
    : Options["fillDefenderHand"] extends boolean
      ? Options["fillDefenderHand"]
      : DefaultFill
  : DefaultFill;

type DefaultResolveMode = ValidationMode | "playable" | "none";

type ResolveModeOption<
  Options extends PositionResolveOptions,
  DefaultMode extends DefaultResolveMode,
> = "mode" extends keyof Options
  ? [Options["mode"]] extends [undefined]
    ? DefaultMode
    : Options["mode"] extends ValidationMode
      ? Options["mode"]
      : DefaultMode
  : DefaultMode;

type ValidatePlayablePosition<P extends Position> = NormalizePosition<
  P
> extends infer Norm extends Position
  ? [Norm] extends [never]
    ? { ok: false; status: "invalid-position"; reason: "invalid-position" }
    : IsInventoryWithinLimitsUnchecked<Norm> extends true
      ? HasImmobilePieces<Norm["board"]> extends false
        ? HasDoublePawn<Norm["board"]> extends false
          ? { ok: true; position: Norm }
          : { ok: false; status: "invalid-position"; reason: "double-pawn" }
        : { ok: false; status: "invalid-position"; reason: "immobile-piece" }
      : {
          ok: false;
          status: "invalid-position";
          reason: "piece-limit-exceeded";
        }
  : { ok: false; status: "invalid-position"; reason: "invalid-position" };

/**
 * 通常将棋モード（`mode: "standard"`）における対局局面としての合法性検証。
 * 手番ではない側の玉（`Opponent<turn>`）が王手を受けている局面（双方の玉が隣接している局面・
 * 双方の玉が同時に王手されている局面を含む）を拒否し、手番側の玉のみが王手されている正常局面は許容する。
 */
type CheckStandardTurnLegality<ValidPos extends Position> =
  IsInCheckUnchecked<
    ValidPos["board"],
    Opponent<ValidPos["turn"]>
  > extends true
    ? { ok: false; status: "invalid-position"; reason: "invalid-position" }
    : { ok: true; position: ValidPos };

type FinalizeResolvedPosition<
  RawPos extends Position,
  Fill extends boolean,
  Mode extends DefaultResolveMode,
> = [Fill] extends [true]
  ? ValidatePosition<
      RawPos,
      {
        mode: [Mode] extends ["standard"] ? "standard" : "tsume";
        defender: IsValidTurn<RawPos["turn"]> extends true
          ? Opponent<RawPos["turn"]>
          : "w";
      }
    > extends infer Val
    ? Val extends { valid: false; reason: infer Reason extends ValidationError }
      ? { ok: false; status: "invalid-position"; reason: Reason }
      : Val extends { valid: true; position: infer ValidPos extends Position }
        ? ([Mode] extends ["standard"]
            ? IsInCheckUnchecked<
                ValidPos["board"],
                Opponent<ValidPos["turn"]>
              >
            : false) extends true
          ? {
              ok: false;
              status: "invalid-position";
              reason: "invalid-position";
            }
          : FillDefenderHandUnchecked<
                ValidPos,
                Opponent<ValidPos["turn"]>
              > extends infer Filled extends Position
            ? [Filled] extends [never]
              ? {
                  ok: false;
                  status: "invalid-position";
                  reason: "piece-limit-exceeded";
                }
              : { ok: true; position: Filled }
            : {
                ok: false;
                status: "invalid-position";
                reason: "piece-limit-exceeded";
              }
        : { ok: false; status: "invalid-position"; reason: "invalid-position" }
    : { ok: false; status: "invalid-position"; reason: "invalid-position" }
  : [Mode] extends [ValidationMode]
    ? ValidatePosition<
        RawPos,
        {
          mode: Mode;
          defender: IsValidTurn<RawPos["turn"]> extends true
            ? Opponent<RawPos["turn"]>
            : "w";
        }
      > extends infer Val
      ? Val extends {
          valid: false;
          reason: infer Reason extends ValidationError;
        }
        ? { ok: false; status: "invalid-position"; reason: Reason }
        : Val extends {
              valid: true;
              position: infer ValidPos extends Position;
            }
          ? [Mode] extends ["standard"]
            ? CheckStandardTurnLegality<ValidPos>
            : { ok: true; position: ValidPos }
          : {
              ok: false;
              status: "invalid-position";
              reason: "invalid-position";
            }
      : { ok: false; status: "invalid-position"; reason: "invalid-position" }
    : [Mode] extends ["playable"]
      ? ValidatePlayablePosition<RawPos>
      : NormalizePosition<RawPos> extends infer Norm extends Position
        ? [Norm] extends [never]
          ? {
              ok: false;
              status: "invalid-position";
              reason: "invalid-position";
            }
          : { ok: true; position: Norm }
        : { ok: false; status: "invalid-position"; reason: "invalid-position" };

/**
 * 内部利用専用の局面解決パイプライン（デフォルト補完・検証モードを注入可能）。
 * `src/index.ts` からは非公開とし、公開境界には 2 引数版の `ResolvePositionOutcome` / `ResolvePosition` を提供する。
 */
export type ResolvePositionOutcomeInternal<
  Input extends string | Position,
  Options extends PositionResolveOptions = {},
  DefaultFill extends boolean = false,
  DefaultMode extends DefaultResolveMode = "none",
> = [Input] extends [never]
  ? { ok: false; status: "invalid-position"; reason: "invalid-position" }
  : IsUnion<Input> extends true
    ? { ok: false; status: "invalid-position"; reason: "invalid-position" }
    : IsValidPositionResolveOptions<Options> extends true
      ? [Input] extends [string]
        ? ParseSFENResult<Input> extends infer Parsed
          ? Parsed extends {
              ok: false;
              status: "invalid-position";
              reason: infer Reason extends SFENParseError;
            }
            ? { ok: false; status: "invalid-position"; reason: Reason }
            : Parsed extends { ok: true; position: infer Pos extends Position }
              ? FinalizeResolvedPosition<
                  Pos,
                  ResolveFillOption<Options, DefaultFill>,
                  ResolveModeOption<Options, DefaultMode>
                >
              : {
                  ok: false;
                  status: "invalid-position";
                  reason: "invalid-sfen-format";
                }
          : {
              ok: false;
              status: "invalid-position";
              reason: "invalid-sfen-format";
            }
        : [Input] extends [Position]
          ? FinalizeResolvedPosition<
              Input,
              ResolveFillOption<Options, DefaultFill>,
              ResolveModeOption<Options, DefaultMode>
            >
          : {
              ok: false;
              status: "invalid-position";
              reason: "invalid-position";
            }
      : { ok: false; status: "invalid-position"; reason: "invalid-position" };

/**
 * SFEN 文字列または `Position` を指定オプション（`fillDefenderHand` / `mode`）に従って解決し、
 * 判別可能 Union（`{ ok: true; position }` / `{ ok: false; status: "invalid-position"; reason }`）を返す公開 API。
 */
export type ResolvePositionOutcome<
  Input extends string | Position,
  Options extends PositionResolveOptions = {},
> = ResolvePositionOutcomeInternal<Input, Options, false, "none">;

/**
 * SFEN 文字列または `Position` を指定オプション（`fillDefenderHand` / `mode`）に従って
 * 探索・盤面表示・手順適用で共通利用できる正規化済み `Position` へ変換する。
 * 不正時は `{ status: "invalid-position"; reason: SFENParseError }` を返す。
 */
export type ResolvePosition<
  Input extends string | Position,
  Options extends PositionResolveOptions = {},
> = ResolvePositionOutcome<Input, Options> extends infer R
  ? R extends { ok: true; position: infer Pos extends Position }
    ? Pos
    : R extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends SFENParseError;
        }
      ? { status: "invalid-position"; reason: Reason }
      : { status: "invalid-position"; reason: "invalid-position" }
  : { status: "invalid-position"; reason: "invalid-position" };

/**
 * SFEN 文字列を詰将棋用局面として解析・妥当性検証し、残り駒を玉方の持ち駒として補完する。
 * 共通の `ResolvePositionOutcomeInternal` を利用し、`Solve` と完全に同一の局面を生成する。
 */
export type ParseTsumeSFEN<S extends string> = ResolvePositionOutcomeInternal<
  S,
  { fillDefenderHand: true; mode: "tsume" },
  true,
  "tsume"
> extends infer R
  ? R extends { ok: true; position: infer Pos extends Position }
    ? Pos
    : R extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends SFENParseError;
        }
      ? { status: "invalid-position"; reason: Reason }
      : { status: "invalid-position"; reason: "invalid-sfen-format" }
  : { status: "invalid-position"; reason: "invalid-sfen-format" };
