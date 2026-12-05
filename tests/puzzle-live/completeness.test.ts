import type { Equal, Expect, ExpectExtends, IsFalse, IsTrue } from "../helpers";
import type { NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { AssertBoard, CheckBoard } from "../../src/puzzle-live";

// ===========================================================================
// 1. 複数の最短初手が存在する問題（1手詰: G*5b と R*5b の双方が最短）
// ===========================================================================
type MultiMate1Pos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4c": "bB" },
  { b: { G: 1; R: 1 } },
  "b"
>;

// 初期局面では nextMoves に両方の最短初手が含まれる
type ResMulti1Init = CheckBoard<
  MultiMate1Pos,
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  角  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：飛 金
  `
>;
type _AssertMulti1Init = AssertBoard<ResMulti1Init>;
type _TestMulti1Next = Expect<
  ExpectExtends<"G*5b" | "R*5b", ResMulti1Init["nextMoves"][number]>
>;

// G*5b による詰み（別解1）
type ResMulti1Gold = CheckBoard<
  MultiMate1Pos,
  `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ ・ 金 ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ 角 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _AssertMulti1Gold = AssertBoard<ResMulti1Gold>;
type _TestMulti1GoldStatus = Expect<Equal<ResMulti1Gold["status"], "checkmate">>;
type _TestMulti1GoldLine = Expect<Equal<ResMulti1Gold["line"], ["G*5b"]>>;
type _TestMulti1GoldHand = Expect<
  Equal<ResMulti1Gold["estimatedHands"]["b"], NormalizeHand<{ R: 1 }>>
>;

// R*5b による詰み（別解2）
type ResMulti1Rook = CheckBoard<
  MultiMate1Pos,
  `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ ・ 飛 ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ 角 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _AssertMulti1Rook = AssertBoard<ResMulti1Rook>;
type _TestMulti1RookStatus = Expect<Equal<ResMulti1Rook["status"], "checkmate">>;
type _TestMulti1RookLine = Expect<Equal<ResMulti1Rook["line"], ["R*5b"]>>;
type _TestMulti1RookHand = Expect<
  Equal<ResMulti1Rook["estimatedHands"]["b"], NormalizeHand<{ G: 1 }>>
>;

// ===========================================================================
// 2. 詰むが最短ではない攻め手（1手詰がある局面で3手詰の遠回り手順）は不正解
// ===========================================================================
// 5a=v玉, 4a=v香, 6a=v香, 4c=bB, 持駒: 金1, 銀1
// G*5b は 1手詰。S*5b → 5a6b（または 5a4b）→ ... は1手詰より長いため不正解
// 具体的に: 5a=v玉, 4a=v香, 6a=v香, 6b=v歩, 4c=bB, 5c=bG, 持駒: 金1, 銀1
// - G*5b: 1手詰（正解）
// - S*5b: 5a4b → 4c3b+（3手詰? 4bに逃げると5b銀と4c角で... wait: 4aがv香で6aがv香、5b銀なら4bへ逃げられ、4c角が5bに効いているので5a4bにはG*5aで3手詰！）
type SuboptimalAtRootProblem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  角  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金 銀
`;

// 最短の G*5b は 1手詰で正解
type ResRootOptimal = CheckBoard<
  SuboptimalAtRootProblem,
  `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ v歩 金 ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ 角 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _AssertRootOptimal = AssertBoard<ResRootOptimal>;
type _TestRootOptimalMate = Expect<Equal<ResRootOptimal["status"], "checkmate">>;

// S*5b は3手詰が存在するが最短（1手詰）ではないためエラー
type ResRootSuboptimal = CheckBoard<
  SuboptimalAtRootProblem,
  `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ v歩 銀 ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ 角 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _TestRootSuboptimalStatus = Expect<
  Equal<ResRootSuboptimal["status"], "invalid">
>;
// @ts-expect-error 最短ではない詰み筋上の盤面はエラーになる
type _AssertRootSuboptimal = AssertBoard<ResRootSuboptimal>;

// ===========================================================================
// 3. 途中局面での最短性保証（玉方の早詰み応手後に3手かかる手は不可、1手詰のみ可）
// ===========================================================================
// 5手詰 "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1"
// 1手目 S*2d に対し 2手目 1c1b と逃げた局面では、3手目 S*1c が最短1手詰。
// ここで 2g1f や S*2c（もし3手かかる手があれば）等、1手詰以外の王手は不正解。
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

// 2手目 1c1b 後の最短3手目 S*1c は詰み・正解
type Res5FastMate = CheckBoard<
  Mate5SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ v香 v歩
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v玉
 三 ・ ・ ・ ・ ・ ・ ・ ・ 銀
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ v香 ・ ・
 六 ・ ・ ・ ・ ・ ・ 桂 ・ ・
 七 ・ ・ ・ ・ ・ ・ 金 金 歩
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { maxDepth: 5; maxNodes: 500 }
>;
// wait: 3c に v歩 があるので正しく配置する
type Res5FastMateFixed = CheckBoard<
  Mate5SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ v香 v歩
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v玉
 三 ・ ・ ・ ・ ・ ・ v歩 ・ 銀
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ v香 ・ ・
 六 ・ ・ ・ ・ ・ ・ 桂 ・ ・
 七 ・ ・ ・ ・ ・ ・ 金 金 歩
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { maxDepth: 5; maxNodes: 500 }
>;
type _Assert5FastMate = AssertBoard<Res5FastMateFixed>;
type _Test5FastMateStatus = Expect<Equal<Res5FastMateFixed["status"], "checkmate">>;
type _Test5FastMatePly = Expect<Equal<Res5FastMateFixed["ply"], 3>>;
type _Test5FastMateLine = Expect<
  Equal<Res5FastMateFixed["line"], ["S*2d", "1c1b", "S*1c"]>
>;

// 1c1b のあと S*2c は王手だが1手詰ではない（1b1a で3手以上かかる）ため不正解
type Res5FastNonShortest = CheckBoard<
  Mate5SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ v香 v歩
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v玉
 三 ・ ・ ・ ・ ・ ・ v歩 銀 ・
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ v香 ・ ・
 六 ・ ・ ・ ・ ・ ・ 桂 ・ ・
 七 ・ ・ ・ ・ ・ ・ 金 金 歩
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { maxDepth: 5; maxNodes: 500 }
>;
type _Test5FastNonShortest = Expect<
  Equal<Res5FastNonShortest["status"], "invalid">
>;
// @ts-expect-error 途中局面でも最短詰み以外はエラーになる
type _Assert5FastNonShortest = AssertBoard<Res5FastNonShortest>;

// ===========================================================================
// 4. 合流（同一盤面に複数経路・異なる持ち駒で到達する場合）と曖昧性の維持
// ===========================================================================
// 1手目 G*5b と R*5b の両方が1手詰、さらに先手の手順や持ち駒省略で同一盤面に複数候補が一致し得るケース:
// 5a=v玉, 4a=v香, 6a=v香, 4c=bB, 持駒: 金1 飛1
// 今回は G*5b と R*5b は盤面上の駒が違うため各々1件一致。
// 一方、異なる初手・応手から同一盤面に合流する3手詰を構成する：
// 5a=v玉, 4b=v歩, 6b=v歩, 4c=bG, 6c=bG, 持駒: 金2（ただし余剰持駒あり）
// もしくは、持ち駒省略時に同一盤面へ異なる持ち駒（例：同駒を別経路で取った／打った）で一致するケース：
// 3lkl3/3ppp3/9/4G4/9/9/9/9/9 b G2 1 → 1手目 G*5b (No, 5b has wP)
// 簡潔な合流例：
// 5a=v玉, 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 5d=b飛, 持駒: 金1 銀1
// 飛成なしでも: 5a=v玉, 4a=v香, 6a=v香, 5c=b飛, 持駒: 金1 銀1
// 1手目: G*5b (1手詰) ではなく 3手詰にするため 6b=v歩 なし、5b=空き、4b=v歩, 6b=v歩, 5d=b飛, 持駒: 金1 銀1 -> G*5b 1手詰。
// 3手詰合流：
// 5a=v玉, 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 5e=b飛, 持駒: 金1 銀1, 後手持駒: なし (fillDefenderHand: false)
// 1手目 5e5b+ ではなく、5e5b(不成) と 5e5b+(成) は駒が違う。
// 1手目に G*5b(王手) → 5a4b（ない）
// 3手詰で合流させる例：
// 5b=v玉, 3a=v香, 7a=v香, 4a=v歩, 6a=v歩, 4d=b銀, 6d=b銀, 5e=b金, 持駒: 金1 銀1
// もっと単純に、異なる2つの手順が「同じ手数・同じ盤面」に合流する3手詰（1手目で違う駒を打つのは盤面が変わるため、
// 「1手目X → 2手目Y(取る)」で盤面が同じになり、持ち駒だけ違うケース！）：
// 5a=v玉, 4a=v香, 6a=v香, 4c=bB, 6c=bB, 持駒: 金1 銀1（fillDefenderHand: false）
// いや、1手目 G*5b だと同玉はできない。
// もし 5b が空きで 4a=v歩, 6a=v歩, 5a=v玉, 4c=b龍, 持駒: 金1, 銀1 なら、
// - 1手目 G*5b (王手, 4c龍が5bに効いてない→4b龍にする: 4b=b龍, 6b=v歩, 5a=v玉, 4a=v香, 6a=v歩)
// なら 5b に金を打てば 5a5b できない。
// 1手目に 5b に打った駒を 5a の玉が同玉で取る場合：
// 5a=v玉, 4a=v歩, 6a=v歩, 4c=b角, 6c=b角, 持駒: 金1, 銀1, 桂1...
// もし 1手目 S*5b → 5a5b (同玉) と 1手目 G*5b → 5a5b (同玉) が両方3手詰なら、
// **2手目「5a5b 同玉」の後の盤面は完全に同一**（5b に v玉）、ただし **持ち駒だけ先手・後手が異なる**！
// これを確認しよう！
// 盤面：5b が空き、5a=v玉, 4a=v歩, 6a=v歩, 4b=v歩? いや 5b に逃げ道を作らないため 4b/6b に利き or 駒:
// 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 5a=v玉, 5d=b歩(関係なし), 3d=b角, 7d=b角?
// 待てよ、5a=v玉 が 5b の駒を取ったら 5b に玉が来る！そのあと 5c に金を打って詰みなら 3手詰！
// 5b の左右（4b, 6b）と 6a, 4a, 4c, 5c, 6c を埋めれば 5b の玉が 5c の駒で詰む！
// 配置（fillDefenderHand: false）：
// 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 4c=v歩, 6c=v歩, 5d=b歩, 持駒: 銀1, 金1, 桂? いや 5c に打つ駒が金2なら...
// 持駒が「金1 銀1 飛1」（合計3枚）だと、
// もし 1手目 S*5b → 5a5b（後手持駒に 銀1、先手持駒に 金1 飛1）→ 3手目 G*5c（? 4c/6c は v歩 なので 5b玉は 4a/6a へ戻れないし 4b/6b に歩があるし 5a へ戻れる！あ、5a が空くので 5c に金打っても 5a へ逃げられる！）
// 5a へ逃げられないようにするには 5c に「飛」や「香」を打つ！縦利き！
// 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 4c=v歩, 6c=v歩, 5d=b歩
// 持駒：銀1 桂1 飛1（合計3枚）
// いや、1手目 S*5b → 同玉(5a5b) → R*5c (5aは香車で? いや 5d=b歩 があるので 5c飛は 5a まで効いて詰み！)
// 1手目 G*5b なら？ 金だと 5b に何も効いてないから同玉(5a5b) → 3手目 R*5c で詰み！
// 1手目 R*5b だと？ 1手目 R*5b は 5b に飛を打つと 5a5b 同玉 → 3手目 S*5c? いや 5c 銀では 5a に逃げられるから詰まない！
// 1手目「S*5b」と「G*5b」の両方で 2手目「5a5b」の後に「R*5c」で詰む！
// 待って！1手目「R*5b」にしないため、最初から 5d に bG を置き、5c を空けておき、4c/6c=v歩、4b/6b=v歩、4a/6a=v香、5a=v玉、持駒：金1 銀1 飛1
// 1手目 S*5b → 5a5b 同玉（5b が v玉、4a/6a/4b/6b/4c/6c 封鎖）→ 3手目 R*5c で 5a にも効いて 5d金 が 5c飛 を支えて詰み！
// 1手目 G*5b → 5a5b 同玉 → 3手目 R*5c で詰み！
// 1手目 R*5b → 5a5b 同玉 → 3手目 G*5c? 5a へ逃げられるので不詰！（S*5c も 5a へ逃げられるので不詰！）
// 1手目 G*5b が1手詰にならないか？ 5a=v玉 に対し 5b に金打っても、5b は味方の利きがないので 5a5b 同玉で取れる！（4a/6a/4b/6b は全部後手の駒、5d=bG なので 5b には効いてない！）
// つまり S*5b と G*5b の両方が **完全な最短3手詰** で、しかも 2手目「5a5b 同玉」の後の **盤面は完全に同じ**（持ち駒だけが `{ b: { G: 1, R: 1 }, w: { S: 1 } }` vs `{ b: { S: 1, R: 1 }, w: { G: 1 } }` と異なる）！！
type TranspositionPos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4b": "wP";
    "6b": "wP";
    "4c": "wL";
    "6c": "wL";
    "5d": "bG";
  },
  { b: { G: 1; S: 1; R: 1 }; w: { P: 1 } },
  "b"
>;

// 2手目「5a5b 同玉」の盤面を、持ち駒・手番省略で入力すると両方の合流局面に一致し、
// 正解扱い（valid: true）かつ ambiguous: true となり、一意に定まらない estimatedHands は Union として維持される！
type ResTranspositionOmitted = CheckBoard<
  TranspositionPos,
  `
 一 ・ ・ ・ v香 ・ v香 ・ ・ ・
 二 ・ ・ ・ v歩 v玉 v歩 ・ ・ ・
 三 ・ ・ ・ v香 ・ v香 ・ ・ ・
 四 ・ ・ ・ ・ 金 ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { maxDepth: 5; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type _AssertTransOmitted = AssertBoard<ResTranspositionOmitted>;
type _TestTransStatus = Expect<Equal<ResTranspositionOmitted["status"], "valid">>;
type _TestTransPly = Expect<Equal<ResTranspositionOmitted["ply"], 2>>;
type _TestTransTurn = Expect<Equal<ResTranspositionOmitted["turn"], "b">>;
type _TestTransRem = Expect<Equal<ResTranspositionOmitted["remainingMateIn"], 1>>;
type _TestTransAmbiguous = Expect<IsTrue<ResTranspositionOmitted["ambiguous"]>>;
type _TestTransMatchCount = Expect<Equal<ResTranspositionOmitted["matchCount"], 2>>;
type _TestTransHands = Expect<
  Equal<
    ResTranspositionOmitted["estimatedHands"],
    | { b: NormalizeHand<{ G: 1; R: 1 }>; w: NormalizeHand<{ P: 1; S: 1 }> }
    | { b: NormalizeHand<{ S: 1; R: 1 }>; w: NormalizeHand<{ P: 1; G: 1 }> }
  >
>;

// 同じ合流盤面で「持駒：金 飛」を明示すると、S*5b → 5a5b の1系統のみに確定（ambiguous: false）！
type ResTranspositionExplicit = CheckBoard<
  TranspositionPos,
  `
 一 ・ ・ ・ v香 ・ v香 ・ ・ ・
 二 ・ ・ ・ v歩 v玉 v歩 ・ ・ ・
 三 ・ ・ ・ v香 ・ v香 ・ ・ ・
 四 ・ ・ ・ ・ 金 ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・

 持駒：金 飛
  `,
  { maxDepth: 5; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type _AssertTransExplicit = AssertBoard<ResTranspositionExplicit>;
type _TestTransExplicitAmbig = Expect<
  IsFalse<ResTranspositionExplicit["ambiguous"]>
>;
type _TestTransExplicitLine = Expect<
  Equal<ResTranspositionExplicit["line"], ["S*5b", "5a5b"]>
>;

// ===========================================================================
// 5. 無関係な詰み盤面（初期局面から到達不能）は不正解
// ===========================================================================
type UnrelatedMateBoard = `
 一 ・ ・ ・ ・ v玉 ・ ・ ・ ・
 二 ・ ・ ・ ・ 金 ・ ・ ・ ・
 三 ・ ・ ・ ・ 金 ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
`;
type ResUnrelated = CheckBoard<
  "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1",
  UnrelatedMateBoard
>;
type _TestUnrelatedStatus = Expect<Equal<ResUnrelated["status"], "invalid">>;
// @ts-expect-error 無関係な詰み盤面はエラーになる
type _AssertUnrelated = AssertBoard<ResUnrelated>;
