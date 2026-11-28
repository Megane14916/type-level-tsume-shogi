import type { File, Rank } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, EmptyBoard } from "../position/board";
import type { AddToHand, EmptyHand, Hand } from "../position/hand";
import type { FillDefenderHand } from "../position/inventory";
import type { HandKind, Opponent, Piece, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { ValidatePosition, ValidationError } from "../position/validate";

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
 * SFEN 文字列を詰将棋用局面として解析・妥当性検証し、残り駒を玉方の持ち駒として補完する。
 * 不正な SFEN や盤面制約違反の場合は `{ status: "invalid-position"; reason: ... }` を返す。
 */
export type ParseTsumeSFEN<S extends string> = ParseSFENResult<S> extends infer R
  ? R extends { ok: true; position: infer Pos extends Position }
    ? ValidatePosition<
        Pos,
        { mode: "tsume"; defender: Opponent<Pos["turn"]> }
      > extends infer Val
      ? Val extends { valid: false; reason: infer Reason extends ValidationError }
        ? { status: "invalid-position"; reason: Reason }
        : Val extends { valid: true; position: infer ValidPos extends Position }
          ? FillDefenderHand<
              ValidPos,
              Opponent<ValidPos["turn"]>
            > extends infer Filled extends Position
            ? [Filled] extends [never]
              ? { status: "invalid-position"; reason: "piece-limit-exceeded" }
              : Filled
            : { status: "invalid-position"; reason: "piece-limit-exceeded" }
          : { status: "invalid-position"; reason: "invalid-position" }
      : { status: "invalid-position"; reason: "invalid-position" }
    : R extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends SFENParseError;
        }
      ? { status: "invalid-position"; reason: Reason }
      : { status: "invalid-position"; reason: "invalid-sfen-format" }
  : { status: "invalid-position"; reason: "invalid-sfen-format" };
