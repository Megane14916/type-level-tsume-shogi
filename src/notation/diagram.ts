import type { File, Rank } from "../core/coordinate";
import type { Equal, IsUnion } from "../core/types";
import type { Board, EmptyBoard } from "../position/board";
import type { AddToHand, EmptyHand, Hand } from "../position/hand";
import type { HandKind, Piece, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { ValidationError } from "../position/validate";
import type {
  HandKindLabelMap,
  PieceLabelMap,
  RankLabelMap,
  RenderHandTokens,
  RenderTurn,
} from "./render";
import type {
  PositionResolveOptions,
  ResolvePositionOutcome,
  ResolvePositionOutcomeInternal,
  SFENParseError,
} from "./sfen";

/**
 * 日本語盤面パーサーのエラー理由。
 */
export type DiagramParseError =
  | "invalid-diagram-format"
  | "invalid-diagram-coordinates"
  | "invalid-diagram-board"
  | "invalid-diagram-piece"
  | "invalid-diagram-hand"
  | "invalid-diagram-turn"
  | ValidationError;

/**
 * 途中局面でも利用する持ち駒指定の解析結果。
 * 持ち駒行の省略（`omitted`）と、明示的な空持ち駒（`持駒：なし`）を厳密に区別する。
 */
export type DiagramHandSpec =
  | { kind: "omitted" }
  | { kind: "attacker-only"; hand: Hand }
  | { kind: "explicit"; b?: Hand; w?: Hand };

/**
 * 手番指定の解析結果。
 */
export type DiagramTurnSpec =
  | { specified: false }
  | { specified: true; turn: Side };

/**
 * 局面検証・残り駒補完を行う前の日本語盤面構文解析結果。
 */
export type ParsedDiagramRaw =
  | {
      ok: true;
      board: Board;
      handSpec: DiagramHandSpec;
      turnSpec: DiagramTurnSpec;
    }
  | {
      ok: false;
      status: "invalid-position";
      reason: DiagramParseError;
    };

/**
 * 日本語盤面解析（局面検証・任意補完含む）の判別可能 Union 結果。
 */
export type ParseDiagramOutcomeResult =
  | {
      ok: true;
      position: Position;
      handSpec: DiagramHandSpec;
      turnSpec: DiagramTurnSpec;
    }
  | {
      ok: false;
      status: "invalid-position";
      reason: DiagramParseError;
    };

// ---------------------------------------------------------------------------
// 既存 render.ts の対応表から逆引きマップを導出（重複定義を排除）
// ---------------------------------------------------------------------------

type ReverseMap<M extends Record<string, string>> = {
  [K in keyof M as M[K]]: K;
};

type LabelToPieceMap = ReverseMap<PieceLabelMap>;
type LabelToHandKindMap = ReverseMap<HandKindLabelMap>;

type RankLabelChar = RankLabelMap[Rank];

type ExpectedFileHeaderFullWidth = readonly [
  "９",
  "８",
  "７",
  "６",
  "５",
  "４",
  "３",
  "２",
  "１",
];

type ExpectedFileHeaderHalfWidth = readonly [
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
  "1",
];

type FileHeaderStartChar =
  | "９"
  | "８"
  | "７"
  | "６"
  | "５"
  | "４"
  | "３"
  | "２"
  | "１"
  | "9"
  | "8"
  | "7"
  | "6"
  | "5"
  | "4"
  | "3"
  | "2"
  | "1";

type FullFilesDesc = readonly [9, 8, 7, 6, 5, 4, 3, 2, 1];
type AllRanksTuple = readonly ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

// ---------------------------------------------------------------------------
// 空白・改行の正規化とトークン分割（空白除去で不正表記を結合しない）
// ---------------------------------------------------------------------------

type WsChar = " " | "\t" | "\u3000" | "\r";

type TrimLeft<S extends string> = S extends `    ${infer R}`
  ? TrimLeft<R>
  : S extends `  ${infer R}`
    ? TrimLeft<R>
    : S extends `${WsChar}${infer R}`
      ? TrimLeft<R>
      : S;

type TrimRight<S extends string> = S extends `${infer R}    `
  ? TrimRight<R>
  : S extends `${infer R}  `
    ? TrimRight<R>
    : S extends `${infer R}${WsChar}`
      ? TrimRight<R>
      : S;

type Trim<S extends string> = TrimRight<TrimLeft<S>>;

/**
 * 改行（LF / CRLF）で分割し、各行の前後空白を除去して空行を取り除いた行タプルを生成する。
 */
type SplitNonEmptyLines<
  S extends string,
  Acc extends readonly string[] = [],
> = S extends `${infer Head}\n${infer Tail}`
  ? Trim<Head> extends infer Line extends string
    ? Line extends ""
      ? SplitNonEmptyLines<Tail, Acc>
      : SplitNonEmptyLines<Tail, [...Acc, Line]>
    : never
  : Trim<S> extends infer Last extends string
    ? Last extends ""
      ? Acc
      : [...Acc, Last]
    : never;

/**
 * 先頭の非空白トークン 1 個と残余文字列を切り出す。
 * 空白文字で必ず区切るため、`"v 金"` が `"v金"` へ誤結合されることはない。
 */
type TakeToken<
  S extends string,
  Acc extends string = "",
> = S extends `${infer Ch}${infer Rest}`
  ? Ch extends WsChar
    ? readonly [Acc, TrimLeft<Rest>]
    : TakeToken<Rest, `${Acc}${Ch}`>
  : readonly [Acc, ""];

type SplitTokens<
  S extends string,
  Acc extends readonly string[] = [],
> = TrimLeft<S> extends infer Trimmed extends string
  ? Trimmed extends ""
    ? Acc
    : TakeToken<Trimmed> extends readonly [
          infer Tok extends string,
          infer Rest extends string,
        ]
      ? SplitTokens<Rest, [...Acc, Tok]>
      : never
  : never;

// ---------------------------------------------------------------------------
// 9×9 盤面パース
// ---------------------------------------------------------------------------

type PutSquareFast<B extends Board, Sq extends string, P extends Piece> = {
  [K in keyof B | Sq]: K extends Sq ? P : K extends keyof B ? B[K] : never;
};

type MergeBoards<A extends Board, B extends Board> = {
  [K in keyof A | keyof B]: K extends keyof B
    ? B[K]
    : K extends keyof A
      ? A[K]
      : never;
} extends infer R
  ? { [K in keyof R]: R[K] }
  : never;

type ParseRowCells<
  Cells extends readonly string[],
  R extends Rank,
  RemFiles extends readonly File[] = FullFilesDesc,
  Acc extends Board = EmptyBoard,
> = Cells extends readonly [
  infer Cell extends string,
  ...infer RestCells extends readonly string[],
]
  ? RemFiles extends readonly [
      infer F extends File,
      ...infer RestFiles extends readonly File[],
    ]
    ? Cell extends "・"
      ? ParseRowCells<RestCells, R, RestFiles, Acc>
      : Cell extends keyof LabelToPieceMap
        ? ParseRowCells<
            RestCells,
            R,
            RestFiles,
            PutSquareFast<Acc, `${F}${R}`, LabelToPieceMap[Cell]>
          >
        : { ok: false; reason: "invalid-diagram-piece" }
    : { ok: false; reason: "invalid-diagram-board" }
  : RemFiles extends readonly []
    ? { ok: true; board: Acc }
    : { ok: false; reason: "invalid-diagram-board" };

type ParseSingleBoardRow<
  Line extends string,
  R extends Rank,
> = SplitTokens<Line> extends infer Tokens extends readonly string[]
  ? Tokens["length"] extends 10
    ? Tokens extends readonly [
        infer Label extends string,
        ...infer Cells extends readonly string[],
      ]
      ? [Label] extends [RankLabelMap[R]]
        ? ParseRowCells<Cells, R>
        : { ok: false; reason: "invalid-diagram-coordinates" }
      : { ok: false; reason: "invalid-diagram-board" }
    : Tokens["length"] extends 9
      ? Tokens extends readonly [infer First extends string, ...string[]]
        ? First extends RankLabelChar
          ? // 段ラベル付きでマス数が8個しかない行は段構成エラー
            { ok: false; reason: "invalid-diagram-board" }
          : ParseRowCells<Tokens, R>
        : { ok: false; reason: "invalid-diagram-board" }
      : { ok: false; reason: "invalid-diagram-board" }
  : { ok: false; reason: "invalid-diagram-board" };

type IsMetadataLine<Line extends string> =
  Line extends
    | `持駒：${string}`
    | `持駒:${string}`
    | `持ち駒：${string}`
    | `持ち駒:${string}`
    | `先手持駒：${string}`
    | `先手持駒:${string}`
    | `先手持ち駒：${string}`
    | `先手持ち駒:${string}`
    | `後手持駒：${string}`
    | `後手持駒:${string}`
    | `後手持ち駒：${string}`
    | `後手持ち駒:${string}`
    | `手番：${string}`
    | `手番:${string}`
    ? true
    : false;

type ParseNineBoardRows<
  Lines extends readonly string[],
  Rs extends readonly Rank[] = AllRanksTuple,
  Acc extends Board = EmptyBoard,
> = Rs extends readonly [
  infer R extends Rank,
  ...infer RestRanks extends readonly Rank[],
]
  ? Lines extends readonly [
      infer Line extends string,
      ...infer RestLines extends readonly string[],
    ]
    ? IsMetadataLine<Line> extends true
      ? { ok: false; reason: "invalid-diagram-board" }
      : ParseSingleBoardRow<Line, R> extends infer RowRes
        ? RowRes extends { ok: false; reason: infer Reason extends DiagramParseError }
          ? { ok: false; reason: Reason }
          : RowRes extends { ok: true; board: infer RowBoard extends Board }
            ? ParseNineBoardRows<
                RestLines,
                RestRanks,
                [keyof RowBoard] extends [never]
                  ? Acc
                  : MergeBoards<Acc, RowBoard>
              >
            : { ok: false; reason: "invalid-diagram-board" }
        : { ok: false; reason: "invalid-diagram-board" }
    : { ok: false; reason: "invalid-diagram-board" }
  : { ok: true; board: Acc; restLines: Lines };

type StripOptionalFileHeader<Lines extends readonly string[]> =
  Lines extends readonly [
    infer First extends string,
    ...infer Rest extends readonly string[],
  ]
    ? First extends `${FileHeaderStartChar}${string}`
      ? SplitTokens<First> extends infer HeaderTokens extends readonly string[]
        ? [HeaderTokens] extends [ExpectedFileHeaderFullWidth]
          ? { ok: true; lines: Rest }
          : [HeaderTokens] extends [ExpectedFileHeaderHalfWidth]
            ? { ok: true; lines: Rest }
            : { ok: false; reason: "invalid-diagram-coordinates" }
        : { ok: false; reason: "invalid-diagram-coordinates" }
      : { ok: true; lines: Lines }
    : { ok: false; reason: "invalid-diagram-board" };

// ---------------------------------------------------------------------------
// 持ち駒・手番行パース
// ---------------------------------------------------------------------------

type HandCountMap = {
  "1": 1;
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

type ParseSingleHandToken<Tok extends string> =
  Tok extends `${infer PChar}${infer CountStr}`
    ? PChar extends keyof LabelToHandKindMap
      ? CountStr extends ""
        ? readonly [LabelToHandKindMap[PChar], 1]
        : CountStr extends keyof HandCountMap
          ? readonly [LabelToHandKindMap[PChar], HandCountMap[CountStr]]
          : never
      : never
    : never;

type ParseJapaneseHandTokenList<
  Tokens extends readonly string[],
  Acc extends Hand = EmptyHand,
  Seen extends HandKind = never,
> = Tokens extends readonly [
  infer Tok extends string,
  ...infer Rest extends readonly string[],
]
  ? ParseSingleHandToken<Tok> extends readonly [
      infer K extends HandKind,
      infer Count extends number,
    ]
    ? K extends Seen
      ? never
      : AddToHand<Acc, K, Count> extends infer NextHand extends Hand
        ? [NextHand] extends [never]
          ? never
          : ParseJapaneseHandTokenList<Rest, NextHand, Seen | K>
        : never
    : never
  : Acc;

type ParseJapaneseHandValue<RawVal extends string> =
  Trim<RawVal> extends infer V extends string
    ? V extends ""
      ? never
      : V extends "なし"
        ? EmptyHand
        : SplitTokens<V> extends infer Tokens extends readonly string[]
          ? Tokens extends readonly []
            ? never
            : ParseJapaneseHandTokenList<Tokens>
          : never
    : never;

type ParseTurnValue<RawVal extends string> =
  Trim<RawVal> extends infer V extends string
    ? V extends "先手"
      ? "b"
      : V extends "後手"
        ? "w"
        : never
    : never;

type MetadataAcc = {
  attackerHand?: Hand;
  blackHand?: Hand;
  whiteHand?: Hand;
  turn?: Side;
};

type ParseMetadataLines<
  Lines extends readonly string[],
  Acc extends MetadataAcc = {},
> = Lines extends readonly [
  infer Line extends string,
  ...infer Rest extends readonly string[],
]
  ? Line extends
      | `持駒：${infer V}`
      | `持駒:${infer V}`
      | `持ち駒：${infer V}`
      | `持ち駒:${infer V}`
    ? "attackerHand" extends keyof Acc
      ? { ok: false; reason: "invalid-diagram-hand" }
      : "blackHand" extends keyof Acc
        ? { ok: false; reason: "invalid-diagram-hand" }
        : "whiteHand" extends keyof Acc
          ? { ok: false; reason: "invalid-diagram-hand" }
          : ParseJapaneseHandValue<V> extends infer H extends Hand
            ? [H] extends [never]
              ? { ok: false; reason: "invalid-diagram-hand" }
              : ParseMetadataLines<Rest, Acc & { attackerHand: H }>
            : { ok: false; reason: "invalid-diagram-hand" }
    : Line extends
          | `先手持駒：${infer V}`
          | `先手持駒:${infer V}`
          | `先手持ち駒：${infer V}`
          | `先手持ち駒:${infer V}`
      ? "attackerHand" extends keyof Acc
        ? { ok: false; reason: "invalid-diagram-hand" }
        : "blackHand" extends keyof Acc
          ? { ok: false; reason: "invalid-diagram-hand" }
          : ParseJapaneseHandValue<V> extends infer H extends Hand
            ? [H] extends [never]
              ? { ok: false; reason: "invalid-diagram-hand" }
              : ParseMetadataLines<Rest, Acc & { blackHand: H }>
            : { ok: false; reason: "invalid-diagram-hand" }
      : Line extends
            | `後手持駒：${infer V}`
            | `後手持駒:${infer V}`
            | `後手持ち駒：${infer V}`
            | `後手持ち駒:${infer V}`
        ? "attackerHand" extends keyof Acc
          ? { ok: false; reason: "invalid-diagram-hand" }
          : "whiteHand" extends keyof Acc
            ? { ok: false; reason: "invalid-diagram-hand" }
            : ParseJapaneseHandValue<V> extends infer H extends Hand
              ? [H] extends [never]
                ? { ok: false; reason: "invalid-diagram-hand" }
                : ParseMetadataLines<Rest, Acc & { whiteHand: H }>
              : { ok: false; reason: "invalid-diagram-hand" }
        : Line extends `手番：${infer V}` | `手番:${infer V}`
          ? "turn" extends keyof Acc
            ? { ok: false; reason: "invalid-diagram-turn" }
            : ParseTurnValue<V> extends infer T extends Side
              ? [T] extends [never]
                ? { ok: false; reason: "invalid-diagram-turn" }
                : ParseMetadataLines<Rest, Acc & { turn: T }>
              : { ok: false; reason: "invalid-diagram-turn" }
          : { ok: false; reason: "invalid-diagram-board" }
  : { ok: true; meta: Acc };

type FinalizeHandSpec<M extends MetadataAcc> = M extends {
  attackerHand: infer H extends Hand;
}
  ? { kind: "attacker-only"; hand: H }
  : M extends { blackHand: infer BH extends Hand; whiteHand: infer WH extends Hand }
    ? { kind: "explicit"; b: BH; w: WH }
    : M extends { blackHand: infer BH extends Hand }
      ? { kind: "explicit"; b: BH }
      : M extends { whiteHand: infer WH extends Hand }
        ? { kind: "explicit"; w: WH }
        : { kind: "omitted" };

type FinalizeTurnSpec<M extends MetadataAcc> = M extends {
  turn: infer T extends Side;
}
  ? { specified: true; turn: T }
  : { specified: false };

type ParseDiagramRawCore<S extends string> =
  SplitNonEmptyLines<S> extends infer Lines extends readonly string[]
    ? StripOptionalFileHeader<Lines> extends infer HeaderRes
      ? HeaderRes extends { ok: false; reason: infer R extends DiagramParseError }
        ? { ok: false; status: "invalid-position"; reason: R }
        : HeaderRes extends { ok: true; lines: infer BodyLines extends readonly string[] }
          ? ParseNineBoardRows<BodyLines> extends infer BoardRes
            ? BoardRes extends { ok: false; reason: infer R extends DiagramParseError }
              ? { ok: false; status: "invalid-position"; reason: R }
              : BoardRes extends {
                    ok: true;
                    board: infer B extends Board;
                    restLines: infer RestLines extends readonly string[];
                  }
                ? ParseMetadataLines<RestLines> extends infer MetaRes
                  ? MetaRes extends { ok: false; reason: infer R extends DiagramParseError }
                    ? { ok: false; status: "invalid-position"; reason: R }
                    : MetaRes extends { ok: true; meta: infer M extends MetadataAcc }
                      ? {
                          ok: true;
                          board: B;
                          handSpec: FinalizeHandSpec<M>;
                          turnSpec: FinalizeTurnSpec<M>;
                        }
                      : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
                  : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
                : { ok: false; status: "invalid-position"; reason: "invalid-diagram-board" }
            : { ok: false; status: "invalid-position"; reason: "invalid-diagram-board" }
          : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
      : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
    : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" };

type IsAny<T> = Equal<T, any>;

/**
 * 日本語テキスト盤面の構文解析のみを行う（局面妥当性検証・残り駒補完は行わない）。
 * 途中局面の解析（持ち駒省略と明示 `持駒：なし` の区別を含む）にも直接利用する。
 */
export type ParseDiagramRaw<S extends string> = [S] extends [never]
  ? { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
  : IsAny<S> extends true
    ? { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
    : string extends S
      ? { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
      : IsUnion<S> extends true
        ? { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
        : ParseDiagramRawCore<S>;

// ---------------------------------------------------------------------------
// 既存 ValidatePosition / ResolvePositionOutcomeInternal との統合
// ---------------------------------------------------------------------------

/**
 * 内部用：構文解析済みの盤面・持ち駒・手番仕様から生の `Position` を組み立てる。
 */
export type BuildRawPositionFromParsed<
  B extends Board,
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
> = (TS extends { specified: true; turn: infer T extends Side } ? T : "b") extends infer Turn extends Side
  ? HS extends { kind: "attacker-only"; hand: infer H extends Hand }
    ? {
        board: B;
        hands: {
          b: [Turn] extends ["b"] ? H : EmptyHand;
          w: [Turn] extends ["w"] ? H : EmptyHand;
        };
        turn: Turn;
      }
    : HS extends { kind: "explicit" }
      ? {
          board: B;
          hands: {
            b: HS extends { b: infer BH extends Hand } ? BH : EmptyHand;
            w: HS extends { w: infer WH extends Hand } ? WH : EmptyHand;
          };
          turn: Turn;
        }
      : {
          board: B;
          hands: { b: EmptyHand; w: EmptyHand };
          turn: Turn;
        }
  : never;

type MapSFENErrorToDiagramError<E extends SFENParseError> =
  E extends ValidationError ? E : "invalid-position";

/**
 * 内部用：既に構文解析済みの盤面・持ち駒・手番情報から局面検証・任意補完を行う。
 * 同一文字列を二度 `ParseDiagramRaw` しないための共有ヘルパー。
 */
export type ResolveParsedDiagramOutcome<
  B extends Board,
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
  Options extends PositionResolveOptions = {},
  DefaultFill extends boolean = false,
> = IsAny<Options> extends true
  ? { ok: false; status: "invalid-position"; reason: "invalid-position" }
  : BuildRawPositionFromParsed<B, HS, TS> extends infer RawPos extends Position
  ? ResolvePositionOutcomeInternal<
      RawPos,
      Options,
      DefaultFill,
      "tsume"
    > extends infer Resolved
    ? Resolved extends { ok: true; position: infer Pos extends Position }
      ? { ok: true; position: Pos; handSpec: HS; turnSpec: TS }
      : Resolved extends {
            ok: false;
            status: "invalid-position";
            reason: infer VErr extends SFENParseError;
          }
        ? {
            ok: false;
            status: "invalid-position";
            reason: MapSFENErrorToDiagramError<VErr>;
          }
        : {
            ok: false;
            status: "invalid-position";
            reason: "invalid-position";
          }
    : { ok: false; status: "invalid-position"; reason: "invalid-position" }
  : { ok: false; status: "invalid-position"; reason: "invalid-position" };

/**
 * 内部用：デフォルトの残り駒補完フラグを注入可能な日本語盤面解決パイプライン。
 * 局面の構造・ルール妥当性検証および玉方残り駒補完は既存の `ResolvePositionOutcomeInternal`
 * （`ValidatePosition` + `FillDefenderHandUnchecked`）をそのまま再利用する。
 */
export type ParseDiagramOutcomeInternal<
  S extends string,
  Options extends PositionResolveOptions = {},
  DefaultFill extends boolean = false,
> = ParseDiagramRaw<S> extends infer Raw
  ? Raw extends {
      ok: false;
      status: "invalid-position";
      reason: infer Reason extends DiagramParseError;
    }
    ? { ok: false; status: "invalid-position"; reason: Reason }
    : Raw extends {
          ok: true;
          board: infer B extends Board;
          handSpec: infer HS extends DiagramHandSpec;
          turnSpec: infer TS extends DiagramTurnSpec;
        }
      ? ResolveParsedDiagramOutcome<B, HS, TS, Options, DefaultFill>
      : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" }
  : { ok: false; status: "invalid-position"; reason: "invalid-diagram-format" };

/**
 * 日本語テキスト盤面を検証済み `Position` へ変換し、判別可能 Union を返す公開 API。
 * - デフォルトでは玉方残り駒の自動補完を行わない（`{ fillDefenderHand: true }` で補完可）。
 * - `mode` のデフォルトは `"tsume"`（`{ mode: "standard" }` で通常将棋の双方玉チェックに切替可）。
 */
export type ParseDiagramOutcome<
  S extends string,
  Options extends PositionResolveOptions = {},
> = ParseDiagramOutcomeInternal<S, Options, false>;

/**
 * 日本語テキスト盤面を検証済み `Position` 型へ変換する公開 API。
 * 不正な盤面・駒・座標・持ち駒・手番・将棋ルール違反の場合は
 * `{ status: "invalid-position"; reason: DiagramParseError }` を返す。
 */
export type ParseDiagram<
  S extends string,
  Options extends PositionResolveOptions = {},
> = ParseDiagramOutcome<S, Options> extends infer R
  ? R extends { ok: true; position: infer Pos extends Position }
    ? Pos
    : R extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends DiagramParseError;
        }
      ? { status: "invalid-position"; reason: Reason }
      : { status: "invalid-position"; reason: "invalid-diagram-format" }
  : { status: "invalid-position"; reason: "invalid-diagram-format" };

// ---------------------------------------------------------------------------
// 日本語盤面レンダラー（RenderDiagram）
// ---------------------------------------------------------------------------

/**
 * 1 マスを表示幅 3（半角スペース＋全角 1 文字、または `v`＋全角 1 文字）に整列させる。
 */
type FormatAlignedCell<B extends Board, Sq extends string> = [Sq] extends [
  keyof B,
]
  ? [B[Sq]] extends [never]
    ? " ・"
    : [B[Sq]] extends [Piece]
      ? PieceLabelMap[B[Sq]] extends `v${infer WChar}`
        ? `v${WChar}`
        : ` ${PieceLabelMap[B[Sq]]}`
      : " ・"
  : " ・";

type JoinAlignedRow<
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
> = ` ${Label}  ${C9} ${C8} ${C7} ${C6} ${C5} ${C4} ${C3} ${C2} ${C1}`;

type FormatAlignedRow<B extends Board, R extends Rank> = JoinAlignedRow<
  RankLabelMap[R],
  FormatAlignedCell<B, `9${R}`>,
  FormatAlignedCell<B, `8${R}`>,
  FormatAlignedCell<B, `7${R}`>,
  FormatAlignedCell<B, `6${R}`>,
  FormatAlignedCell<B, `5${R}`>,
  FormatAlignedCell<B, `4${R}`>,
  FormatAlignedCell<B, `3${R}`>,
  FormatAlignedCell<B, `2${R}`>,
  FormatAlignedCell<B, `1${R}`>
>;

type JoinAlignedBoardLines<
  L1 extends string,
  L2 extends string,
  L3 extends string,
  L4 extends string,
  L5 extends string,
  L6 extends string,
  L7 extends string,
  L8 extends string,
  L9 extends string,
> = `     ９  ８  ７  ６  ５  ４  ３  ２  １\n${L1}\n${L2}\n${L3}\n${L4}\n${L5}\n${L6}\n${L7}\n${L8}\n${L9}`;

type FormatAlignedBoard<B extends Board> = JoinAlignedBoardLines<
  FormatAlignedRow<B, "a">,
  FormatAlignedRow<B, "b">,
  FormatAlignedRow<B, "c">,
  FormatAlignedRow<B, "d">,
  FormatAlignedRow<B, "e">,
  FormatAlignedRow<B, "f">,
  FormatAlignedRow<B, "g">,
  FormatAlignedRow<B, "h">,
  FormatAlignedRow<B, "i">
>;

type FormatDiagramFooter<
  BText extends string,
  WText extends string,
  Turn extends Side,
> = [Turn] extends ["b"]
  ? [WText] extends ["なし"]
    ? ` 持駒：${BText}`
    : ` 先手持駒：${BText}\n 後手持駒：${WText}\n 手番：${RenderTurn<Turn>}`
  : ` 先手持駒：${BText}\n 後手持駒：${WText}\n 手番：${RenderTurn<Turn>}`;

type JoinDiagramSections<
  BoardStr extends string,
  FooterStr extends string,
> = `${BoardStr}\n\n${FooterStr}`;

type RenderDiagramCore<P extends Position> = JoinDiagramSections<
  FormatAlignedBoard<P["board"]>,
  FormatDiagramFooter<
    RenderHandTokens<P["hands"]["b"]>,
    RenderHandTokens<P["hands"]["w"]>,
    P["turn"]
  >
>;

/**
 * `Position` または SFEN 文字列を、半角スペースで整列された日本語テキスト盤面（`ParseDiagram` と可逆）へ変換する。
 * - 既存の `Render` / `RenderAfterMoves` の出力互換性は維持したまま、編集・往復可能な盤面形式を生成する。
 * - `Options`（`{ fillDefenderHand?: boolean; mode?: "tsume" | "standard" }`）は `ResolvePositionOutcome` と完全共有。
 * - 不正入力・Union・`never` の場合は `never`。
 */
export type RenderDiagram<
  Input extends Position | string,
  Options extends PositionResolveOptions = {},
> = IsAny<Input> extends true
  ? never
  : IsAny<Options> extends true
    ? never
    : ResolvePositionOutcome<Input, Options> extends {
          ok: true;
          position: infer Pos extends Position;
        }
      ? RenderDiagramCore<Pos>
      : never;
