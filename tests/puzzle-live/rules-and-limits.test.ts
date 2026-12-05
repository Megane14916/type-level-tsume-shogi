import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type {
  AssertBoard,
  BoardAssertionOf,
  CheckBoard,
  ExpectBoard,
} from "../../src/puzzle-live";
import type { MatchTargetBoardInSolutionTree } from "../../src/puzzle-live/match-board";
import type { TreeAttackLoop, TreeDefendLoop } from "../../src/puzzle-live/solution-tree";
import type { CreateBudget } from "../../src/search/budget";

// ===========================================================================
// 1. rules: "tsume" vs "all-defenses"（無駄合の扱い）
// ===========================================================================
// 5a=v玉, 4a=v香, 6a=v香, 4b=v歩, 6b=v歩, 4c=金, 4e=飛, 後手持駒: 歩1
// 1手目 4e5e で王手:
// - rules: "tsume" では 5b/5c/5d への歩合が無駄合除外されるため 1手詰（4e5e 後の盤面が checkmate）
// - rules: "all-defenses" では 5b/5c/5d への歩合を探索するため 3手詰（4e5e 後は valid / 途中局面）
type UselessProblemSFEN = "3lkl3/3p1p3/5G3/9/5R3/9/9/9/9 b p 1";

type After4e5eBoard = `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ v歩 ・ v歩 ・ ・ ・
 三 ・ ・ ・ ・ ・ 金 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ 飛 ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
`;

type ResUselessTsume = CheckBoard<
  UselessProblemSFEN,
  After4e5eBoard,
  { rules: "tsume"; maxDepth: 5; fillDefenderHand: false }
>;
type _AssertUselessTsume = AssertBoard<ResUselessTsume>;
type _TestUselessTsumeStatus = Expect<
  Equal<ResUselessTsume["status"], "checkmate">
>;
type _TestUselessTsumeRem = Expect<Equal<ResUselessTsume["remainingMateIn"], 0>>;

type ResUselessAllDef = CheckBoard<
  UselessProblemSFEN,
  After4e5eBoard,
  { rules: "all-defenses"; maxDepth: 5; fillDefenderHand: false }
>;
type _AssertUselessAllDef = AssertBoard<ResUselessAllDef>;
type _TestUselessAllDefStatus = Expect<
  Equal<ResUselessAllDef["status"], "valid">
>;
type _TestUselessAllDefRem = Expect<
  Equal<ResUselessAllDef["remainingMateIn"], 2>
>;

// 歩合（5b に v歩）の盤面は all-defenses では正解、tsume では不正解
type DropInterposeBoard = `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ v歩 v歩 v歩 ・ ・ ・
 三 ・ ・ ・ ・ ・ 金 ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ 飛 ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
`;

type ResInterposeAllDef = CheckBoard<
  UselessProblemSFEN,
  DropInterposeBoard,
  { rules: "all-defenses"; maxDepth: 5; fillDefenderHand: false }
>;
type _AssertInterposeAllDef = AssertBoard<ResInterposeAllDef>;
type _TestInterposeAllDefPly = Expect<Equal<ResInterposeAllDef["ply"], 2>>;

type ResInterposeTsume = CheckBoard<
  UselessProblemSFEN,
  DropInterposeBoard,
  { rules: "tsume"; maxDepth: 5; fillDefenderHand: false }
>;
type _TestInterposeTsumeStatus = Expect<
  Equal<ResInterposeTsume["status"], "invalid">
>;
// @ts-expect-error tsume モードでは無駄合の盤面はエラーになる
type _AssertInterposeTsume = AssertBoard<ResInterposeTsume>;

// ===========================================================================
// 2. 打ち歩詰め（打ち歩詰めのみの局面は no-mate、別手があれば打ち歩詰め盤面は invalid）
// ===========================================================================
type UchifuzumeOnlySFEN = "3lkl3/9/4G4/9/9/9/9/9/9 b P 1";
type ResUchifuzumeNoMate = CheckBoard<
  UchifuzumeOnlySFEN,
  `
 一 ・ ・ ・ v香 v玉 v香 ・ ・ ・
 二 ・ ・ ・ ・ 歩 ・ ・ ・ ・
 三 ・ ・ ・ ・ 金 ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { fillDefenderHand: false }
>;
type _TestUchifuzumeNoMate = Expect<
  Equal<ResUchifuzumeNoMate["status"], "no-mate">
>;
// @ts-expect-error 初期局面が不詰の場合はエラーになる
type _AssertUchifuzumeNoMate = AssertBoard<ResUchifuzumeNoMate>;

// ===========================================================================
// 3. 双玉詰将棋 ＆ 後手攻め ＆ fillDefenderHand
// ===========================================================================
// 双玉（5a=v玉, 5c=金, 9i=玉, 持駒: 金）
type DualKingSFEN = "4k4/9/4G4/9/9/9/9/9/K8 b G 1";
type ResDualKing = CheckBoard<
  DualKingSFEN,
  `
 一 ・ ・ ・ ・ v玉 ・ ・ ・ ・
 二 ・ ・ ・ ・ 金 ・ ・ ・ ・
 三 ・ ・ ・ ・ 金 ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 玉 ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _AssertDualKing = AssertBoard<ResDualKing>;
type _TestDualKingStatus = Expect<Equal<ResDualKing["status"], "checkmate">>;

// 後手攻め（9i=玉, 9g=v金, 後手持駒: 金）
type WhiteAttackerDiagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七  v金  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   玉  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
 手番：後手
`;
type ResWhiteAttacker = CheckBoard<
  WhiteAttackerDiagram,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 v金 ・ ・ ・ ・ ・ ・ ・ ・
 八 v金 ・ ・ ・ ・ ・ ・ ・ ・
 九 玉 ・ ・ ・ ・ ・ ・ ・ ・

 持駒：なし
 手番：先手
  `
>;
type _AssertWhiteAttacker = AssertBoard<ResWhiteAttacker>;
type _TestWhiteAttackerStatus = Expect<
  Equal<ResWhiteAttacker["status"], "checkmate">
>;
type _TestWhiteAttackerTurn = Expect<Equal<ResWhiteAttacker["turn"], "b">>;
type _TestWhiteAttackerLine = Expect<
  Equal<ResWhiteAttacker["line"], ["G*9h"]>
>;

// ===========================================================================
// 4. 連続王手の千日手
// ===========================================================================
type PerpetualLoopPos = CreatePosition<
  {
    "1e": "wK";
    "1d": "wP";
    "2d": "wP";
    "3e": "wL";
    "3f": "wL";
    "1g": "wL";
    "2g": "wL";
    "2f": "bR";
  },
  {},
  "b"
>;
type ResPerpetual = CheckBoard<
  PerpetualLoopPos,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 五 ・ ・ ・ ・ ・ ・ v香 ・ v玉
 六 ・ ・ ・ ・ ・ ・ v香 飛 ・
 七 ・ ・ ・ ・ ・ ・ ・ v香 v香
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `,
  { maxDepth: 5 }
>;
type _TestPerpetualNoMate = Expect<Equal<ResPerpetual["status"], "no-mate">>;
// @ts-expect-error 連続王手の千日手のみの局面は不詰エラー
type _AssertPerpetual = AssertBoard<ResPerpetual>;

// ===========================================================================
// 5. 深さ制限・ノード予算・初期局面早期終了（skipInitialSolve）
// ===========================================================================
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type Mate3InitDiagram = `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 三 ・ ・ ・ ・ ・ ・ v歩 ・ v玉
 四 ・ ・ ・ ・ ・ ・ v香 ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ 歩 ・
 六 ・ ・ ・ ・ ・ ・ ・ 金 歩
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・

 持駒：銀
`;
type Mate3Ply1Diagram = `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 三 ・ ・ ・ ・ ・ ・ v歩 ・ v玉
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ ・ 歩 ・
 六 ・ ・ ・ ・ ・ ・ ・ 金 歩
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
`;

// 深さ制限（3手詰を maxDepth: 1 で判定）
type ResDepthLimit = CheckBoard<
  Mate3SFEN,
  Mate3Ply1Diagram,
  { maxDepth: 1; maxNodes: 500 }
>;
type _TestDepthLimit = Expect<Equal<ResDepthLimit["status"], "depth-limit">>;
// @ts-expect-error depth-limit は未確定のためエラーになる
type _AssertDepthLimit = AssertBoard<ResDepthLimit>;

// ノード予算不足（3手詰を maxNodes: 2 で判定）
type ResNodeLimit = CheckBoard<
  Mate3SFEN,
  Mate3Ply1Diagram,
  { maxDepth: 5; maxNodes: 2 }
>;
type _TestNodeLimit = Expect<Equal<ResNodeLimit["status"], "node-limit">>;
// @ts-expect-error node-limit は未確定のためエラーになる
type _AssertNodeLimit = AssertBoard<ResNodeLimit>;

// skipInitialSolve: true で初期盤面と一致する場合
type ResSkipInit = CheckBoard<
  Mate3SFEN,
  Mate3InitDiagram,
  { skipInitialSolve: true }
>;
type _AssertSkipInit = AssertBoard<ResSkipInit>;
type _TestSkipInitStatus = Expect<Equal<ResSkipInit["status"], "valid">>;
type _TestSkipInitUnverified = Expect<
  IsFalse<ResSkipInit["optimalityVerified"]>
>;
type _TestSkipInitRem = Expect<
  Equal<ResSkipInit["remainingMateIn"], "unverified">
>;

// ===========================================================================
// 6. 持ち駒不一致・手番不一致・不正入力・不正オプション・内部エラー伝播
// ===========================================================================

// 持ち駒不一致（盤面は1手目に一致するが、持駒：銀 と誤記）
type ResHandMismatch = CheckBoard<
  Mate3SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 三 ・ ・ ・ ・ ・ ・ v歩 ・ v玉
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ ・ 歩 ・
 六 ・ ・ ・ ・ ・ ・ ・ 金 歩
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・

 持駒：銀
  `
>;
type _TestHandMismatchStatus = Expect<
  Equal<ResHandMismatch["status"], "invalid">
>;
type _TestHandMismatchReason = Expect<
  Equal<
    ResHandMismatch extends { status: "invalid"; reason: infer R } ? R : never,
    "hand-mismatch"
  >
>;
// @ts-expect-error 持ち駒不一致はエラー
type _AssertHandMismatch = AssertBoard<ResHandMismatch>;

// 手番不一致（盤面は1手目に一致するが、手番：先手 と誤記）
type ResTurnMismatch = CheckBoard<
  Mate3SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 三 ・ ・ ・ ・ ・ ・ v歩 ・ v玉
 四 ・ ・ ・ ・ ・ ・ v香 銀 ・
 五 ・ ・ ・ ・ ・ ・ ・ 歩 ・
 六 ・ ・ ・ ・ ・ ・ ・ 金 歩
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・

 手番：先手
  `
>;
type _TestTurnMismatchReason = Expect<
  Equal<
    ResTurnMismatch extends { status: "invalid"; reason: infer R } ? R : never,
    "turn-mismatch"
  >
>;
// @ts-expect-error 手番不一致はエラー
type _AssertTurnMismatch = AssertBoard<ResTurnMismatch>;

// 不正な盤面表記・ルール違反（二歩・玉欠如・不正オプション・初期王手）
type ResNifuBoard = CheckBoard<
  Mate3SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ v歩 v歩
 三 ・ ・ ・ ・ ・ ・ v歩 ・ v玉
 四 ・ ・ ・ ・ ・ ・ v香 歩 ・
 五 ・ ・ ・ ・ ・ ・ ・ 歩 ・
 六 ・ ・ ・ ・ ・ ・ ・ 金 歩
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _TestNifuInvalidPos = Expect<
  Equal<ResNifuBoard["status"], "invalid-position">
>;
// @ts-expect-error 不正局面はエラー
type _AssertNifuBoard = AssertBoard<ResNifuBoard>;

type ResMissingKing = CheckBoard<
  Mate3SFEN,
  `
 一 ・ ・ ・ ・ ・ ・ ・ ・ ・
 二 ・ ・ ・ ・ ・ ・ ・ ・ ・
 三 ・ ・ ・ ・ ・ ・ ・ ・ ・
 四 ・ ・ ・ ・ ・ ・ ・ ・ ・
 五 ・ ・ ・ ・ ・ ・ ・ ・ ・
 六 ・ ・ ・ ・ ・ ・ ・ ・ ・
 七 ・ ・ ・ ・ ・ ・ ・ ・ ・
 八 ・ ・ ・ ・ ・ ・ ・ ・ ・
 九 ・ ・ ・ ・ ・ ・ ・ ・ ・
  `
>;
type _TestMissingKing = Expect<
  Equal<ResMissingKing["status"], "invalid-position">
>;

type ResBadOptions = CheckBoard<
  Mate3SFEN,
  Mate3InitDiagram,
  { maxDepth: -1 }
>;
type _TestBadOptions = Expect<
  Equal<ResBadOptions["status"], "invalid-position">
>;
// @ts-expect-error 不正オプションはエラーになる
type _AssertBadOptions = AssertBoard<ResBadOptions>;

type ResInitInCheck = CheckBoard<
  "4k4/4G4/9/9/9/9/9/9/9 b G 1",
  Mate3InitDiagram
>;
type _TestInitInCheck = Expect<
  Equal<ResInitInCheck["status"], "invalid-position">
>;

// 内部エラー伝播（TreeAttackLoop / TreeDefendLoop での不正指し手適用失敗）
type Budget5 = CreateBudget<5>;
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "5c": "bG" },
  { b: { G: 1 } },
  "b"
>;
type InCheckDefPos = CreatePosition<
  { "5a": "wK"; "5b": "bG"; "5c": "bG" },
  {},
  "w"
>;
type ImpossibleDrop = { kind: "drop"; piece: "R"; to: "5b" };

type TreeAtkFail = TreeAttackLoop<
  Mate1Pos,
  1,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop],
  false
>;
type _TestTreeAtkFail = Expect<
  Equal<
    TreeAtkFail,
    {
      readonly kind: "internal-error";
      readonly reason: "move-application-failed";
      readonly remainingBudget: Budget5;
    }
  >
>;

type TreeDefFail = TreeDefendLoop<
  InCheckDefPos,
  1,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop],
  false
>;
type _TestTreeDefFail = Expect<
  Equal<
    TreeDefFail,
    {
      readonly kind: "internal-error";
      readonly reason: "move-application-failed";
      readonly remainingBudget: Budget5;
    }
  >
>;

type MatchNever = MatchTargetBoardInSolutionTree<
  never,
  {},
  { kind: "omitted" },
  { specified: false },
  "b"
>;
type _TestMatchNever = Expect<Equal<MatchNever["status"], "internal-error">>;

// @ts-expect-error internal-error でも AssertBoard はエラーになる
type _AssertInternalErr = AssertBoard<MatchNever>;

// BoardAssertionOf の never / any / Union / 広すぎる boolean ガード
// @ts-expect-error never はエラーになる
type _AssertNeverAssertion = ExpectBoard<BoardAssertionOf<never>>;
// @ts-expect-error any はエラーになる
type _AssertAnyAssertion = ExpectBoard<BoardAssertionOf<any>>;
// @ts-expect-error Union はエラーになる
type _AssertUnionAssertion = ExpectBoard<BoardAssertionOf<{ valid: true } | { valid: false; message: "x" }>>;
// @ts-expect-error 広い boolean はエラーになる
type _AssertWideBoolAssertion = ExpectBoard<BoardAssertionOf<{ valid: boolean; status: "valid" }>>;

// ===========================================================================
// 7. P2-3: 厳密検証 ExpectBoard<BoardAssertionOf<Result>> の全ステータス回帰テスト
// ===========================================================================
type _ExpectStrictValidInProgress = ExpectBoard<BoardAssertionOf<ResUselessAllDef>>;
type _ExpectStrictCheckmate = ExpectBoard<BoardAssertionOf<ResDualKing>>;

// @ts-expect-error invalid (not-on-solution-path) はエラーになる
type _ExpectStrictInvalid = ExpectBoard<BoardAssertionOf<ResInterposeTsume>>;
// @ts-expect-error invalid (hand-mismatch) はエラーになる
type _ExpectStrictHandMismatch = ExpectBoard<BoardAssertionOf<ResHandMismatch>>;
// @ts-expect-error invalid (turn-mismatch) はエラーになる
type _ExpectStrictTurnMismatch = ExpectBoard<BoardAssertionOf<ResTurnMismatch>>;
// @ts-expect-error invalid-position はエラーになる
type _ExpectStrictInvalidPos = ExpectBoard<BoardAssertionOf<ResNifuBoard>>;
// @ts-expect-error invalid-options はエラーになる
type _ExpectStrictBadOpt = ExpectBoard<BoardAssertionOf<ResBadOptions>>;
// @ts-expect-error no-mate はエラーになる
type _ExpectStrictNoMate = ExpectBoard<BoardAssertionOf<ResUchifuzumeNoMate>>;
// @ts-expect-error depth-limit はエラーになる
type _ExpectStrictDepthLimit = ExpectBoard<BoardAssertionOf<ResDepthLimit>>;
// @ts-expect-error node-limit はエラーになる
type _ExpectStrictNodeLimit = ExpectBoard<BoardAssertionOf<ResNodeLimit>>;
// @ts-expect-error internal-error はエラーになる
type _ExpectStrictInternalErr = ExpectBoard<BoardAssertionOf<MatchNever>>;

// ===========================================================================
// 8. P2-2: GetField 補助型による不正解時・探索上限時の安全なプロパティ参照
// ===========================================================================
type GetField<R, K extends PropertyKey> = [R] extends [never]
  ? "未確定"
  : K extends keyof R
    ? R[K]
    : "未確定";

type _TestGetFieldValidPly = Expect<Equal<GetField<ResDualKing, "ply">, 1>>;
type _TestGetFieldValidRem = Expect<Equal<GetField<ResDualKing, "remainingMateIn">, 0>>;
type _TestGetFieldValidTurn = Expect<Equal<GetField<ResDualKing, "turn">, "w">>;
type _TestGetFieldValidLine = Expect<Equal<GetField<ResDualKing, "line">, ["G*5b"]>>;

type _TestGetFieldInvalidPly = Expect<Equal<GetField<ResHandMismatch, "ply">, "未確定">>;
type _TestGetFieldInvalidRem = Expect<Equal<GetField<ResHandMismatch, "remainingMateIn">, "未確定">>;
type _TestGetFieldInvalidTurn = Expect<Equal<GetField<ResHandMismatch, "turn">, "未確定">>;
type _TestGetFieldInvalidLine = Expect<Equal<GetField<ResHandMismatch, "line">, "未確定">>;
type _TestGetFieldInvalidStatus = Expect<Equal<GetField<ResHandMismatch, "status">, "invalid">>;

type _TestGetFieldDepthLimitPly = Expect<Equal<GetField<ResDepthLimit, "ply">, "未確定">>;
type _TestGetFieldNodeLimitPly = Expect<Equal<GetField<ResNodeLimit, "ply">, "未確定">>;
type _TestGetFieldNoMatePly = Expect<Equal<GetField<ResUchifuzumeNoMate, "ply">, "未確定">>;
type _TestGetFieldInvalidPosPly = Expect<Equal<GetField<ResNifuBoard, "ply">, "未確定">>;
type _TestGetFieldInternalErrPly = Expect<Equal<GetField<MatchNever, "ply">, "未確定">>;
type _TestGetFieldNeverPly = Expect<Equal<GetField<never, "ply">, "未確定">>;
