import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { CreatePosition } from "../../src/position/position";
import type {
  AssertBoard,
  BoardAssertionOf,
  CheckBoard,
  ExpectBoard,
} from "../../src/puzzle-live";

// ===========================================================================
// 1. 1手詰（SFEN / 日本語盤面 / Position、初期局面・最終局面・不正盤面）
// ===========================================================================
type Mate1SFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";

type Mate1InitialBoard = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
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
`;

type Mate1CheckmateBoard = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：なし
`;

// 初期局面（持駒・手番あり）
type Res1Init = CheckBoard<Mate1SFEN, Mate1InitialBoard>;
type _Assert1Init = AssertBoard<Res1Init>;
type _Test1InitValid = Expect<IsTrue<Res1Init["valid"]>>;
type _Test1InitStatus = Expect<Equal<Res1Init["status"], "valid">>;
type _Test1InitPly = Expect<Equal<Res1Init["ply"], 0>>;
type _Test1InitTurn = Expect<Equal<Res1Init["turn"], "b">>;
type _Test1InitRem = Expect<Equal<Res1Init["remainingMateIn"], 1>>;
type _Test1InitNext = Expect<Equal<Res1Init["nextMoves"], ["G*5b"]>>;

// 詰み局面（直接最終盤面を指定・空白インデント揺れ・座標省略）
type Res1Mate = CheckBoard<
  Mate1InitialBoard,
  `
   一 ・ ・ ・ ・ v玉 ・ ・ ・ ・
   二 ・ ・ ・ ・ 金 ・ ・ ・ ・
   三 ・ ・ ・ ・ 金 ・ ・ ・ ・
   四 ・ ・ ・ ・ ・ ・ ・ ・ ・
   五 ・ ・ ・ ・ ・ ・ ・ ・ ・
   六 ・ ・ ・ ・ ・ ・ ・ ・ ・
   七 ・ ・ ・ ・ ・ ・ ・ ・ ・
   八 ・ ・ ・ ・ ・ ・ ・ ・ ・
   九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _Assert1Mate = AssertBoard<Res1Mate>;
type _Test1MateStatus = Expect<Equal<Res1Mate["status"], "checkmate">>;
type _Test1MatePly = Expect<Equal<Res1Mate["ply"], 1>>;
type _Test1MateTurn = Expect<Equal<Res1Mate["turn"], "w">>;
type _Test1MateRem = Expect<Equal<Res1Mate["remainingMateIn"], 0>>;
type _Test1MateLine = Expect<Equal<Res1Mate["line"], ["G*5b"]>>;
type _Test1MateNext = Expect<Equal<Res1Mate["nextMoves"], []>>;

// Position 型を初期局面として渡す
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "5c": "bG" },
  { b: { G: 1 } },
  "b"
>;
type Res1FromPos = CheckBoard<Mate1Pos, Mate1CheckmateBoard>;
type _Assert1FromPos = AssertBoard<Res1FromPos>;
type _Test1FromPosStatus = Expect<Equal<Res1FromPos["status"], "checkmate">>;

// 不正な1手目（4二に金打ち：王手にならない）
type Mate1WrongBoard = `
 一 ・ ・ ・ ・ v玉 ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ 金 ・ ・ ・
 三 ・ ・ ・ ・ 金 ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
`;
type Res1Wrong = CheckBoard<Mate1SFEN, Mate1WrongBoard>;
type _Test1WrongValid = Expect<IsFalse<Res1Wrong["valid"]>>;
type _Test1WrongStatus = Expect<Equal<Res1Wrong["status"], "invalid">>;
// @ts-expect-error 不正盤面では AssertBoard が型エラーを発生する
type _Assert1Wrong = AssertBoard<Res1Wrong>;
// @ts-expect-error ExpectBoard<BoardAssertionOf<...>> でも同様に型エラーを発生する
type _Expect1Wrong = ExpectBoard<BoardAssertionOf<Res1Wrong>>;

// ===========================================================================
// 2. 3手詰（SFEN 初期局面＋全途中局面＋最終局面＋外れた盤面）
// ===========================================================================
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";

// 初期局面
type Res3Init = CheckBoard<
  Mate3SFEN,
  `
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
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert3Init = AssertBoard<Res3Init>;
type _Test3InitRem = Expect<Equal<Res3Init["remainingMateIn"], 3>>;

// 1手目後（S*2d、持駒省略）
type Res3Ply1 = CheckBoard<
  Mate3SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert3Ply1 = AssertBoard<Res3Ply1>;
type _Test3Ply1Status = Expect<Equal<Res3Ply1["status"], "valid">>;
type _Test3Ply1Ply = Expect<Equal<Res3Ply1["ply"], 1>>;
type _Test3Ply1Turn = Expect<Equal<Res3Ply1["turn"], "w">>;
type _Test3Ply1Rem = Expect<Equal<Res3Ply1["remainingMateIn"], 2>>;

// 2手目後（1c1d、持駒・手番省略）
type Res3Ply2 = CheckBoard<
  Mate3SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert3Ply2 = AssertBoard<Res3Ply2>;
type _Test3Ply2Status = Expect<Equal<Res3Ply2["status"], "valid">>;
type _Test3Ply2Ply = Expect<Equal<Res3Ply2["ply"], 2>>;
type _Test3Ply2Turn = Expect<Equal<Res3Ply2["turn"], "b">>;
type _Test3Ply2Rem = Expect<Equal<Res3Ply2["remainingMateIn"], 1>>;
type _Test3Ply2Next = Expect<
  Equal<Res3Ply2["nextMoves"], ["1f1e", "2f1e"]>
>;

// 3手目別解（1f1e 詰み）も正解として受理される
type Res3Ply3Alt = CheckBoard<
  Mate3SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  歩
 六   ・  ・  ・  ・  ・  ・  ・  金  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert3Ply3Alt = AssertBoard<Res3Ply3Alt>;
type _Test3Ply3AltStatus = Expect<Equal<Res3Ply3Alt["status"], "checkmate">>;
type _Test3Ply3AltLine = Expect<
  Equal<Res3Ply3Alt["line"], ["S*2d", "1c1d", "1f1e"]>
>;

// 3手目後（2f1e 詰み、いきなり最終盤面を入力）
type Res3Ply3 = CheckBoard<
  Mate3SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert3Ply3 = AssertBoard<Res3Ply3>;
type _Test3Ply3Status = Expect<Equal<Res3Ply3["status"], "checkmate">>;
type _Test3Ply3Ply = Expect<Equal<Res3Ply3["ply"], 3>>;
type _Test3Ply3Rem = Expect<Equal<Res3Ply3["remainingMateIn"], 0>>;
type _Test3Ply3Line = Expect<
  Equal<Res3Ply3["line"], ["S*2d", "1c1d", "2f1e"]>
>;

// 合法だが詰み筋から外れた盤面（1手目に 2f1e と突っ張って王手はするが詰まない等）
type Mate3BadCheck = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type Res3BadCheck = CheckBoard<Mate3SFEN, Mate3BadCheck, { maxDepth: 5; maxNodes: 500 }>;
type _Test3BadCheckStatus = Expect<Equal<Res3BadCheck["status"], "invalid">>;
// @ts-expect-error 逃れのある王手後は不正解
type _Assert3BadCheck = AssertBoard<Res3BadCheck>;

// ===========================================================================
// 3. 5手詰（途中変化：早詰み応手 1c1b 側 ＆ 最長応手 1c1d 側）
// ===========================================================================
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

// 2手目 1c1b（玉方が早く詰む応手を選んだ場合も正解）
type Res5FastDef = CheckBoard<
  Mate5SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v玉
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert5FastDef = AssertBoard<Res5FastDef>;
type _Test5FastDefStatus = Expect<Equal<Res5FastDef["status"], "valid">>;
type _Test5FastDefPly = Expect<Equal<Res5FastDef["ply"], 2>>;
type _Test5FastDefRem = Expect<Equal<Res5FastDef["remainingMateIn"], 1>>;

// 5手目 2g1f（最長応手側の詰み）
type Res5Mate = CheckBoard<
  Mate5SFEN,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  金
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "tsume" }
>;
type _Assert5Mate = AssertBoard<Res5Mate>;
type _Test5MateStatus = Expect<Equal<Res5Mate["status"], "checkmate">>;
type _Test5MatePly = Expect<Equal<Res5Mate["ply"], 5>>;
type _Test5MateRem = Expect<Equal<Res5Mate["remainingMateIn"], 0>>;
