import type { Equal, Expect, IsTrue } from "../helpers";
import type { ParseSFEN } from "../../src/notation/sfen";
import type { CreatePosition, Move } from "../../src/position/position";
import type { Solve, SolvePosition } from "../../src";
import type { CreateBudget } from "../../src/search/budget";
import type {
  BoundedAttackLoop,
  BoundedDefendLoop,
  BoundedRootAttackLoop,
  BoundedRootDefendLoop,
  DispatchBoundedAttackMoves,
  DispatchBoundedDefenseMoves,
  HandleBoundedRootOutcome,
  NormalizeBoundedMaxDepth,
} from "../../src/search/algorithms/bounded-dfs";

// 集合一致（順序非依存・要素一致）ヘルパー
type TupleSetEqual<
  A extends readonly unknown[],
  B extends readonly unknown[],
> = [A["length"]] extends [B["length"]]
  ? [A[number]] extends [B[number]]
    ? [B[number]] extends [A[number]]
      ? true
      : false
    : false
  : false;

// ===========================================================================
// 0. 偶数 maxDepth の正規化（強制詰みは常に奇数手数）
// ===========================================================================
type _Norm0 = Expect<Equal<NormalizeBoundedMaxDepth<0>, 0>>;
type _Norm1 = Expect<Equal<NormalizeBoundedMaxDepth<1>, 1>>;
type _Norm2 = Expect<Equal<NormalizeBoundedMaxDepth<2>, 1>>;
type _Norm4 = Expect<Equal<NormalizeBoundedMaxDepth<4>, 3>>;
type _Norm7 = Expect<Equal<NormalizeBoundedMaxDepth<7>, 7>>;
type _Norm10 = Expect<Equal<NormalizeBoundedMaxDepth<10>, 9>>;

// ===========================================================================
// 1. 基本的な求解（1手・3手・5手・不詰）と IDDFS との一致確認
// ===========================================================================

// 1-a. 1手詰（頭金）
type HeadGoldSFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
type B1 = Solve<HeadGoldSFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I1 = Solve<HeadGoldSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestB1Solved = Expect<
  Equal<
    B1 extends { status: "solved"; mateIn: infer M; solution: infer S; firstMoves: infer F }
      ? [M, S, F]
      : never,
    [1, ["G*5b"], ["G*5b"]]
  >
>;
type _TestB1MatchesIDDFS = Expect<Equal<B1, I1>>;

// 1-b. 3手詰（煙/銀打ち基本問題）
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type B3 = Solve<Mate3SFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I3 = Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestB3MateIn = Expect<Equal<B3 extends { status: "solved"; mateIn: infer M } ? M : never, 3>>;
type _TestB3FirstMovesMatch = Expect<
  IsTrue<
    B3 extends { status: "solved"; firstMoves: infer BF extends readonly string[] }
      ? I3 extends { status: "solved"; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<BF, IF>
        : false
      : false
  >
>;

// 1-c. 5手詰（smoke-m5-example）
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";
type B5 = Solve<Mate5SFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I5 = Solve<Mate5SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestB5MateIn = Expect<Equal<B5 extends { status: "solved"; mateIn: infer M } ? M : never, 5>>;
type _TestB5FirstMovesMatch = Expect<
  IsTrue<
    B5 extends { status: "solved"; firstMoves: infer BF extends readonly string[] }
      ? I5 extends { status: "solved"; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<BF, IF>
        : false
      : false
  >
>;

// 1-d. 不詰（逃れあり・王手なし・打ち歩詰め）
type EscapeNoMateSFEN = "4k4/9/9/9/9/9/9/9/9 b G 1";
type NoCheckNoMateSFEN = "4k4/9/9/9/9/9/9/9/4P4 b - 1";
type UchifuzumeNoMateSFEN = "3lkl3/9/4G4/9/9/9/9/9/9 b P 1";
type _TestNoMateEscape = Expect<
  Equal<Solve<EscapeNoMateSFEN, { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 100 }>, { status: "no-mate" }>
>;
type _TestNoMateNoCheck = Expect<
  Equal<Solve<NoCheckNoMateSFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 100 }>, { status: "no-mate" }>
>;
type _TestNoMateUchifuzume = Expect<
  Equal<Solve<UchifuzumeNoMateSFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 200 }>, { status: "no-mate" }>
>;

// ===========================================================================
// 2. 複数最短初手・より短い詰みの後発見・玉方の複数応手抵抗・一部逃れ
// ===========================================================================

// 2-a. 複数の最短初手（全最短初手が IDDFS と一致すること）
type MultiFirstSFEN = "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1";
type BMulti = Solve<MultiFirstSFEN, { algorithm: "bounded-dfs"; maxDepth: 5; maxNodes: 200; rules: "all-defenses" }>;
type IMulti = Solve<MultiFirstSFEN, { algorithm: "iddfs"; maxDepth: 5; maxNodes: 200; rules: "all-defenses" }>;
type _TestBMultiSolved = Expect<
  Equal<
    BMulti extends { status: "solved"; mateIn: infer M; hasMultipleShortestFirstMoves: infer Multi }
      ? [M, Multi]
      : never,
    [1, true]
  >
>;
type _TestBMultiFirstMovesMatch = Expect<
  IsTrue<
    BMulti extends { status: "solved"; firstMoves: infer BF extends readonly string[] }
      ? IMulti extends { status: "solved"; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<BF, IF>
        : false
      : false
  >
>;

// 2-b. 最初に探索する詰み筋（3手詰）より短い詰み筋（1手詰）が後続に存在する局面
// 5a玉・4a香・6a香・4b歩・6b歩・4c角・持駒 金1・飛1・玉方持駒 歩1。
// 飛車遠王手（5c飛打ち）は 5b歩合→同飛成 で3手詰（all-defenses）、5b金打ち／5b飛打ちは1手詰。
// BoundedRootAttackLoop に [3手詰手, 1手詰手A, 1手詰手B] の順で明示的に渡し、
// 最初の3手詰で止まらず、より短い1手詰へ更新しかつ同手数1手詰の両方を firstMoves に収集することを検証する。
type ShorterAfterLongerPos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4b": "wP"; "6b": "wP"; "4c": "bB" },
  { b: { G: 1; R: 1 }; w: { P: 1 } },
  "b"
>;
type LongerMate3Move = { kind: "drop"; piece: "R"; to: "5c" };
type ShorterMate1MoveA = { kind: "drop"; piece: "G"; to: "5b" };
type ShorterMate1MoveB = { kind: "drop"; piece: "R"; to: "5b" };
type ShorterAfterLongerRoot = BoundedRootAttackLoop<
  ShorterAfterLongerPos,
  5,
  CreateBudget<200>,
  "all-defenses",
  false,
  readonly [ShorterAfterLongerPos],
  readonly [LongerMate3Move, ShorterMate1MoveA, ShorterMate1MoveB]
>;
type _TestShorterOverridesLonger = Expect<
  Equal<
    ShorterAfterLongerRoot extends { kind: "mate"; length: infer L; firstMoves: infer F }
      ? [L, F]
      : never,
    [1, readonly [ShorterMate1MoveA, ShorterMate1MoveB]]
  >
>;

// 非ルート BoundedAttackLoop でも3手詰の後に1手詰があれば1手詰を返す
type ShorterAfterLongerInner = BoundedAttackLoop<
  ShorterAfterLongerPos,
  5,
  CreateBudget<200>,
  "all-defenses",
  readonly [ShorterAfterLongerPos],
  readonly [LongerMate3Move, ShorterMate1MoveA]
>;
type _TestInnerShorterOverrides = Expect<
  Equal<
    ShorterAfterLongerInner extends { kind: "mate"; length: infer L; line: infer Line }
      ? [L, Line]
      : never,
    [1, readonly [ShorterMate1MoveA]]
  >
>;

// 2-c. 玉方に複数の応手があり抵抗手数が異なる局面（最長抵抗を選択すること）
// 3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1 (fill=false, all-defenses):
// 4e5e に対し玉方は 5b歩合（3手詰）を選択。さらに 5a玉・6c銀・4a金等で逃れと即詰みが混在する 3手詰局面も検証。
type MixedDefensePos = CreatePosition<
  { "5a": "wK"; "3a": "wL"; "6a": "wL"; "5c": "bG" },
  { b: { G: 1; S: 1 } },
  "b"
>;
// 4b銀打ち に対し 4a玉なら2手後(3手詰)だが 5b玉なら別抵抗、一方 5b金打ちは即1手詰ではなく 4a玉 逃れ？
// 実際の既知3手詰（複数応手あり: smoke-m3-example, variations: true）で全応手中の最長抵抗が選ばれていることを検証。
type B3Vars = Solve<
  Mate3SFEN,
  { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type I3Vars = Solve<
  Mate3SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestB3VarsMatchIDDFS = Expect<Equal<B3Vars, I3Vars>>;
type _TestB3HasVariations = Expect<
  IsTrue<
    B3Vars extends {
      status: "solved";
      mateIn: 3;
      variations: readonly [unknown, ...unknown[]];
      solutions: readonly [unknown, ...unknown[]];
    }
      ? true
      : false
  >
>;

// 2-d. 一部の応手に逃れが存在する局面（逃れがある王手筋は強制詰みにならない）
// 5d玉（敵陣外なので香の成り返し王手なし）。唯一の王手 L*5e（4g桂が紐付け）に対し、
// 5d4e なら 3g4f で即詰みだが、5d6e には後続王手が一切存在せず逃れ確定 → 不詰（no-mate）。
type PartialEscapePos = CreatePosition<
  {
    "5d": "wK";
    "4c": "wP";
    "5c": "wP";
    "6c": "wP";
    "4d": "wL";
    "6d": "wL";
    "3d": "wS";
    "3e": "wG";
    "3f": "wP";
    "5f": "wS";
    "4g": "bN";
    "3g": "bG";
    "4h": "bL";
  },
  { b: { L: 1 } },
  "b"
>;
type _TestPartialEscapeNoMate = Expect<
  Equal<
    SolvePosition<PartialEscapePos, { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 100 }>,
    { status: "no-mate" }
  >
>;

// ===========================================================================
// 3. 探索制限（maxDepth不足・偶数maxDepth・maxNodes不足・0上限・最短性未確定・全初手未確定）
// ===========================================================================

// 3-a. maxDepth 不足（奇数1・偶数2はいずれも3手詰に届かず depth-limit）
type _TestDepthLimit1 = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "bounded-dfs"; maxDepth: 1; maxNodes: 500 }>,
    { status: "depth-limit" }
  >
>;
type _TestDepthLimitEven2 = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "bounded-dfs"; maxDepth: 2; maxNodes: 500 }>,
    { status: "depth-limit" }
  >
>;
// 偶数 maxDepth: 4 は実効奇数深さ 3 として 3手詰を正しく解決できる
type _TestEvenMaxDepth4Solves3 = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "bounded-dfs"; maxDepth: 4; maxNodes: 500 }> extends {
      status: "solved";
      mateIn: infer M;
    }
      ? M
      : never,
    3
  >
>;

// 3-b. maxDepth: 0 / maxNodes: 0
type _TestMaxDepth0 = Expect<
  Equal<
    Solve<HeadGoldSFEN, { algorithm: "bounded-dfs"; maxDepth: 0; maxNodes: 500 }>,
    { status: "depth-limit" }
  >
>;
type _TestMaxNodes0 = Expect<
  Equal<
    Solve<HeadGoldSFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 0 }>,
    { status: "node-limit" }
  >
>;

// 3-c. maxNodes 不足（通常）
type _TestNodeLimitTight = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "bounded-dfs"; maxDepth: 7; maxNodes: 1 }>,
    { status: "node-limit" }
  >
>;

// 3-d. 詰み筋は発見したが、残りの候補手を予算不足で検証できず最短性が確定していない場合 → node-limit
// ShorterAfterLongerPos に対し [LongerMate3Move, ShorterMate1MoveA] を順に探索するが、
// LongerMate3Move の3手詰探索完了直後に予算が 0 になるよう調整せず、BoundedAttackLoop へ
// 既に BestMate(3手詰) がある状態で Budget = 0（ZeroBudget）と残り手 [ShorterMate1MoveA] を渡す。
// BestMate を返さず node-limit を返さなければならない。
type UnprovenShortestInner = BoundedAttackLoop<
  ShorterAfterLongerPos,
  1,
  CreateBudget<0>,
  "all-defenses",
  readonly [ShorterAfterLongerPos],
  readonly [ShorterMate1MoveA],
  true,
  {
    kind: "mate";
    length: 3;
    line: readonly [LongerMate3Move];
    remainingBudget: CreateBudget<0>;
    remainingAttackerHand: ShorterAfterLongerPos["hands"]["b"];
  }
>;
type _TestUnprovenShortestReturnsNodeLimit = Expect<
  Equal<UnprovenShortestInner["kind"], "unknown">
>;
type _TestUnprovenShortestReason = Expect<
  Equal<
    UnprovenShortestInner extends { kind: "unknown"; reason: infer R } ? R : never,
    "node-limit"
  >
>;

// 3-e. 一部の最短初手（1手詰）を発見したが、2つ目の最短初手検証で予算枯渇 → solved にせず node-limit
// MultiFirstPos は 5b金打ち・5b飛打ちの両方が1手詰。
// Root 展開で 1 ノード、1手目の DefendNode で 1 ノード消費するため、maxNodes: 2 では
// 1手目で 1手詰を発見した直後に2手目で予算枯渇する → 全最短初手未確定のため node-limit 必須！
type MultiFirstPos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4c": "bB" },
  { b: { G: 1; R: 1 } },
  "b"
>;
type _TestIncompleteFirstMovesReturnsNodeLimit = Expect<
  Equal<
    SolvePosition<
      MultiFirstPos,
      { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 2; rules: "all-defenses" }
    >,
    { status: "node-limit" }
  >
>;
// 一方、十分な予算があれば両方の最短初手（2手）を揃えて solved を返す
type _TestCompleteFirstMovesSolved = Expect<
  Equal<
    SolvePosition<
      MultiFirstPos,
      { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 20; rules: "all-defenses" }
    > extends { status: "solved"; mateIn: infer M; hasMultipleShortestFirstMoves: infer Multi }
      ? [M, Multi]
      : never,
    [1, true]
  >
>;

// ===========================================================================
// 4. 内部エラーの伝播（never / 適用失敗を mate / no-mate / node-limit と混同しない）
// ===========================================================================
type Budget5 = CreateBudget<5>;
type Mate1Pos = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "b">;
type InCheckDefPos = CreatePosition<{ "5a": "wK"; "5b": "bG"; "4c": "bB" }, {}, "w">;
type ImpossibleDrop = { kind: "drop"; piece: "R"; to: "5b" };
type WinningDrop = { kind: "drop"; piece: "G"; to: "5b" };

type _IE_BoundedAtkFail = Expect<
  Equal<
    BoundedAttackLoop<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      readonly [ImpossibleDrop]
    >,
    { kind: "internal-error"; reason: "move-application-failed"; remainingBudget: Budget5 }
  >
>;
type _IE_BoundedDefFail = Expect<
  Equal<
    BoundedDefendLoop<
      InCheckDefPos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      readonly [ImpossibleDrop]
    >,
    { kind: "internal-error"; reason: "move-application-failed"; remainingBudget: Budget5 }
  >
>;
type _IE_BoundedRootDefFail = Expect<
  Equal<
    BoundedRootDefendLoop<
      InCheckDefPos,
      WinningDrop,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      readonly [ImpossibleDrop]
    >,
    { kind: "internal-error"; reason: "move-application-failed"; remainingBudget: Budget5 }
  >
>;
type _IE_BoundedRootAtkAfterMate = Expect<
  Equal<
    BoundedRootAttackLoop<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      false,
      readonly [Mate1Pos],
      readonly [WinningDrop, ImpossibleDrop]
    >,
    { kind: "internal-error"; reason: "move-application-failed"; remainingBudget: CreateBudget<4> }
  >
>;
type _IE_BoundedAtkNeverMoves = Expect<
  Equal<
    DispatchBoundedAttackMoves<Mate1Pos, 1, Budget5, "tsume", readonly [], never, false>,
    { kind: "internal-error"; reason: "move-generation-failed"; remainingBudget: Budget5 }
  >
>;
type _IE_BoundedDefNeverReplies = Expect<
  Equal<
    DispatchBoundedDefenseMoves<InCheckDefPos, 1, Budget5, "tsume", readonly [], never, false>,
    { kind: "internal-error"; reason: "move-generation-failed"; remainingBudget: Budget5 }
  >
>;
type _IE_HandleNeverOutcome = Expect<
  Equal<
    HandleBoundedRootOutcome<false, never>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// ===========================================================================
// 5. ルールモード・無駄合・双玉・後手攻め・残り駒補完・千日手・Solve / SolvePosition
// ===========================================================================

// 5-a. 無駄合（tsume=1手詰 vs all-defenses=3手詰）
type UselessInterposeSFEN = "3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1";
type _TestUselessTsume = Expect<
  Equal<
    Solve<
      UselessInterposeSFEN,
      { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 500; rules: "tsume"; fillDefenderHand: false }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    1
  >
>;
type _TestUselessAllDef = Expect<
  Equal<
    Solve<
      UselessInterposeSFEN,
      { algorithm: "bounded-dfs"; maxDepth: 3; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 5-b. 双玉詰将棋
type DualKingSFEN = "7kl/6p2/6G2/9/8R/9/9/9/7K1 b G 1";
type _TestDualKingMatch = Expect<
  Equal<
    Solve<DualKingSFEN, { algorithm: "bounded-dfs"; fillDefenderHand: false }>,
    Solve<DualKingSFEN, { algorithm: "iddfs"; fillDefenderHand: false }>
  >
>;

// 5-c. 後手攻め（1手詰・3手詰）
type WhiteMate1SFEN = "9/9/9/9/9/9/4g4/9/4K4 w g 1";
type WhiteMate3SFEN = "9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w s 1";
type _TestWhiteMate1 = Expect<
  Equal<
    Solve<WhiteMate1SFEN, { algorithm: "bounded-dfs"; rules: "tsume" }>,
    Solve<WhiteMate1SFEN, { algorithm: "iddfs"; rules: "tsume" }>
  >
>;
type _TestWhiteMate3 = Expect<
  Equal<
    Solve<WhiteMate3SFEN, { algorithm: "bounded-dfs"; rules: "tsume"; maxDepth: 7; maxNodes: 500 }> extends {
      status: "solved";
      mateIn: infer M;
    }
      ? M
      : never,
    3
  >
>;

// 5-d. 玉方残り駒補完（fillDefenderHand: true vs false の差異を SolvePosition で確認）
// 5a玉・4a/6a香・4b/6b歩・6c金・4c飛。4c5c の王手に対し合駒マスは 5b の 1 マスのみ。
// fillDefenderHand: false なら玉方持駒なしで1手詰、true なら残り駒補完で5b合駒が生じ3手詰（all-defenses）。
type InterposeRawPos = ParseSFEN<"3lkl3/3p1p3/3G1R3/9/9/9/9/9/9 b - 1">;
type _TestFillFalseMate1 = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "bounded-dfs"; fillDefenderHand: false; rules: "all-defenses"; maxDepth: 3 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    1
  >
>;
type _TestFillTrueMate3 = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "bounded-dfs"; fillDefenderHand: true; rules: "all-defenses"; maxDepth: 3; maxNodes: 200 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 5-e. 連続王手の千日手（no-mate）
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
type _TestPerpetualCheckNoMate = Expect<
  Equal<
    SolvePosition<PerpetualLoopPos, { algorithm: "bounded-dfs"; maxDepth: 5; maxNodes: 200 }>,
    { status: "no-mate" }
  >
>;
