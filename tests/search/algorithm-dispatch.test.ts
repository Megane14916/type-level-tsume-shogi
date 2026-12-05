import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { ParseSFEN } from "../../src/notation/sfen";
import type {
  DefaultSearchAlgorithm,
  IsValidSearchOptions,
  SearchAlgorithm,
  Solve,
  SolvePosition,
} from "../../src";
import type { DispatchSearchAlgorithm } from "../../src/search/dispatcher";
import type { CreateBudget } from "../../src/search/budget";
import type { CheckPuzzle } from "../../src/puzzle";
import type {
  Answer as Mate3Ans,
  Problem as Mate3Prob,
} from "../../examples/interactive/mate-in-3";

// ===========================================================================
// 1. SearchAlgorithm / DefaultSearchAlgorithm の定義確認
// ===========================================================================
type _TestSupportedAlgorithms = Expect<
  Equal<
    SearchAlgorithm,
    "iddfs" | "bounded-dfs" | "memoized-iddfs" | "pn" | "df-pn"
  >
>;
type _TestDefaultAlgorithm = Expect<Equal<DefaultSearchAlgorithm, "iddfs">>;

// ===========================================================================
// 2. algorithm 省略時・undefined・"iddfs" 明示時の一致（Solve & SolvePosition）
// ===========================================================================

// 2-a. 1手詰（SFEN / Solve）
type HeadGoldSFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
type Solve1Default = Solve<HeadGoldSFEN>;
type Solve1IDDFS = Solve<HeadGoldSFEN, { algorithm: "iddfs" }>;
type Solve1Undefined = Solve<HeadGoldSFEN, { algorithm: undefined }>;
type _TestSolve1Match = Expect<Equal<Solve1Default, Solve1IDDFS>>;
type _TestSolve1UndefinedMatch = Expect<Equal<Solve1Default, Solve1Undefined>>;
type _TestSolve1Solved = Expect<
  Equal<
    Solve1IDDFS extends { status: "solved"; mateIn: infer M; solution: infer S }
      ? [M, S]
      : never,
    [1, ["G*5b"]]
  >
>;

// 2-b. 3手詰・複数初手・変化手順（Solve）
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type Solve3Default = Solve<Mate3SFEN, { maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }>;
type Solve3IDDFS = Solve<
  Mate3SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestSolve3MatchWithVars = Expect<Equal<Solve3Default, Solve3IDDFS>>;

type MultiFirstSFEN = "3lkl3/9/4G4/9/9/9/9/9/9 b GR 1";
type SolveMultiDefault = Solve<MultiFirstSFEN, { rules: "all-defenses" }>;
type SolveMultiIDDFS = Solve<MultiFirstSFEN, { algorithm: "iddfs"; rules: "all-defenses" }>;
type _TestSolveMultiFirstMatch = Expect<Equal<SolveMultiDefault, SolveMultiIDDFS>>;
type _TestSolveMultiFirstCount = Expect<
  Equal<
    SolveMultiIDDFS extends {
      status: "solved";
      hasMultipleShortestFirstMoves: infer Multi;
    }
      ? Multi
      : never,
    true
  >
>;

// 2-c. SolvePosition での省略時 / "iddfs" 一致
type HeadGoldPos = ParseSFEN<HeadGoldSFEN>;
type SolvePosDefault = SolvePosition<HeadGoldPos, { fillDefenderHand: true }>;
type SolvePosIDDFS = SolvePosition<HeadGoldPos, { algorithm: "iddfs"; fillDefenderHand: true }>;
type _TestSolvePosMatch = Expect<Equal<SolvePosDefault, SolvePosIDDFS>>;

// 2-d. 不詰・探索予算（node-limit / depth-limit）の維持
type NoMateSFEN = "4k4/9/9/9/9/9/9/9/9 b G 1";
type _TestNoMateMatch = Expect<
  Equal<
    Solve<NoMateSFEN, { maxDepth: 3; maxNodes: 50 }>,
    Solve<NoMateSFEN, { algorithm: "iddfs"; maxDepth: 3; maxNodes: 50 }>
  >
>;
type _TestNodeLimitMatch = Expect<
  Equal<
    Solve<Mate3SFEN, { maxDepth: 3; maxNodes: 1 }>,
    Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 3; maxNodes: 1 }>
  >
>;
type _TestNodeLimitStatus = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 3; maxNodes: 1 }>["status"], "node-limit">
>;
type _TestDepthLimitMatch = Expect<
  Equal<
    Solve<Mate3SFEN, { maxDepth: 1; maxNodes: 500 }>,
    Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 1; maxNodes: 500 }>
  >
>;
type _TestDepthLimitStatus = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 1; maxNodes: 500 }>["status"], "depth-limit">
>;

// ===========================================================================
// 3. 不正・未実装アルゴリズム・any・never・Union の厳格拒否（暗黙 IDDFS フォールバック禁止）
// ===========================================================================

type _TestValidOptsIDDFS = Expect<IsTrue<IsValidSearchOptions<{ algorithm: "iddfs" }>>>;
type _TestValidOptsBoundedDFS = Expect<IsTrue<IsValidSearchOptions<{ algorithm: "bounded-dfs" }>>>;
type _TestValidOptsMemoizedIDDFS = Expect<
  IsTrue<IsValidSearchOptions<{ algorithm: "memoized-iddfs" }>>
>;
type _TestValidOptsPN = Expect<IsTrue<IsValidSearchOptions<{ algorithm: "pn" }>>>;
type _TestValidOptsDfPn = Expect<
  IsTrue<IsValidSearchOptions<{ algorithm: "df-pn" }>>
>;
type _TestValidOptsOmitted = Expect<IsTrue<IsValidSearchOptions<{}>>>;
type _TestValidOptsUndefined = Expect<IsTrue<IsValidSearchOptions<{ algorithm: undefined }>>>;
type _TestInvalidOptsUnionAlg = Expect<
  IsFalse<IsValidSearchOptions<{ algorithm: "iddfs" | "bounded-dfs" }>>
>;
type _TestInvalidOptsUnionAlg3 = Expect<
  IsFalse<IsValidSearchOptions<{ algorithm: "iddfs" | "memoized-iddfs" }>>
>;
type _TestInvalidOptsUnionAlg4 = Expect<
  IsFalse<IsValidSearchOptions<{ algorithm: "iddfs" | "pn" }>>
>;
type _TestInvalidOptsUnionAlg5 = Expect<
  IsFalse<IsValidSearchOptions<{ algorithm: "iddfs" | "df-pn" }>>
>;
type _TestInvalidOptsNeverAlg = Expect<IsFalse<IsValidSearchOptions<{ algorithm: never }>>>;
type _TestInvalidOptsAnyAlg = Expect<IsFalse<IsValidSearchOptions<{ algorithm: any }>>>;
type _TestInvalidOptsAnyObj = Expect<IsFalse<IsValidSearchOptions<any>>>;
type _TestInvalidOptsNeverObj = Expect<IsFalse<IsValidSearchOptions<never>>>;

// 未実装・未知アルゴリズムは型制約で即座にコンパイルエラーになる
// @ts-expect-error 未実装の "alpha-beta" は SearchAlgorithm に含まれないため拒否される
type _ErrUnimplAlphaBeta = Solve<HeadGoldSFEN, { algorithm: "alpha-beta" }>;

// @ts-expect-error 未知の "unknown-algo" は SearchAlgorithm に含まれないため拒否される
type _ErrUnknownAlgo = SolvePosition<HeadGoldPos, { algorithm: "unknown-algo" }>;

// @ts-expect-error 広い string は SearchAlgorithm として拒否される
type _ErrWideStringAlg = Solve<HeadGoldSFEN, { algorithm: string }>;

// Union アルゴリズム指定も曖昧なため invalid-position / internal-error として拒否される
type _TestSolveUnionAlgRejected = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: "iddfs" | "bounded-dfs" }>["status"], "invalid-position">
>;
type _TestDispatchUnionAlgRejected = Expect<
  Equal<
    DispatchSearchAlgorithm<"iddfs" | "bounded-dfs", HeadGoldPos, 1, CreateBudget<10>, "tsume", false>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// 制約をすり抜ける never / any でも暗黙的に IDDFS へフォールバックせず invalid-position で拒否
type _TestSolveNeverAlgRejected = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: never }>["status"], "invalid-position">
>;
type _TestSolveAnyAlgRejected = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: any }>["status"], "invalid-position">
>;
type _TestSolvePosNeverAlgRejected = Expect<
  Equal<SolvePosition<HeadGoldPos, { algorithm: never }>["status"], "invalid-position">
>;
type _TestSolvePosAnyAlgRejected = Expect<
  Equal<SolvePosition<HeadGoldPos, { algorithm: any }>["status"], "invalid-position">
>;
type _TestSolveAnyInputRejected = Expect<
  Equal<Solve<any, { algorithm: "iddfs" }>["status"], "invalid-position">
>;

// DispatchSearchAlgorithm 直接呼び出しでも never / any で暗黙フォールバックしない
type _TestDispatchNever = Expect<
  Equal<
    DispatchSearchAlgorithm<never, HeadGoldPos, 1, CreateBudget<10>, "tsume", false>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;
type _TestDispatchAny = Expect<
  Equal<
    DispatchSearchAlgorithm<any, HeadGoldPos, 1, CreateBudget<10>, "tsume", false>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// ===========================================================================
// 4. 日本語テキスト盤面機能（Solve 連携含む）との互換性維持
// ===========================================================================
type _TestPuzzleWithOptimality = Expect<
  Equal<
    CheckPuzzle<Mate3Prob, Mate3Ans, { verifyOptimality: true }>["status"],
    "checkmate"
  >
>;
