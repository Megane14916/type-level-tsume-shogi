import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type {
  AssertionOf,
  AssertPuzzle,
  AttackMovesUSI,
  CheckPuzzle,
  DefenseMovesUSI,
  ValidateLine,
} from "../../src/puzzle";
import type { Answer as Mate1Ans, Problem as Mate1Prob } from "../../examples/interactive/mate-in-1";
import type { Answer as Mate3Ans, Problem as Mate3Prob } from "../../examples/interactive/mate-in-3";
import type { Answer as Mate5Ans, Problem as Mate5Prob } from "../../examples/interactive/mate-in-5";

// ===========================================================================
// 1. 正しい 1手詰・3手詰・5手詰の検証
// ===========================================================================
type Res1 = CheckPuzzle<Mate1Prob, Mate1Ans>;
type _TestMate1Valid = Expect<IsTrue<Res1["valid"]>>;
type _TestMate1Status = Expect<Equal<Res1["status"], "checkmate">>;
type _TestMate1Moves = Expect<Equal<Res1["moves"], ["G*5b"]>>;
type _TestMate1OptNotChecked = Expect<Equal<Res1["optimality"]["status"], "not-checked">>;
type _AssertMate1 = AssertPuzzle<AssertionOf<Res1>>;

type Res3 = CheckPuzzle<Mate3Prob, Mate3Ans>;
type _TestMate3Valid = Expect<IsTrue<Res3["valid"]>>;
type _TestMate3Moves = Expect<Equal<Res3["moves"], ["S*2d", "1c1d", "2f1e"]>>;
type _AssertMate3 = AssertPuzzle<AssertionOf<Res3>>;

type Res5 = CheckPuzzle<Mate5Prob, Mate5Ans>;
type _TestMate5Valid = Expect<IsTrue<Res5["valid"]>>;
type _TestMate5Moves = Expect<
  Equal<Res5["moves"], ["S*2d", "1c1d", "S*1e", "1d2e", "2g1f"]>
>;
type _AssertMate5 = AssertPuzzle<AssertionOf<Res5>>;

// ===========================================================================
// 2. 各種反則・詰将棋ルール違反の検出
// ===========================================================================

// 2-a. 攻め方の非王手
type NonCheckStep = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  金  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type ResNonCheck = CheckPuzzle<Mate1Prob, [NonCheckStep]>;
type _TestNonCheck = Expect<
  Equal<ResNonCheck extends { valid: false; reason: infer R } ? R : never, "not-checking">
>;

// 2-b. 玉方の王手放置（3手詰の2手目で玉が王手のかかったまま別の駒を動かす）
type IgnoreCheckPly2 = `
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v歩  銀  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type ResIgnoreCheck = CheckPuzzle<Mate3Prob, [Mate3Ans[0], IgnoreCheckPly2]>;
type _TestIgnoreCheck = Expect<IsFalse<ResIgnoreCheck["valid"]>>;

// 2-c. 二歩
type NifuProblem = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：歩
`;
type NifuStep = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  歩  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type ResNifu = CheckPuzzle<NifuProblem, [NifuStep]>;
type _TestNifu = Expect<
  Equal<ResNifu extends { valid: false; reason: infer R } ? R : never, "double-pawn">
>;

// 2-d. 打ち歩詰め
type UchifuzumeProblem = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：歩
`;
type UchifuzumeStep = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  歩  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type ResUchifuzume = CheckPuzzle<UchifuzumeProblem, [UchifuzumeStep]>;
type _TestUchifuzume = Expect<
  Equal<
    ResUchifuzume extends { valid: false; reason: infer R } ? R : never,
    "drop-pawn-mate"
  >
>;

// 2-e. 強制成り違反（2段目の歩を1段目へ不成で進む）
type MandatoryPromoProblem = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  ・  歩  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：なし
`;
type MandatoryPromoViolation = `
 一   ・  ・  ・ v香 v玉  歩  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type ResMandatoryPromo = CheckPuzzle<MandatoryPromoProblem, [MandatoryPromoViolation]>;
type _TestMandatoryPromo = Expect<
  Equal<
    ResMandatoryPromo extends { valid: false; reason: infer R } ? R : never,
    "mandatory-promotion"
  >
>;

// 2-f. 持ち駒記述と実持ち駒の不一致（1手詰で金を打ったのに `持駒：金` と書いた）
type HandMismatchStep = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金
`;
type ResHandMismatch = CheckPuzzle<Mate1Prob, [HandMismatchStep]>;
type _TestHandMismatch = Expect<
  Equal<
    ResHandMismatch extends { valid: false; reason: infer R } ? R : never,
    "hand-mismatch"
  >
>;

// 2-g. 最終局面が詰んでいない（3手詰を1手目で止めた）
type ResNotMate = CheckPuzzle<Mate3Prob, [Mate3Ans[0]]>;
type _TestNotMate = Expect<
  Equal<ResNotMate extends { valid: false; reason: infer R } ? R : never, "not-checkmate">
>;

// 2-h. 玉方の手で終了
type ResEndedOnDef = CheckPuzzle<Mate3Prob, [Mate3Ans[0], Mate3Ans[1]]>;
type _TestEndedOnDef = Expect<
  Equal<
    ResEndedOnDef extends { valid: false; reason: infer R } ? R : never,
    "ended-on-defender-turn"
  >
>;

// 2-i. 詰み成立後の余分な指し手
type ExtraAfterMate = CheckPuzzle<Mate1Prob, [Mate1Ans[0], Mate1Prob]>;
type _TestAlreadyCheckmate = Expect<
  Equal<
    ExtraAfterMate extends { valid: false; reason: infer R } ? R : never,
    "already-checkmate"
  >
>;

// ===========================================================================
// 3. 無駄合によるルールモード間の差異（rules: "tsume" vs "all-defenses"）
//    smoke-interpose-useless: 3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1 (fill=false)
// ===========================================================================
type UselessInterposeProb = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  角  ・  ・
 五   ・  ・  ・  ・  ・  飛  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 先手持駒：なし
 後手持駒：歩
 手番：先手
`;

type UselessStep1 = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  角  ・  ・
 五   ・  ・  ・  ・  飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;

type UselessStep2 = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩 v歩 v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  角  ・  ・
 五   ・  ・  ・  ・  飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;

type UselessStep3 = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  龍 v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  角  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;

// tsume モードでは 1手（4e5e）で既に詰み、無駄合P*5b を続けると already-checkmate
type ResUselessTsume1 = CheckPuzzle<UselessInterposeProb, [UselessStep1], { rules: "tsume" }>;
type _TestUselessTsume1 = Expect<IsTrue<ResUselessTsume1["valid"]>>;

type ResUselessTsume3 = CheckPuzzle<
  UselessInterposeProb,
  [UselessStep1, UselessStep2, UselessStep3],
  { rules: "tsume" }
>;
type _TestUselessTsume3Rejected = Expect<
  Equal<
    ResUselessTsume3 extends { valid: false; reason: infer R } ? R : never,
    "already-checkmate"
  >
>;

// all-defenses モードでは 1手では詰まず、3手（4e5e -> P*5b -> 5e5b+）で詰み
type ResUselessAD1 = CheckPuzzle<
  UselessInterposeProb,
  [UselessStep1],
  { rules: "all-defenses" }
>;
type _TestUselessAD1 = Expect<
  Equal<ResUselessAD1 extends { valid: false; reason: infer R } ? R : never, "not-checkmate">
>;

type ResUselessAD3 = CheckPuzzle<
  UselessInterposeProb,
  [UselessStep1, UselessStep2, UselessStep3],
  { rules: "all-defenses" }
>;
type _TestUselessAD3 = Expect<IsTrue<ResUselessAD3["valid"]>>;

// ===========================================================================
// 4. 双玉詰将棋・後手攻め詰将棋
// ===========================================================================
type DualKingProb = `
 一   ・  ・  ・  ・  ・  ・  ・ v玉 v香
 二   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 三   ・  ・  ・  ・  ・  ・  金  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  飛
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  玉  ・
 先手持駒：金
 後手持駒：なし
 手番：先手
`;
type DualKingStep1 = `
 一   ・  ・  ・  ・  ・  ・  ・ v玉 v香
 二   ・  ・  ・  ・  ・  ・ v歩  金  ・
 三   ・  ・  ・  ・  ・  ・  金  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  飛
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  玉  ・
`;
type ResDualKing = CheckPuzzle<DualKingProb, [DualKingStep1]>;
type _TestDualKing = Expect<IsTrue<ResDualKing["valid"]>>;

// 後手攻め 3手詰（smoke-m3-white-attacker: 9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w s 1）
type WhiteAttackerProb = `
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四  v歩 v金  ・  ・  ・  ・  ・  ・  ・
 五   ・ v歩  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  香  ・  ・  ・  ・  ・  ・
 七   玉  ・  歩  ・  ・  ・  ・  ・  ・
 八   歩  歩  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：銀
 手番：後手
`;
type WhiteAttackerSteps = [
  `
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四  v歩 v金  ・  ・  ・  ・  ・  ・  ・
 五   ・ v歩  ・  ・  ・  ・  ・  ・  ・
 六   ・ v銀  香  ・  ・  ・  ・  ・  ・
 七   玉  ・  歩  ・  ・  ・  ・  ・  ・
 八   歩  歩  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  `
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四  v歩 v金  ・  ・  ・  ・  ・  ・  ・
 五   ・ v歩  ・  ・  ・  ・  ・  ・  ・
 六   玉 v銀  香  ・  ・  ・  ・  ・  ・
 七   ・  ・  歩  ・  ・  ・  ・  ・  ・
 八   歩  歩  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  `
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四  v歩  ・  ・  ・  ・  ・  ・  ・  ・
 五  v金 v歩  ・  ・  ・  ・  ・  ・  ・
 六   玉 v銀  香  ・  ・  ・  ・  ・  ・
 七   ・  ・  歩  ・  ・  ・  ・  ・  ・
 八   歩  歩  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResWhiteAttacker = CheckPuzzle<WhiteAttackerProb, WhiteAttackerSteps>;
type _TestWhiteAttacker = Expect<IsTrue<ResWhiteAttacker["valid"]>>;
type _TestWhiteAttackerMoves = Expect<
  Equal<ResWhiteAttacker["moves"], ["S*8f", "9g9f", "8d9e"]>
>;

// ===========================================================================
// 5. 強制詰み・最短性検証（verifyOptimality / verifyIntermediateOptimality）
// ===========================================================================

// 5-a. ルート最短性検証（scope: "root-only"）と途中最適性検証（scope: "intermediate"）
type Res1RootOpt = CheckPuzzle<Mate1Prob, Mate1Ans, { verifyOptimality: true }>;
type _TestMate1RootOpt = Expect<IsTrue<Res1RootOpt["valid"]>>;
type _TestMate1RootScope = Expect<Equal<Res1RootOpt["optimality"]["scope"], "root-only">>;

type Res3FullOpt = CheckPuzzle<
  Mate3Prob,
  Mate3Ans,
  { verifyIntermediateOptimality: true }
>;
type _TestMate3FullOpt = Expect<IsTrue<Res3FullOpt["valid"]>>;
type _TestMate3FullScope = Expect<
  Equal<Res3FullOpt["optimality"]["scope"], "intermediate">
>;

// 5-b. 強制詰みではない代表手順（玉方が協力すれば詰むが、本来は不詰）
// 6lk1/6ppp/9/9/9/9/9/9/9 b GN 1（fill=false）:
// 1. N*1c → 2. 2a1a → 3. G*2a は合法な3手協力詰みだが、2手目に 1b1c（歩で桂を取る）で不詰。
type CooperativeProb = `
 一   ・  ・  ・  ・  ・  ・ v香 v玉  ・
 二   ・  ・  ・  ・  ・  ・ v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：金 桂
 後手持駒：なし
 手番：先手
`;
type CooperativeLine = [
  // 1手目：N*1c（王手）
  `
 一   ・  ・  ・  ・  ・  ・ v香 v玉  ・
 二   ・  ・  ・  ・  ・  ・ v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 2手目：2a1a（協力応手：1b1c と取れば逃れ）
  `
 一   ・  ・  ・  ・  ・  ・ v香  ・ v玉
 二   ・  ・  ・  ・  ・  ・ v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 3手目：G*2a（詰み：1c 桂が 2a を支える）
  `
 一   ・  ・  ・  ・  ・  ・ v香  金 v玉
 二   ・  ・  ・  ・  ・  ・ v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];

// 通常の詰み検証（verifyOptimality: false）では代表手順として合法かつ詰み
type ResCoopNoOpt = CheckPuzzle<CooperativeProb, CooperativeLine>;
type _TestCoopNoOptValid = Expect<IsTrue<ResCoopNoOpt["valid"]>>;

// 強制詰み検証（verifyOptimality: true）では不詰（not-forced-mate）として検出
type ResCoopWithOpt = CheckPuzzle<
  CooperativeProb,
  CooperativeLine,
  { verifyOptimality: true; maxDepth: 5; maxNodes: 300 }
>;
type _TestCoopWithOptRejected = Expect<
  Equal<
    ResCoopWithOpt extends { valid: false; reason: infer R } ? R : never,
    "not-forced-mate"
  >
>;

// 5-b2. 複数最短初手がある場合、solution[0] 以外の別最短初手も合格する（firstMoves ベース検証）
type MultiFirstProb = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：金 飛
 後手持駒：なし
 手番：先手
`;
type MultiFirstGold = [
  `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type MultiFirstRook = [
  `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・  ・  飛  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResMultiGold = CheckPuzzle<MultiFirstProb, MultiFirstGold, { verifyOptimality: true }>;
type ResMultiRook = CheckPuzzle<MultiFirstProb, MultiFirstRook, { verifyOptimality: true }>;
type _TestMultiGoldValid = Expect<IsTrue<ResMultiGold["valid"]>>;
type _TestMultiRookValid = Expect<IsTrue<ResMultiRook["valid"]>>;

// 5-b3. 1手詰の問題に3手の遠回り詰みを入力した場合は not-shortest-mate になる
type DetourProb = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：金 飛
 後手持駒：なし
 手番：先手
`;
type DetourMateLine = [
  // 1手目：R*4a（横から王手）
  `
 一   ・  ・  ・  ・ v玉  飛  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 2手目：5a4a（同玉）
  `
 一   ・  ・  ・  ・  ・ v玉  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 3手目：G*4b（5c金支えで頭金詰み）
  `
 一   ・  ・  ・  ・  ・ v玉  ・  ・  ・
 二   ・  ・  ・  ・  ・  金  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResDetourNoOpt = CheckPuzzle<DetourProb, DetourMateLine>;
type _TestDetourNoOptValid = Expect<IsTrue<ResDetourNoOpt["valid"]>>;
type ResDetourWithOpt = CheckPuzzle<
  DetourProb,
  DetourMateLine,
  { verifyOptimality: true; maxDepth: 3 }
>;
type _TestDetourNotShortest = Expect<
  Equal<
    ResDetourWithOpt extends { valid: false; reason: infer R } ? R : never,
    "not-shortest-mate"
  >
>;

// 5-c. 探索上限到達時は誤答（invalid）ではなく検証不能（status: "unverified"）として扱う
type ResOptBudgetExceeded = CheckPuzzle<
  Mate3Prob,
  Mate3Ans,
  { verifyOptimality: true; maxDepth: 3; maxNodes: 1 }
>;
type _TestOptUnverifiedStatus = Expect<Equal<ResOptBudgetExceeded["status"], "unverified">>;
type _TestOptUnverifiedReason = Expect<
  Equal<ResOptBudgetExceeded["reason"], "optimality-unverified">
>;

// ===========================================================================
// 6. エディタ向け型エラー（@ts-expect-error による負のテスト）
// ===========================================================================

// @ts-expect-error 攻め方の非王手で実際にコンパイルエラーが発生する
type _ErrNonCheck = AssertPuzzle<AssertionOf<ResNonCheck>>;

// @ts-expect-error 最終局面が詰んでいない場合に実際にコンパイルエラーが発生する
type _ErrNotMate = AssertPuzzle<AssertionOf<ResNotMate>>;

// @ts-expect-error 持ち駒不一致で実際にコンパイルエラーが発生する
type _ErrHandMismatch = AssertPuzzle<AssertionOf<ResHandMismatch>>;

// @ts-expect-error 二歩の反則で実際にコンパイルエラーが発生する
type _ErrNifu = AssertPuzzle<AssertionOf<ResNifu>>;

// @ts-expect-error 打ち歩詰めの反則で実際にコンパイルエラーが発生する
type _ErrUchifuzume = AssertPuzzle<AssertionOf<ResUchifuzume>>;

// @ts-expect-error 探索上限未検証の場合も成功扱いにならずコンパイルエラーが発生する
type _ErrUnverified = AssertPuzzle<AssertionOf<ResOptBudgetExceeded>>;

// @ts-expect-error never は空虚に extends true を通過せず必ずエラーになる
type _ErrNeverGuard = AssertPuzzle<AssertionOf<never>>;

// @ts-expect-error 広い boolean は通過せず必ずエラーになる
type _ErrWideBoolGuard = AssertPuzzle<AssertionOf<{ valid: boolean; status: "checkmate" }>>;

// @ts-expect-error 曖昧な Union 結果は通過せず必ずエラーになる
type _ErrUnionGuard = AssertPuzzle<AssertionOf<Res1 | ResNonCheck>>;

// @ts-expect-error CheckPuzzle に never を渡しても空虚に成功しない
type _ErrCheckNever = AssertPuzzle<AssertionOf<CheckPuzzle<never, Mate1Ans>>>;

// ===========================================================================
// 7. レビュー指摘対応の追加テスト（P1/P2/P2-5）
// ===========================================================================

// 7-a. 省略可能要素付きタプル（[Step?]）・長さ Union タプル・any・不正オプション群の厳格拒否（P1-2, P1-3）
// @ts-expect-error strictNullChecks 下では省略可能要素付きタプル自体が readonly string[] 制約を満たさない
type _ErrOptionalTupleConstraint = CheckPuzzle<Mate1Prob, [Mate1Ans[0], "GARBAGE"?]>;
// 仮にタプル長が Union になる型（例：1手または2手の Union）が渡されても invalid-input で拒否
type ResUnionLenTuple = CheckPuzzle<Mate1Prob, [Mate1Ans[0]] | [Mate1Ans[0], Mate1Ans[0]]>;
type _TestUnionLenTupleRejected = Expect<
  Equal<
    ResUnionLenTuple extends { valid: false; reason: infer R } ? R : never,
    "invalid-input"
  >
>;
type ResAnyOptVerify = CheckPuzzle<Mate1Prob, Mate1Ans, { verifyOptimality: any }>;
type _TestAnyOptVerifyRejected = Expect<
  Equal<
    ResAnyOptVerify extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResAnyOptRules = CheckPuzzle<Mate1Prob, Mate1Ans, { rules: any }>;
type _TestAnyOptRulesRejected = Expect<
  Equal<
    ResAnyOptRules extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResNegMaxDepth = CheckPuzzle<Mate1Prob, Mate1Ans, { maxDepth: -1 }>;
type _TestNegMaxDepthRejected = Expect<
  Equal<
    ResNegMaxDepth extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResFracMaxDepth = CheckPuzzle<Mate1Prob, Mate1Ans, { maxDepth: 1.5 }>;
type _TestFracMaxDepthRejected = Expect<
  Equal<
    ResFracMaxDepth extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResUnionRules = CheckPuzzle<
  Mate1Prob,
  Mate1Ans,
  { rules: "tsume" | "all-defenses" }
>;
type _TestUnionRulesRejected = Expect<
  Equal<
    ResUnionRules extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResWideBoolFill = CheckPuzzle<
  Mate1Prob,
  Mate1Ans,
  { fillDefenderHand: boolean }
>;
type _TestWideBoolFillRejected = Expect<
  Equal<
    ResWideBoolFill extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResNeverOptions = CheckPuzzle<Mate1Prob, Mate1Ans, never>;
type _TestNeverOptionsRejected = Expect<
  Equal<
    ResNeverOptions extends { valid: false; reason: infer R } ? R : never,
    "invalid-options"
  >
>;
type ResAnyProblem = CheckPuzzle<any, Mate1Ans>;
type _TestAnyProblemRejected = Expect<
  Equal<
    ResAnyProblem extends { valid: false; reason: infer R } ? R : never,
    "invalid-input"
  >
>;
type ResAnySteps = CheckPuzzle<Mate1Prob, any>;
type _TestAnyStepsRejected = Expect<
  Equal<
    ResAnySteps extends { valid: false; reason: infer R } ? R : never,
    "invalid-input"
  >
>;

// 7-b. empty-answer と initial-position-already-in-check
type ResEmptyAnswer = CheckPuzzle<Mate1Prob, []>;
type _TestEmptyAnswer = Expect<
  Equal<
    ResEmptyAnswer extends { valid: false; reason: infer R } ? R : never,
    "empty-answer"
  >
>;
type AlreadyCheckedInit = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：金
`;
type ResAlreadyChecked = CheckPuzzle<AlreadyCheckedInit, Mate1Ans>;
type _TestAlreadyCheckedInit = Expect<
  Equal<
    ResAlreadyChecked extends { valid: false; reason: infer R } ? R : never,
    "initial-position-already-in-check"
  >
>;

// 7-c. AttackMovesUSI / DefenseMovesUSI の片玉日本語盤面および never/any/Union/不正オプション防御（P1-1）
type SingleKingDefenseDiagram = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  飛  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：なし
 後手持駒：金
 手番：後手
`;
type DefMovesSingleKing = DefenseMovesUSI<SingleKingDefenseDiagram, { rules: "all-defenses" }>;
type _TestDefMovesSingleKingNotNever = Expect<
  Equal<"5a4a" extends DefMovesSingleKing[number] ? true : false, true>
>;
type _TestDefMovesSingleKingHasDrop = Expect<
  Equal<"G*5b" extends DefMovesSingleKing[number] ? true : false, true>
>;
type _TestDefMovesNever = Expect<Equal<DefenseMovesUSI<never>, never>>;
type _TestDefMovesAny = Expect<Equal<DefenseMovesUSI<any>, never>>;
type _TestDefMovesUnion = Expect<
  Equal<DefenseMovesUSI<SingleKingDefenseDiagram | Mate1Prob>, never>
>;
type _TestDefMovesInvalidOpts = Expect<
  Equal<DefenseMovesUSI<SingleKingDefenseDiagram, never>, never>
>;
type _TestAtkMovesNever = Expect<Equal<AttackMovesUSI<never>, never>>;
type _TestAtkMovesAny = Expect<Equal<AttackMovesUSI<any>, never>>;
type _TestAtkMovesInvalidOpts = Expect<
  Equal<AttackMovesUSI<Mate1Prob, { rules: "tsume" | "all-defenses" }>, never>
>;

// 7-d. 無駄合打ちが直接 useless-interposition として拒否されるケース
// 1. 4e5e に対して玉方には 9e5e（飛車を取る有効応手）があるため 1手目時点では詰みではない。
// にもかかわらず 2手目に P*5b を打つと 5e5b+（4c金支え）で即詰みの無駄合となるため、
// rules: "tsume" では ply:2 で useless-interposition、rules: "all-defenses" では合法になる。
type UselessInterposeDirectProb = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  金  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五  v飛  ・  ・  ・  ・  飛  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：なし
 後手持駒：歩
 手番：先手
`;
type UselessDirectLine = [
  `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  金  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五  v飛  ・  ・  ・  飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩 v歩 v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  金  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五  v飛  ・  ・  ・  飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResUselessDirectTsume = ValidateLine<
  UselessInterposeDirectProb,
  UselessDirectLine,
  { rules: "tsume" }
>;
type _TestUselessDirectRejectedInTsume = Expect<
  Equal<
    ResUselessDirectTsume extends { valid: false; reason: infer R; ply: infer P }
      ? [R, P]
      : never,
    ["useless-interposition", 2]
  >
>;
type ResUselessDirectAllDef = ValidateLine<
  UselessInterposeDirectProb,
  UselessDirectLine,
  { rules: "all-defenses" }
>;
type _TestUselessDirectAllowedInAllDef = Expect<IsTrue<ResUselessDirectAllDef["valid"]>>;

// 7-e. 3手強制詰み局面で非最短初手の3手協力詰みを入力（not-optimal-first-move）
// 5Glk1/5Bppp/9/9/9/9/9/9/9 b GN 1（fill=false）:
// 最短強制詰みは 1. 4b3a+（馬は1aに利かないため2a1a強制）→ 2. 2a1a → 3. G*2a（3手）。
// 一方 1. N*1c → 2. 2a1a → 3. G*2a は合法な3手協力詰みだが 1. N*1c は 1b1c で逃れ（最短初手ではない）。
type NotOptFirstProb = `
 一   ・  ・  ・  ・  ・  金 v香 v玉  ・
 二   ・  ・  ・  ・  ・  角 v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：金 桂
 後手持駒：なし
 手番：先手
`;
type NotOptFirstLine = [
  `
 一   ・  ・  ・  ・  ・  金 v香 v玉  ・
 二   ・  ・  ・  ・  ・  角 v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  `
 一   ・  ・  ・  ・  ・  金 v香  ・ v玉
 二   ・  ・  ・  ・  ・  角 v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  `
 一   ・  ・  ・  ・  ・  金 v香  金 v玉
 二   ・  ・  ・  ・  ・  角 v歩 v歩 v歩
 三   ・  ・  ・  ・  ・  ・  ・  ・  桂
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResNotOptFirst = CheckPuzzle<
  NotOptFirstProb,
  NotOptFirstLine,
  { verifyOptimality: true; maxDepth: 3; maxNodes: 300 }
>;
type _TestNotOptFirstRejected = Expect<
  Equal<
    ResNotOptFirst extends { valid: false; reason: infer R; ply: infer P }
      ? [R, P]
      : never,
    ["not-optimal-first-move", 1]
  >
>;

// 7-f. 途中最適性検証（verifyIntermediateOptimality: true）の負のテスト（intermediate-not-optimal）
// 5手詰（Mate5）で 1. S*2d → 2. 1c1d までは最適だが、3手目 2d1e（銀引き王手）は 1d1c で逃れる非最適手。
// 協力応手 4. 1d2e → 5. 2g1f で5手詰には到達するため、root-only では合格し intermediate で ply:3 拒否される。
type MidNonOptProb = `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：銀2
 後手持駒：なし
 手番：先手
`;
type MidNonOptLine = [
  // 1手目：S*2d（最短初手）
  `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 2手目：1c1d（最長応手）
  `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 3手目：2d1e（銀斜め後ろ引き：非最適手、1d1c で逃れ）
  `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  ・ v玉
 五   ・  ・  ・  ・  ・  ・ v香  ・  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 4手目：1d2e（協力応手）
  `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 5手目：2g1f（詰み）
  `
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  金
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];
type ResMidRootOnly = CheckPuzzle<
  MidNonOptProb,
  MidNonOptLine,
  { verifyOptimality: true; maxDepth: 5; maxNodes: 500 }
>;
type _TestMidRootOnlyPasses = Expect<
  Equal<
    ResMidRootOnly extends { valid: true; optimality: { scope: infer S } } ? S : never,
    "root-only"
  >
>;
type ResMidFullOpt = CheckPuzzle<
  MidNonOptProb,
  MidNonOptLine,
  { verifyIntermediateOptimality: true; maxDepth: 5; maxNodes: 500 }
>;
type _TestMidFullOptRejected = Expect<
  Equal<
    ResMidFullOpt extends { valid: false; reason: infer R; ply: infer P }
      ? [R, P]
      : never,
    ["intermediate-not-optimal", 3]
  >
>;
