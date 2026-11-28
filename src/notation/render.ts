import type { Rank } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board } from "../position/board";
import type { Hand, TotalHandCount } from "../position/hand";
import type { HandKind, Piece, Side } from "../position/piece";
import type { Move, NormalizePosition, Position } from "../position/position";
import type { ParseSFENResult } from "./sfen";
import type { ApplyMoves } from "./usi";

type RankLabelMap = {
  a: "一";
  b: "二";
  c: "三";
  d: "四";
  e: "五";
  f: "六";
  g: "七";
  h: "八";
  i: "九";
};

type PieceLabelMap = {
  bP: "歩";
  bL: "香";
  bN: "桂";
  bS: "銀";
  bG: "金";
  bB: "角";
  bR: "飛";
  bK: "玉";
  "b+P": "と";
  "b+L": "杏";
  "b+N": "圭";
  "b+S": "全";
  "b+B": "馬";
  "b+R": "龍";
  wP: "v歩";
  wL: "v香";
  wN: "v桂";
  wS: "v銀";
  wG: "v金";
  wB: "v角";
  wR: "v飛";
  wK: "v玉";
  "w+P": "vと";
  "w+L": "v杏";
  "w+N": "v圭";
  "w+S": "v全";
  "w+B": "v馬";
  "w+R": "v龍";
};

type HandKindLabelMap = {
  R: "飛";
  B: "角";
  G: "金";
  S: "銀";
  N: "桂";
  L: "香";
  P: "歩";
};

type RenderCell<B extends Board, Sq extends string> = [Sq] extends [keyof B]
  ? [B[Sq]] extends [never]
    ? "・"
    : [B[Sq]] extends [Piece]
      ? PieceLabelMap[B[Sq]]
      : "・"
  : "・";

type JoinRow<
  Label extends string,
  C9 extends string,
  C8 extends string,
  C7 extends string,
  C6 extends string,
  C5 extends string,
  C4 extends string,
  C3 extends string,
  C2 extends string,
  C1 extends string,
> = `${Label}  ${C9} ${C8} ${C7} ${C6} ${C5} ${C4} ${C3} ${C2} ${C1}`;

type RenderRow<B extends Board, R extends Rank> = JoinRow<
  RankLabelMap[R],
  RenderCell<B, `9${R}`>,
  RenderCell<B, `8${R}`>,
  RenderCell<B, `7${R}`>,
  RenderCell<B, `6${R}`>,
  RenderCell<B, `5${R}`>,
  RenderCell<B, `4${R}`>,
  RenderCell<B, `3${R}`>,
  RenderCell<B, `2${R}`>,
  RenderCell<B, `1${R}`>
>;

type JoinBoardLines<
  L1 extends string,
  L2 extends string,
  L3 extends string,
  L4 extends string,
  L5 extends string,
  L6 extends string,
  L7 extends string,
  L8 extends string,
  L9 extends string,
> = `${L1}\n${L2}\n${L3}\n${L4}\n${L5}\n${L6}\n${L7}\n${L8}\n${L9}`;

type RenderBoard<B extends Board> = JoinBoardLines<
  RenderRow<B, "a">,
  RenderRow<B, "b">,
  RenderRow<B, "c">,
  RenderRow<B, "d">,
  RenderRow<B, "e">,
  RenderRow<B, "f">,
  RenderRow<B, "g">,
  RenderRow<B, "h">,
  RenderRow<B, "i">
>;

type RenderSingleHandToken<
  K extends HandKind,
  N extends number,
> = [N] extends [0]
  ? ""
  : [N] extends [1]
    ? HandKindLabelMap[K]
    : `${HandKindLabelMap[K]}${N}`;

type JoinTokens<A extends string, B extends string> = [A] extends [""]
  ? B
  : [B] extends [""]
    ? A
    : `${A} ${B}`;

type RenderHandTokens<H extends Hand> = JoinTokens<
  JoinTokens<
    JoinTokens<
      RenderSingleHandToken<"R", H["R"]>,
      RenderSingleHandToken<"B", H["B"]>
    >,
    JoinTokens<
      RenderSingleHandToken<"G", H["G"]>,
      RenderSingleHandToken<"S", H["S"]>
    >
  >,
  JoinTokens<
    JoinTokens<
      RenderSingleHandToken<"N", H["N"]>,
      RenderSingleHandToken<"L", H["L"]>
    >,
    RenderSingleHandToken<"P", H["P"]>
  >
> extends infer Res extends string
  ? [Res] extends [""]
    ? "なし"
    : Res
  : "なし";

type RenderTurn<S extends Side> = [S] extends ["b"] ? "先手" : "後手";

type FormatHandsSection<
  WTotal extends number,
  BText extends string,
  WText extends string,
> = [WTotal] extends [0]
  ? `持ち駒：${BText}`
  : `先手持駒：${BText}\n後手持駒：${WText}`;

type FormatPositionString<
  BoardStr extends string,
  HandsStr extends string,
  TurnStr extends string,
> = `    9 8 7 6 5 4 3 2 1\n${BoardStr}\n\n${HandsStr}\n手番：${TurnStr}`;

type RenderPositionCore<P extends Position> = FormatPositionString<
  RenderBoard<P["board"]>,
  FormatHandsSection<
    TotalHandCount<P["hands"]["w"]>,
    RenderHandTokens<P["hands"]["b"]>,
    RenderHandTokens<P["hands"]["w"]>
  >,
  RenderTurn<P["turn"]>
>;

/**
 * 局面（`Position`）または SFEN 文字列を、改行を含む文字列リテラル型として盤面表示する。
 * 不正な入力や Union・`never` の場合は `never`。
 */
export type Render<Input extends Position | string> = [Input] extends [never]
  ? never
  : IsUnion<Input> extends true
    ? never
    : [Input] extends [string]
      ? ParseSFENResult<Input> extends {
          ok: true;
          position: infer Pos extends Position;
        }
        ? RenderPositionCore<Pos>
        : never
      : [Input] extends [Position]
        ? NormalizePosition<Input> extends infer Norm extends Position
          ? [Norm] extends [never]
            ? never
            : RenderPositionCore<Norm>
          : never
        : never;

/**
 * 局面（`Position` または SFEN 文字列）に指定手順（構造化 `Move` または USI 文字列）を適用した
 * 途中／最終局面を文字列リテラル型として表示する。
 */
export type RenderAfterMoves<
  Input extends Position | string,
  Moves extends readonly (Move | string)[],
> = [Input] extends [never]
  ? never
  : IsUnion<Input> extends true
    ? never
    : ([Input] extends [string]
        ? ParseSFENResult<Input> extends {
            ok: true;
            position: infer Pos extends Position;
          }
          ? Pos
          : never
        : [Input] extends [Position]
          ? Input
          : never) extends infer StartPos extends Position
      ? [StartPos] extends [never]
        ? never
        : ApplyMoves<StartPos, Moves> extends infer EndPos extends Position
          ? [EndPos] extends [never]
            ? never
            : RenderPositionCore<EndPos>
          : never
      : never;
