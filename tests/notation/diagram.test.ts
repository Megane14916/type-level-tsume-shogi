import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { ParseSFEN, ResolvePosition } from "../../src/notation/sfen";
import type {
  ParseDiagram,
  ParseDiagramOutcome,
  ParseDiagramRaw,
  RenderDiagram,
} from "../../src/notation/diagram";
import type { Position } from "../../src/position/position";

// 1. 全28駒種（先手14種＋後手14種）＋空きマスの変換
// 全28駒種を一括配置した盤面は飛4枚・角4枚のため、ParseDiagramRaw では構文変換に成功し、
// ParseDiagramOutcome（ValidatePosition 込み）では枚数上限エラーになることも合わせて検証する。
type AllPiecesDiagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一  v玉 v飛 v角 v金 v銀 v桂 v香  ・  ・
 二  v歩 vと v杏 v圭 v全 v馬 v龍  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   歩  と  杏  圭  全  馬  龍  ・  ・
 九   玉  飛  角  金  銀  桂  香  ・  ・

 持駒：なし
`;

type AllPiecesRawRes = ParseDiagramRaw<AllPiecesDiagram>;
type AllPiecesSFEN = ParseSFEN<"krbgsnl2/p+p+l+n+s+b+r2/9/9/9/9/9/P+P+L+N+S+B+R2/KRBGSNL2 b - 1">;
type _TestAllPiecesRawMatchSFEN = Expect<
  Equal<
    AllPiecesRawRes extends { ok: true; board: infer B } ? B : never,
    AllPiecesSFEN["board"]
  >
>;
type _TestAllPiecesExceedsLimit = Expect<
  Equal<
    ParseDiagramOutcome<AllPiecesDiagram> extends {
      status: "invalid-position";
      reason: infer R;
    }
      ? R
      : never,
    "piece-limit-exceeded"
  >
>;

// 駒枚数上限内の合法配置として、生駒16種と成駒12種＋両玉に分けて ParseDiagram / RenderDiagram を検証
type AllUnpromotedDiagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一  v玉 v飛 v角 v金 v銀 v桂 v香  ・  ・
 二  v歩  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   歩  ・  ・  ・  ・  ・  ・  ・  ・
 九   玉  飛  角  金  銀  桂  香  ・  ・

 持駒：なし
`;
type _TestAllUnpromotedMatchSFEN = Expect<
  Equal<
    ParseDiagram<AllUnpromotedDiagram>,
    ParseSFEN<"krbgsnl2/p8/9/9/9/9/9/P8/KRBGSNL2 b - 1">
  >
>;

type AllPromotedDiagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一  v玉  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・ vと v杏 v圭 v全 v馬 v龍  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  と  杏  圭  全  馬  龍  ・  ・
 九   玉  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：なし
`;
type _TestAllPromotedMatchSFEN = Expect<
  Equal<
    ParseDiagram<AllPromotedDiagram>,
    ParseSFEN<"k8/1+p+l+n+s+b+r2/9/9/9/9/9/1+P+L+N+S+B+R2/K8 b - 1">
  >
>;
type _TestAllPromotedRoundTrip = Expect<
  Equal<
    ParseDiagram<RenderDiagram<ParseDiagram<AllPromotedDiagram>>>,
    ParseDiagram<AllPromotedDiagram>
  >
>;

// 2. 既存3手詰サンプルのパースと SFEN 一致（残り駒補完なし／あり双方）
type Mate3Diagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀
`;

type Mate3SFENRaw = ParseSFEN<"9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1">;
type Mate3SFENFilled = ResolvePosition<
  "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1",
  { fillDefenderHand: true }
>;
type _TestMate3Raw = Expect<Equal<ParseDiagram<Mate3Diagram>, Mate3SFENRaw>>;
type _TestMate3Filled = Expect<
  Equal<ParseDiagram<Mate3Diagram, { fillDefenderHand: true }>, Mate3SFENFilled>
>;

// 3. 空白数・タブ・全角スペース・インデント・CRLF・空行・座標ラベル省略への耐性
type MessyWhitespaceDiagram = `\r\n\r\n    9   8  7\t6　5  4  3 2 1   \r\n  一  ・　・ ・  ・ v玉\t・  ・   ・  ・\r\n\r\n\t二 ・ ・ ・ ・ ・ ・ ・ ・ ・ \r\n   三 ・ ・ ・ ・   金   ・ ・ ・ ・\r\n四 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n五 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n六 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n七 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n八 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n九 ・ ・ ・ ・ ・ ・ ・ ・ ・\r\n\r\n   持駒：金2   銀\t歩3  \r\n\r\n`;

type ExpectedMessyPos = ParseSFEN<"4k4/9/4G4/9/9/9/9/9/9 b 2GS3P 1">;
type _TestMessyWhitespace = Expect<
  Equal<ParseDiagram<MessyWhitespaceDiagram>, ExpectedMessyPos>
>;

// 座標ラベル省略形式
type NoLabelsDiagram = `
  ・ ・ ・ ・ v玉 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ 金 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  持駒：金
`;
type _TestNoLabels = Expect<
  Equal<ParseDiagram<NoLabelsDiagram>, ParseSFEN<"4k4/9/4G4/9/9/9/9/9/9 b G 1">>
>;

// 4. 両者持ち駒と後手番の明示
type ExplicitHandsWhiteTurn = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四  v歩 v金  ・  ・  ・  ・  ・  ・  ・
 五   ・ v歩  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  香  ・  ・  ・  ・  ・  ・
 七   玉  ・  歩  ・  ・  ・  ・  ・  ・
 八   歩  歩  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 先手持駒：なし
 後手持駒：銀
 手番：後手
`;
type _TestWhiteTurnExplicit = Expect<
  Equal<
    ParseDiagram<ExplicitHandsWhiteTurn>,
    ParseSFEN<"9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w s 1">
  >
>;

// 5. 省略と明示 `持駒：なし` の厳密な区別（ParseDiagramRaw）
type OmittedHandRaw = ParseDiagramRaw<`
  ・ ・ ・ ・ v玉 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ 金 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
`>;
type ExplicitEmptyHandRaw = ParseDiagramRaw<`
  ・ ・ ・ ・ v玉 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ 金 ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  ・ ・ ・ ・ ・ ・ ・ ・ ・
  持駒：なし
`>;
type _TestOmittedKind = Expect<
  Equal<
    OmittedHandRaw extends { ok: true; handSpec: infer HS } ? HS : never,
    { kind: "omitted" }
  >
>;
type _TestExplicitEmptyKind = Expect<
  Equal<
    ExplicitEmptyHandRaw extends { ok: true; handSpec: { kind: infer K } } ? K : never,
    "attacker-only"
  >
>;

// 6. RenderDiagram と往復可逆性（先手番・後手番・両持ち駒・SFEN入力）
type RenderedMate3 = RenderDiagram<Mate3SFENRaw>;
type _TestRoundTripMate3 = Expect<Equal<ParseDiagram<RenderedMate3>, Mate3SFENRaw>>;

type WhitePos = ParseSFEN<"9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w Rs 1">;
type RenderedWhitePos = RenderDiagram<WhitePos>;
type _TestRoundTripWhitePos = Expect<Equal<ParseDiagram<RenderedWhitePos>, WhitePos>>;

type RenderedFromSFEN = RenderDiagram<"4k4/9/4G4/9/9/9/9/9/9 b G 1">;
type _TestRoundTripFromSFEN = Expect<
  Equal<ParseDiagram<RenderedFromSFEN>, ParseSFEN<"4k4/9/4G4/9/9/9/9/9/9 b G 1">>
>;

// 7. 不正入力の検出
// 7-a. 空白で分離された不正な `v 金` が `v金` に誤変換されないこと
type SplitVSpace = ParseDiagramOutcome<`
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v 玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestSplitVSpaceFails = Expect<IsFalse<SplitVSpace["ok"]>>;

// 7-b. 存在しない駒表記・禁止記号（▲・▽・大文字V・vv）
type BadSymbolPiece = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ ▲玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestBadSymbolPiece = Expect<
  Equal<
    BadSymbolPiece extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-piece"
  >
>;

type BadVPrefix = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ V玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestBadVPrefix = Expect<
  Equal<
    BadVPrefix extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-piece"
  >
>;

// 7-c. 不正な座標ラベル（筋順逆転・段ラベル間違い）
type ReversedFiles = ParseDiagramOutcome<`
     １  ２  ３  ４  ５  ６  ７  ８  ９
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestReversedFiles = Expect<
  Equal<
    ReversedFiles extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-coordinates"
  >
>;

type WrongRankLabel = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestWrongRankLabel = Expect<
  Equal<
    WrongRankLabel extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-coordinates"
  >
>;

// 7-d. 8段しかない・8マスしかない
type OnlyEightRows = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestOnlyEightRows = Expect<
  Equal<
    OnlyEightRows extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-board"
  >
>;

// 7-e. 不正な持ち駒（成駒・玉・0枚・重複）・不正手番
type PromotedInHand = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：と
`>;
type _TestPromotedInHand = Expect<
  Equal<
    PromotedInHand extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-hand"
  >
>;

type BadTurn = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 手番：先後
`>;
type _TestBadTurn = Expect<
  Equal<
    BadTurn extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-turn"
  >
>;

// 7-f. 将棋ルール上の不正局面（既存 ValidatePosition 再利用：二歩・行き所のない駒・玉なし・駒上限超過）
type DoublePawnDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  歩  ・  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestDoublePawn = Expect<
  Equal<
    DoublePawnDiagram extends { ok: false; reason: infer R } ? R : never,
    "double-pawn"
  >
>;

type ImmobileDiagram = ParseDiagramOutcome<`
 一   歩  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestImmobile = Expect<
  Equal<
    ImmobileDiagram extends { ok: false; reason: infer R } ? R : never,
    "immobile-piece"
  >
>;

type MissingKingDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`>;
type _TestMissingKing = Expect<
  Equal<
    MissingKingDiagram extends { ok: false; reason: infer R } ? R : never,
    "missing-king"
  >
>;

type TooManyGoldDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金4
`>;
type _TestTooManyGold = Expect<
  Equal<
    TooManyGoldDiagram extends { ok: false; reason: infer R } ? R : never,
    "piece-limit-exceeded"
  >
>;

// 7-g. 持ち駒の重複・0枚・不正駒種（玉/と）・混在指定・余剰行の拒否
type DupHandDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金 金
`>;
type _TestDupHandRejected = Expect<
  Equal<
    DupHandDiagram extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-hand"
  >
>;

type ZeroHandDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金0
`>;
type _TestZeroHandRejected = Expect<
  Equal<
    ZeroHandDiagram extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-hand"
  >
>;

type KingInHandDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：玉
`>;
type _TestKingInHandRejected = Expect<
  Equal<
    KingInHandDiagram extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-hand"
  >
>;

type MixedHandLinesDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金
 先手持駒：銀
`>;
type _TestMixedHandLinesRejected = Expect<
  Equal<
    MixedHandLinesDiagram extends { ok: false; reason: infer R } ? R : never,
    "invalid-diagram-hand"
  >
>;

type ExtraTrailingLineDiagram = ParseDiagramOutcome<`
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金
 余分な行
`>;
type _TestExtraTrailingLineRejected = Expect<IsFalse<ExtraTrailingLineDiagram["ok"]>>;

// 7-h. never / any / 広い string / Union 入力の拒否
type _TestNeverDiagram = Expect<IsFalse<ParseDiagramOutcome<never>["ok"]>>;
type _TestAnyDiagram = Expect<IsFalse<ParseDiagramOutcome<any>["ok"]>>;
type _TestAnyOptionsDiagram = Expect<IsFalse<ParseDiagramOutcome<Mate3Diagram, any>["ok"]>>;
type _TestWideStringDiagram = Expect<IsFalse<ParseDiagramOutcome<string>["ok"]>>;
type _TestUnionDiagram = Expect<
  IsFalse<ParseDiagramOutcome<Mate3Diagram | NoLabelsDiagram>["ok"]>
>;
type _TestRenderNever = Expect<Equal<RenderDiagram<never>, never>>;
type _TestRenderAny = Expect<Equal<RenderDiagram<any>, never>>;
type _TestValidOkFlag = Expect<IsTrue<ParseDiagramOutcome<Mate3Diagram>["ok"]>>;
export type _DiagramTestPos = Position;
