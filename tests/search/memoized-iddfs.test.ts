import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { Gt } from "../../src/core/arithmetic";
import type { ParseSFEN } from "../../src/notation/sfen";
import type { CreatePosition } from "../../src/position/position";
import type { Solve, SolvePosition } from "../../src";
import type { CreateBudget } from "../../src/search/budget";
import type {
  BoardKey,
  DispatchMemoAttackMoves,
  DispatchMemoDefenseMoves,
  EmptyCache,
  ExtendHistoryKey,
  GlobalCacheKey,
  HandleMemoDepthResult,
  LookupCache,
  MemoAttackLoop,
  MemoAttackNode,
  MemoDefendLoop,
  MemoRootAttackLoop,
  MemoRootDefendLoop,
  OverwriteCacheEntry,
  PositionKey,
  PutCacheEntry,
  RunMemoizedIDDFSWithStats,
  ScopedCacheKey,
  StoreCache,
} from "../../src/search/algorithms/memoized-iddfs";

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
// 1. キャッシュキーの一意性・正規化・識別性テスト
// ===========================================================================

// 1-a. 同一局面（プロパティ定義順が異なっても同一キー）
type PosOrderA = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "b">;
type PosOrderB = CreatePosition<{ "4c": "bB"; "5a": "wK" }, { b: { G: 1 } }, "b">;
type _KeySamePos = Expect<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosOrderB, "tsume">>>;
type _BoardKeySame = Expect<Equal<BoardKey<PosOrderA["board"]>, BoardKey<PosOrderB["board"]>>>;

// 1-b. 盤面が異なる（駒種・先後・成生・位置）場合に同一視されない
type PosDiffPiece = CreatePosition<{ "5a": "wK"; "4c": "bG" }, { b: { G: 1 } }, "b">;
type PosDiffPromo = CreatePosition<{ "5a": "wK"; "4c": "b+B" }, { b: { G: 1 } }, "b">;
type PosDiffSquare = CreatePosition<{ "5a": "wK"; "3c": "bB" }, { b: { G: 1 } }, "b">;
type _KeyDiffPiece = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosDiffPiece, "tsume">>>>;
type _KeyDiffPromo = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosDiffPromo, "tsume">>>>;
type _KeyDiffSquare = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosDiffSquare, "tsume">>>>;

// 1-c. 持ち駒（先手・後手）が異なる場合に区別される
type PosDiffAttHand = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 2 } }, "b">;
type PosDiffDefHand = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 }; w: { P: 1 } }, "b">;
type _KeyDiffAttHand = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosDiffAttHand, "tsume">>>>;
type _KeyDiffDefHand = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosDiffDefHand, "tsume">>>>;

// 1-d. 手番が異なる場合に区別される
type PosWhiteTurn = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "w">;
type _KeyDiffTurn = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosWhiteTurn, "tsume">>>>;

// 1-e. ルールモードが異なる場合に区別される
type _KeyDiffRules = Expect<IsFalse<Equal<PositionKey<PosOrderA, "tsume">, PositionKey<PosOrderA, "all-defenses">>>>;

// 1-f. 探索履歴が異なる場合に ScopedCacheKey が区別される
type KeyA = PositionKey<PosOrderA, "tsume">;
type Hist1 = ExtendHistoryKey<"", "root1">;
type Hist2 = ExtendHistoryKey<"", "root2">;
type _KeyDiffHistory = Expect<IsFalse<Equal<ScopedCacheKey<Hist1, KeyA>, ScopedCacheKey<Hist2, KeyA>>>>;

// ===========================================================================
// 2. キャッシュの再利用条件・予算保全・履歴依存性テスト
// ===========================================================================

type GKeyA = GlobalCacheKey<KeyA>;
type HKey1 = ScopedCacheKey<Hist1, KeyA>;
type HKey2 = ScopedCacheKey<Hist2, KeyA>;
type SampleDropG = { kind: "drop"; piece: "G"; to: "5b" };
type Budget7 = CreateBudget<7>;
type Budget3 = CreateBudget<3>;

// 2-a. キャッシュミス時は { hit: false }
type _LookupEmptyMiss = Expect<
  Equal<LookupCache<EmptyCache, GKeyA, HKey1, 3, Budget7>, { readonly hit: false }>
>;

// 2-b. 履歴非依存の no-mate (HitRep=false) は GKey へ登録され、別履歴・任意の深さでも安全再利用される
type CacheAfterGlobalNoMate = StoreCache<
  EmptyCache,
  GKeyA,
  HKey1,
  { kind: "no-mate"; remainingBudget: CreateBudget<99> },
  3,
  false
>;
type HitGlobalNoMateOtherHist = LookupCache<CacheAfterGlobalNoMate, GKeyA, HKey2, 7, Budget3>;
type _TestGlobalNoMateReuseAndBudgetPreserved = Expect<
  Equal<
    HitGlobalNoMateOtherHist,
    {
      readonly hit: true;
      readonly outcome: { readonly kind: "no-mate"; readonly remainingBudget: Budget3 };
      readonly hitRepetition: false;
      readonly crossDepth: true;
    }
  >
>;

// 2-c. 千日手依存の no-mate (HitRep=true) は HKey のみに登録され、別履歴 HKey2 では誤再利用されない
type CacheAfterScopedNoMate = StoreCache<
  EmptyCache,
  GKeyA,
  HKey1,
  { kind: "no-mate"; remainingBudget: CreateBudget<99> },
  3,
  true
>;
type _TestScopedNoMateHitsSameHist = Expect<
  Equal<
    LookupCache<CacheAfterScopedNoMate, GKeyA, HKey1, 7, Budget3> extends {
      readonly hit: true;
      readonly outcome: { readonly kind: "no-mate"; readonly remainingBudget: infer B };
    }
      ? B
      : never,
    Budget3
  >
>;
type _TestScopedNoMateMissesOtherHist = Expect<
  Equal<LookupCache<CacheAfterScopedNoMate, GKeyA, HKey2, 7, Budget3>, { readonly hit: false }>
>;

// 2-d. depth-limit エントリの再利用条件（残深さ <= D なら depth-limit、> D ならミスとして再探索、no-mate と誤認しない）
type CacheWithDepthLimit3 = OverwriteCacheEntry<
  EmptyCache,
  HKey1,
  { readonly kind: "depth-limit"; readonly depth: 3 }
>;
type _TestDLHitShallower = Expect<
  Equal<
    LookupCache<CacheWithDepthLimit3, GKeyA, HKey1, 1, Budget3>,
    {
      readonly hit: true;
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "depth-limit";
        readonly remainingBudget: Budget3;
      };
      readonly hitRepetition: true;
      readonly crossDepth: true;
    }
  >
>;
type _TestDLMissDeeper = Expect<
  Equal<LookupCache<CacheWithDepthLimit3, GKeyA, HKey1, 5, Budget3>, { readonly hit: false }>
>;

// 2-e. キャッシュ済み mate(3) は残深さ 5 では mate(3) として再利用され、残深さ 1 では depth-limit となる（最短性を誤認しない）
type CacheWithMate3 = StoreCache<
  EmptyCache,
  GKeyA,
  HKey1,
  {
    kind: "mate";
    length: 3;
    line: readonly [SampleDropG];
    remainingBudget: CreateBudget<99>;
    remainingAttackerHand: PosOrderA["hands"]["b"];
  },
  3,
  false
>;
type _TestMate3CrossDepthReuse5 = Expect<
  Equal<
    LookupCache<CacheWithMate3, GKeyA, HKey1, 5, Budget3>,
    {
      readonly hit: true;
      readonly outcome: {
        readonly kind: "mate";
        readonly length: 3;
        readonly line: readonly [SampleDropG];
        readonly remainingBudget: Budget3;
        readonly remainingAttackerHand: PosOrderA["hands"]["b"];
      };
      readonly hitRepetition: true;
      readonly crossDepth: true;
    }
  >
>;
type _TestMate3TooShallowReturnsDepthLimit = Expect<
  Equal<
    LookupCache<CacheWithMate3, GKeyA, HKey1, 1, Budget3>,
    {
      readonly hit: true;
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "depth-limit";
        readonly remainingBudget: Budget3;
      };
      readonly hitRepetition: true;
      readonly crossDepth: true;
    }
  >
>;
// 3手詰は経路履歴依存（HKey）に保存されるため、別履歴 HKey2 では誤再利用されない
type _TestMate3NotReusedAcrossDifferentHistory = Expect<
  Equal<LookupCache<CacheWithMate3, GKeyA, HKey2, 5, Budget3>, { readonly hit: false }>
>;

// 2-f. node-limit および internal-error はキャッシュへ絶対に登録されない
type _TestNodeLimitNotCached = Expect<
  Equal<
    StoreCache<
      EmptyCache,
      GKeyA,
      HKey1,
      { kind: "unknown"; reason: "node-limit"; remainingBudget: CreateBudget<0> },
      3,
      false
    >,
    EmptyCache
  >
>;
type _TestInternalErrorNotCached = Expect<
  Equal<
    StoreCache<
      EmptyCache,
      GKeyA,
      HKey1,
      { kind: "internal-error"; reason: "move-application-failed"; remainingBudget: Budget3 },
      3,
      false
    >,
    EmptyCache
  >
>;

// 2-g. 連続王手の千日手判定はキャッシュ参照より優先される（GKey に mate(1) があっても履歴重複なら no-mate）
type CacheWithGlobalMate1 = PutCacheEntry<
  EmptyCache,
  GKeyA,
  {
    readonly kind: "mate";
    readonly length: 1;
    readonly line: readonly [SampleDropG];
    readonly remainingAttackerHand: PosOrderA["hands"]["b"];
  }
>;
type RepetitionOverridesCache = MemoAttackNode<
  PosOrderA,
  3,
  Budget7,
  "tsume",
  readonly [PosOrderA],
  Hist1,
  CacheWithGlobalMate1
>;
type _TestRepetitionBeatsCache = Expect<
  Equal<
    RepetitionOverridesCache["outcome"],
    { readonly kind: "no-mate"; readonly remainingBudget: Budget7 }
  >
>;
type _TestRepetitionFlagTrue = Expect<Equal<RepetitionOverridesCache["hitRepetition"], true>>;

// 2-h. キャッシュヒット時はノード予算を消費せず・過去の予算も復元しない（Budget3 のまま維持）
type CacheHitPreservesBudget = MemoAttackNode<
  PosOrderA,
  3,
  Budget3,
  "tsume",
  readonly [],
  Hist1,
  CacheWithGlobalMate1
>;
type _TestHitPreservesCurrentBudget = Expect<
  Equal<CacheHitPreservesBudget["outcome"]["remainingBudget"], Budget3>
>;

// 2-i. 実探索におけるキャッシュヒットおよび異深さ間再利用の発生を RunMemoizedIDDFSWithStats で実測確認
type UchifuzumePos = ParseSFEN<"3lkl3/9/4G4/9/9/9/9/9/9 b P 1">;
type StatsUchifuzume = RunMemoizedIDDFSWithStats<UchifuzumePos, 7, CreateBudget<500>, "all-defenses">;
type _TestStatsUchifuzumeStatus = Expect<Equal<StatsUchifuzume["status"], "no-mate">>;
type _TestStatsUchifuzumeHasHits = Expect<IsTrue<Gt<StatsUchifuzume["stats"]["cacheHits"], 0>>>;
type _TestStatsUchifuzumeHasCrossDepth = Expect<
  IsTrue<Gt<StatsUchifuzume["stats"]["crossDepthHits"], 0>>
>;
type _TestStatsUchifuzumeHasStores = Expect<
  IsTrue<Gt<StatsUchifuzume["stats"]["cacheStores"], 0>>
>;

// ===========================================================================
// 3. 基本的な求解の正確性（IDDFS との一致確認含む）
// ===========================================================================

// 3-a. 1手詰・3手詰・5手詰
type HeadGoldSFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

type M1 = Solve<HeadGoldSFEN, { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I1 = Solve<HeadGoldSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestM1MatchesIDDFS = Expect<Equal<M1, I1>>;

type M3 = Solve<Mate3SFEN, { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I3 = Solve<Mate3SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestM3MateIn = Expect<Equal<M3 extends { status: "solved"; mateIn: infer M } ? M : never, 3>>;
type _TestM3FirstMovesMatch = Expect<
  IsTrue<
    M3 extends { status: "solved"; firstMoves: infer MF extends readonly string[] }
      ? I3 extends { status: "solved"; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<MF, IF>
        : false
      : false
  >
>;

type M5 = Solve<Mate5SFEN, { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type I5 = Solve<Mate5SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestM5MateIn = Expect<Equal<M5 extends { status: "solved"; mateIn: infer M } ? M : never, 5>>;
type _TestM5FirstMovesMatch = Expect<
  IsTrue<
    M5 extends { status: "solved"; firstMoves: infer MF extends readonly string[] }
      ? I5 extends { status: "solved"; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<MF, IF>
        : false
      : false
  >
>;

// 3-b. 不詰（逃れ・王手なし・打ち歩詰め）
type _TestNoMateEscape = Expect<
  Equal<
    Solve<"4k4/9/9/9/9/9/9/9/9 b G 1", { algorithm: "memoized-iddfs"; maxDepth: 3; maxNodes: 100 }>,
    { status: "no-mate" }
  >
>;
type _TestNoMateNoCheck = Expect<
  Equal<
    Solve<"4k4/9/9/9/9/9/9/9/4P4 b - 1", { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 100 }>,
    { status: "no-mate" }
  >
>;
type _TestNoMateUchifuzume = Expect<
  Equal<
    Solve<"3lkl3/9/4G4/9/9/9/9/9/9 b P 1", { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 200 }>,
    { status: "no-mate" }
  >
>;

// 3-c. 複数最短初手・variations: true
type MultiFirstSFEN = "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1";
type MMulti = Solve<MultiFirstSFEN, { algorithm: "memoized-iddfs"; rules: "all-defenses" }>;
type IMulti = Solve<MultiFirstSFEN, { algorithm: "iddfs"; rules: "all-defenses" }>;
type _TestMMultiMatch = Expect<
  IsTrue<
    MMulti extends { status: "solved"; mateIn: 1; firstMoves: infer MF extends readonly string[] }
      ? IMulti extends { status: "solved"; mateIn: 1; firstMoves: infer IF extends readonly string[] }
        ? TupleSetEqual<MF, IF>
        : false
      : false
  >
>;

type M3Vars = Solve<
  Mate3SFEN,
  { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type I3Vars = Solve<
  Mate3SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestM3VarsMatchIDDFS = Expect<Equal<M3Vars, I3Vars>>;

// ===========================================================================
// 4. 両ルールモード・無駄合・双玉・後手攻め・残り駒補完・連続王手の千日手・探索制限
// ===========================================================================

// 4-a. 無駄合（tsume=1手詰 vs all-defenses=3手詰）
type UselessInterposeSFEN = "3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1";
type _TestUselessTsume = Expect<
  Equal<
    Solve<
      UselessInterposeSFEN,
      { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; fillDefenderHand: false }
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
      { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 4-b. 双玉・後手攻め
type DualKingSFEN = "7kl/6p2/6G2/9/8R/9/9/9/7K1 b G 1";
type _TestDualKingMatch = Expect<
  Equal<
    Solve<DualKingSFEN, { algorithm: "memoized-iddfs"; fillDefenderHand: false }>,
    Solve<DualKingSFEN, { algorithm: "iddfs"; fillDefenderHand: false }>
  >
>;
type WhiteMate3SFEN = "9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w s 1";
type _TestWhiteMate3Match = Expect<
  Equal<
    Solve<WhiteMate3SFEN, { algorithm: "memoized-iddfs"; rules: "tsume"; maxDepth: 7; maxNodes: 500 }>,
    Solve<WhiteMate3SFEN, { algorithm: "iddfs"; rules: "tsume"; maxDepth: 7; maxNodes: 500 }>
  >
>;

// 4-c. 玉方残り駒補完（SolvePosition）
type InterposeRawPos = ParseSFEN<"3lkl3/3p1p3/3G1R3/9/9/9/9/9/9 b - 1">;
type _TestFillFalse = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "memoized-iddfs"; fillDefenderHand: false; rules: "all-defenses"; maxDepth: 5 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    1
  >
>;
type _TestFillTrue = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "memoized-iddfs"; fillDefenderHand: true; rules: "all-defenses"; maxDepth: 5; maxNodes: 200 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 4-d. 連続王手の千日手（no-mate）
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
type _TestPerpetualNoMate = Expect<
  Equal<
    SolvePosition<PerpetualLoopPos, { algorithm: "memoized-iddfs"; maxDepth: 5; maxNodes: 200 }>,
    { status: "no-mate" }
  >
>;

// 4-e. 探索制限（maxDepth: 0 / maxNodes: 0 / 深さ不足 / ノード不足）
type _TestMaxDepth0 = Expect<
  Equal<
    Solve<HeadGoldSFEN, { algorithm: "memoized-iddfs"; maxDepth: 0; maxNodes: 500 }>,
    { status: "depth-limit" }
  >
>;
type _TestMaxNodes0 = Expect<
  Equal<
    Solve<HeadGoldSFEN, { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 0 }>,
    { status: "node-limit" }
  >
>;
type _TestDepthLimit = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "memoized-iddfs"; maxDepth: 1; maxNodes: 500 }>,
    { status: "depth-limit" }
  >
>;
type _TestNodeLimit = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "memoized-iddfs"; maxDepth: 7; maxNodes: 1 }>,
    { status: "node-limit" }
  >
>;

// ===========================================================================
// 5. 内部エラーの伝播（キャッシュで隠蔽しないこと）
// ===========================================================================
type Budget5 = CreateBudget<5>;
type Mate1Pos = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "b">;
type InCheckDefPos = CreatePosition<{ "5a": "wK"; "5b": "bG"; "4c": "bB" }, {}, "w">;
type ImpossibleDrop = { kind: "drop"; piece: "R"; to: "5b" };
type WinningDrop = { kind: "drop"; piece: "G"; to: "5b" };

type _IE_MemoAtkFail = Expect<
  Equal<
    MemoAttackLoop<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      "r",
      readonly [ImpossibleDrop],
      EmptyCache
    >["outcome"],
    { readonly kind: "internal-error"; readonly reason: "move-application-failed"; readonly remainingBudget: Budget5 }
  >
>;
type _IE_MemoDefFail = Expect<
  Equal<
    MemoDefendLoop<
      InCheckDefPos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      "r",
      readonly [ImpossibleDrop],
      EmptyCache
    >["outcome"],
    { readonly kind: "internal-error"; readonly reason: "move-application-failed"; readonly remainingBudget: Budget5 }
  >
>;
type _IE_MemoRootDefFail = Expect<
  Equal<
    MemoRootDefendLoop<
      InCheckDefPos,
      WinningDrop,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      "r",
      readonly [ImpossibleDrop],
      EmptyCache
    >["outcome"],
    { readonly kind: "internal-error"; readonly reason: "move-application-failed"; readonly remainingBudget: Budget5 }
  >
>;
type _IE_MemoRootAtkAfterMate = Expect<
  Equal<
    MemoRootAttackLoop<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      false,
      readonly [Mate1Pos],
      "r",
      readonly [WinningDrop, ImpossibleDrop],
      EmptyCache
    >["outcome"],
    {
      readonly kind: "internal-error";
      readonly reason: "move-application-failed";
      readonly remainingBudget: CreateBudget<4>;
    }
  >
>;
type _IE_MemoAtkNeverMoves = Expect<
  Equal<
    DispatchMemoAttackMoves<Mate1Pos, 1, Budget5, "tsume", readonly [], "r", never, EmptyCache>["outcome"],
    { readonly kind: "internal-error"; readonly reason: "move-generation-failed"; readonly remainingBudget: Budget5 }
  >
>;
type _IE_MemoDefNeverReplies = Expect<
  Equal<
    DispatchMemoDefenseMoves<InCheckDefPos, 1, Budget5, "tsume", readonly [], "r", never, EmptyCache>["outcome"],
    { readonly kind: "internal-error"; readonly reason: "move-generation-failed"; readonly remainingBudget: Budget5 }
  >
>;
type _IE_HandleNever = Expect<
  Equal<
    HandleMemoDepthResult<Mate1Pos, 7, "tsume", false, "r", readonly [], 1, never, EmptyCache>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;
