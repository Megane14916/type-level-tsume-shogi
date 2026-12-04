import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { Gt, Gte } from "../../src/core/arithmetic";
import type { ParseSFEN } from "../../src/notation/sfen";
import type { CreatePosition } from "../../src/position/position";
import type { Solve, SolvePosition } from "../../src";
import type { CreateBudget } from "../../src/search/budget";
import type {
  AggregateANDProofNumbers,
  AggregateORProofNumbers,
  ComputeANDChildThDN,
  ComputeANDChildThPN,
  ComputeORChildThDN,
  ComputeORChildThPN,
  DispatchDfPnAttackMoves,
  DispatchDfPnDefenseMoves,
  EmptyDfPnCache,
  ExtendPathKey,
  HandleDfPnRootOutcome,
  InspectANDChildren,
  InspectORChildren,
  IsThresholdExceeded,
  LookupDfPnCache,
  PNAdd,
  PNCompare,
  PNIsInf,
  PNIsZero,
  PNLt,
  PNLte,
  PNMin,
  PNThresholdSub,
  RunArtificialDfPn,
  RunDfPn,
  RunDfPnWithStats,
  RunDfPnWithStrategy,
  StoreDfPnCache,
} from "../../src/search/algorithms/df-pn";
import type { RunArtificialPNSearch } from "../../src/search/algorithms/pn";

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
// 1. 証明数・反証数・閾値演算の単体テスト（Section 11.1）
// ===========================================================================

// 1-a. 証明数・反証数の基本演算
type _PNIsZero0 = Expect<IsTrue<PNIsZero<0>>>;
type _PNIsZero1 = Expect<IsFalse<PNIsZero<1>>>;
type _PNIsZeroInf = Expect<IsFalse<PNIsZero<"infinity">>>;
type _PNIsInfInf = Expect<IsTrue<PNIsInf<"infinity">>>;
type _PNIsInf3 = Expect<IsFalse<PNIsInf<3>>>;
type _PNAddFin = Expect<Equal<PNAdd<4, 7>, 11>>;
type _PNAddInf = Expect<Equal<PNAdd<"infinity", 5>, "infinity">>;
type _PNCmpFin = Expect<Equal<PNCompare<3, 8>, -1>>;
type _PNCmpInf = Expect<Equal<PNCompare<"infinity", 9999>, 1>>;
type _PNLtInf = Expect<IsTrue<PNLt<5, "infinity">>>;
type _PNLteInf = Expect<IsTrue<PNLte<"infinity", "infinity">>>;
type _PNMinInf = Expect<Equal<PNMin<"infinity", 4>, 4>>;

// 1-b. 閾値減算 PNThresholdSub（有限減算・∞ - 有限 = ∞・∞ - ∞ = never・負結果 = never）
type _ThSubFin = Expect<Equal<PNThresholdSub<10, 3>, 7>>;
type _ThSubEq = Expect<Equal<PNThresholdSub<5, 5>, 0>>;
type _ThSubInfMinusFin = Expect<Equal<PNThresholdSub<"infinity", 12>, "infinity">>;
type _ThSubInfMinusZero = Expect<Equal<PNThresholdSub<"infinity", 0>, "infinity">>;
type _ThSubInfMinusInf = Expect<Equal<PNThresholdSub<"infinity", "infinity">, never>>;
type _ThSubUnderflow = Expect<Equal<PNThresholdSub<3, 5>, never>>;
type _ThSubFinMinusInf = Expect<Equal<PNThresholdSub<5, "infinity">, never>>;

// 1-c. 閾値到達判定 IsThresholdExceeded（pn >= thPN || dn >= thDN）
type _ThExBothBelow = Expect<IsFalse<IsThresholdExceeded<2, 3, 5, 6>>>;
type _ThExPNEq = Expect<IsTrue<IsThresholdExceeded<5, 3, 5, 6>>>;
type _ThExPNGt = Expect<IsTrue<IsThresholdExceeded<7, 3, 5, 6>>>;
type _ThExDNEq = Expect<IsTrue<IsThresholdExceeded<2, 6, 5, 6>>>;
type _ThExDNGt = Expect<IsTrue<IsThresholdExceeded<2, 9, 5, 6>>>;
type _ThExRootInf = Expect<IsFalse<IsThresholdExceeded<10, 20, "infinity", "infinity">>>;
type _ThExProvedVsInf = Expect<IsTrue<IsThresholdExceeded<0, "infinity", "infinity", "infinity">>>;
type _ThExDisprovedVsInf = Expect<IsTrue<IsThresholdExceeded<"infinity", 0, "infinity", "infinity">>>;
type _ThExNeverPropagates = Expect<Equal<IsThresholdExceeded<never, 1, 5, 5>, never>>;

// 1-d. OR / AND 子ノード閾値計算（単一子 secondMin = ∞、タイブレーク、有限減算）
type _ORChildThPNMin = Expect<Equal<ComputeORChildThPN<10, 3>, 4>>; // min(10, 3 + 1) = 4
type _ORChildThPNCap = Expect<Equal<ComputeORChildThPN<3, 5>, 3>>; // min(3, 6) = 3
type _ORChildThPNSingle = Expect<Equal<ComputeORChildThPN<7, "infinity">, 7>>; // min(7, ∞) = 7
type _ORChildThPNRootSingle = Expect<Equal<ComputeORChildThPN<"infinity", "infinity">, "infinity">>;
type _ORChildThDNFin = Expect<Equal<ComputeORChildThDN<10, 4>, 6>>; // 10 - 4 = 6
type _ORChildThDNInf = Expect<Equal<ComputeORChildThDN<"infinity", 4>, "infinity">>;

type _ANDChildThPNFin = Expect<Equal<ComputeANDChildThPN<10, 3>, 7>>; // 10 - 3 = 7
type _ANDChildThPNInf = Expect<Equal<ComputeANDChildThPN<"infinity", 3>, "infinity">>;
type _ANDChildThDNMin = Expect<Equal<ComputeANDChildThDN<10, 2>, 3>>; // min(10, 2 + 1) = 3
type _ANDChildThDNCap = Expect<Equal<ComputeANDChildThDN<2, 4>, 2>>; // min(2, 5) = 2
type _ANDChildThDNSingle = Expect<Equal<ComputeANDChildThDN<8, "infinity">, 8>>;

// 1-e. OR / AND 集約および 1 パス走査（InspectORChildren / InspectANDChildren）
type _AggOR = Expect<
  Equal<
    AggregateORProofNumbers<
      readonly [
        { readonly pn: 4; readonly dn: 2 },
        { readonly pn: 2; readonly dn: 3 },
        { readonly pn: 5; readonly dn: 1 },
      ]
    >,
    { readonly pn: 2; readonly dn: 6 }
  >
>;
type _AggAND = Expect<
  Equal<
    AggregateANDProofNumbers<
      readonly [
        { readonly pn: 4; readonly dn: 2 },
        { readonly pn: 2; readonly dn: 3 },
        { readonly pn: 5; readonly dn: 1 },
      ]
    >,
    { readonly pn: 11; readonly dn: 1 }
  >
>;

type DummyMoveA = { readonly kind: "drop"; readonly piece: "G"; readonly to: "5b" };
type DummyMoveB = { readonly kind: "drop"; readonly piece: "S"; readonly to: "5b" };
type DummyMoveC = { readonly kind: "drop"; readonly piece: "R"; readonly to: "5b" };
type DummyPos = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "b">;

type _InspectORTie = Expect<
  Equal<
    InspectORChildren<
      readonly [
        { readonly move: DummyMoveA; readonly status: "open"; readonly pn: 2; readonly dn: 3 },
        { readonly move: DummyMoveB; readonly status: "open"; readonly pn: 2; readonly dn: 4 },
        { readonly move: DummyMoveC; readonly status: "no-mate"; readonly pn: "infinity"; readonly dn: 0 },
      ]
    > extends {
      readonly status: infer S;
      readonly pn: infer P;
      readonly dn: infer D;
      readonly best: { readonly move: infer BM };
      readonly secondMinPN: infer Sec;
      readonly otherSumDN: infer Oth;
    }
      ? [S, P, D, BM, Sec, Oth]
      : never,
    ["open", 2, 7, DummyMoveA, 2, 4]
  >
>;

type _InspectORSingleChild = Expect<
  Equal<
    InspectORChildren<
      readonly [
        { readonly move: DummyMoveA; readonly status: "open"; readonly pn: 3; readonly dn: 2 },
      ]
    > extends {
      readonly status: infer S;
      readonly secondMinPN: infer Sec;
      readonly otherSumDN: infer Oth;
    }
      ? [S, Sec, Oth]
      : never,
    ["open", "infinity", 0]
  >
>;

type _InspectANDTie = Expect<
  Equal<
    InspectANDChildren<
      readonly [
        { readonly move: DummyMoveA; readonly status: "open"; readonly pn: 3; readonly dn: 2 },
        { readonly move: DummyMoveB; readonly status: "open"; readonly pn: 4; readonly dn: 1 },
        { readonly move: DummyMoveC; readonly status: "open"; readonly pn: 2; readonly dn: 1 },
      ]
    > extends {
      readonly status: infer S;
      readonly pn: infer P;
      readonly dn: infer D;
      readonly best: { readonly move: infer BM };
      readonly secondMinDN: infer Sec;
      readonly otherSumPN: infer Oth;
    }
      ? [S, P, D, BM, Sec, Oth]
      : never,
    ["open", 9, 1, DummyMoveB, 1, 5]
  >
>;

// ===========================================================================
// 2. 将棋ルールから独立した人工 AND/OR 木での df-pn 単体検証（Section 11.2）
// ===========================================================================

// 2-a. 閾値超過による枝切り替え検証:
//   root (OR) -> [branchA (AND: 3 children a1, a2, a3), branchB (AND: 1 child b1 -> mate)]
//   1. root が branchA へ thPN = min(∞, 1 + 1) = 2 で下降
//   2. branchA 展開で pn = 3 >= thPN(2) となり閾値超過で中断（thresholdCutoffs = 1、a1..a3 は未展開！）
//   3. root に戻り branchB (pn = 1) < branchA (pn = 3) のため branchB へ切替
//   4. branchB -> b1(mate) で証明完了！
type ArtificialSwitchSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["branchA", "branchB"] };
  readonly branchA: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["a1", "a2", "a3"] };
  readonly branchB: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["b1"] };
  readonly a1: { readonly kind: "no-mate" };
  readonly a2: { readonly kind: "no-mate" };
  readonly a3: { readonly kind: "no-mate" };
  readonly b1: { readonly kind: "mate" };
};
type ResDfPnSwitchCache = RunArtificialDfPn<ArtificialSwitchSpec, "root", CreateBudget<20>, true, true>;
type ResDfPnSwitchNoCache = RunArtificialDfPn<ArtificialSwitchSpec, "root", CreateBudget<20>, true, false>;
type ResPNSwitch = RunArtificialPNSearch<ArtificialSwitchSpec, "root", CreateBudget<20>>;

type _TestArtSwitchStatus = Expect<Equal<ResDfPnSwitchCache["status"], "mate">>;
type _TestArtSwitchMatchesPN = Expect<Equal<ResDfPnSwitchCache["status"], ResPNSwitch["status"]>>;
type _TestArtSwitchMatchesNoCache = Expect<Equal<ResDfPnSwitchCache["status"], ResDfPnSwitchNoCache["status"]>>;
type _TestArtSwitchOrder = Expect<
  Equal<ResDfPnSwitchCache["expandedOrder"], readonly ["root", "branchA", "branchB", "b1"]>
>;
type _TestArtSwitchCutoffOccurred = Expect<
  Equal<ResDfPnSwitchCache["thresholdCutoffs"]["length"], 1>
>;

// 2-b. 親への復帰後更新とバックトラック検証（他枝失敗後に第 1 候補へ戻って証明完了）
//   - branchA は一度閾値中断（pn=2 >= thPN=2）された後、branchB が no-mate で閉じたため
//     branchA へ再進入して a1, a2 を証明完了する（キャッシュあり/なし両方で mate、PN-search と一致）。
type ArtificialBacktrackSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["branchA", "branchB"] };
  readonly branchA: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["a1", "a2"] };
  readonly branchB: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["b1"] };
  readonly a1: { readonly kind: "mate" };
  readonly a2: { readonly kind: "mate" };
  readonly b1: { readonly kind: "no-mate" };
};
type ResDfPnBackCache = RunArtificialDfPn<ArtificialBacktrackSpec, "root", CreateBudget<20>, true, true>;
type ResDfPnBackNoCache = RunArtificialDfPn<ArtificialBacktrackSpec, "root", CreateBudget<20>, true, false>;
type ResPNBack = RunArtificialPNSearch<ArtificialBacktrackSpec, "root", CreateBudget<20>>;

type _TestArtBackMate = Expect<Equal<ResDfPnBackCache["status"], "mate">>;
type _TestArtBackMatchesNoCache = Expect<Equal<ResDfPnBackCache["status"], ResDfPnBackNoCache["status"]>>;
type _TestArtBackMatchesPN = Expect<Equal<ResDfPnBackCache["status"], ResPNBack["status"]>>;
type _TestArtBackCutoff = Expect<
  IsTrue<Gte<ResDfPnBackCache["thresholdCutoffs"]["length"], 1>>
>;

// 2-c. 閾値超過による中断を「不詰（no-mate）」と誤認しない検証
//   branchA は 2 子 AND (pn=2) なので、ルート閾値 thPN=2 で呼ぶと "open" (pn=2, dn=1) で返り、"no-mate" にならない。
type ResDfPnTightTh = RunArtificialDfPn<ArtificialBacktrackSpec, "branchA", CreateBudget<20>, true, true, 2, "infinity">;
type _TestArtTightThNotDisproved = Expect<
  Equal<
    ResDfPnTightTh extends { readonly status: infer S; readonly pn: infer P; readonly dn: infer D }
      ? [S, P, D]
      : never,
    ["open", 2, 1]
  >
>;

// 2-d. 深さ制限反証と確定不詰の区別（AllowOpenDL = false vs true）
type ArtificialDLvsNoMateSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["m1"] };
  readonly m1: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["r1", "r2"] };
  readonly r1: { readonly kind: "depth-limit" };
  readonly r2: { readonly kind: "no-mate" };
};
type ResDfPnMid = RunArtificialDfPn<ArtificialDLvsNoMateSpec, "root", CreateBudget<20>, false, true>;
type ResDfPnFinal = RunArtificialDfPn<ArtificialDLvsNoMateSpec, "root", CreateBudget<20>, true, true>;
type ResPNFinal = RunArtificialPNSearch<ArtificialDLvsNoMateSpec, "root", CreateBudget<20>, true>;
type _TestArtMidOpenDL = Expect<Equal<ResDfPnMid["status"], "open-dl">>;
type _TestArtFinalNoMate = Expect<Equal<ResDfPnFinal["status"], "no-mate">>;
type _TestArtFinalMatchesPN = Expect<Equal<ResDfPnFinal["status"], ResPNFinal["status"]>>;

// 2-e. ノード予算不足による node-limit（不詰と混同しない）
type ResDfPnBudgetOut = RunArtificialDfPn<ArtificialBacktrackSpec, "root", CreateBudget<3>, true, true>;
type _TestArtBudgetOut = Expect<Equal<ResDfPnBudgetOut["status"], "node-limit">>;

// 2-f. 内部エラーの即時伝播
type ArtificialErrSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["bad", "good"] };
  readonly bad: { readonly kind: "internal-error"; readonly reason: "move-application-failed" };
  readonly good: { readonly kind: "mate" };
};
type ResDfPnErr = RunArtificialDfPn<ArtificialErrSpec, "root", CreateBudget<10>, true, true>;
type _TestArtErr = Expect<
  Equal<
    ResDfPnErr extends { readonly status: infer S; readonly reason: infer R } ? [S, R] : never,
    ["internal-error", "move-application-failed"]
  >
>;

// ===========================================================================
// 3. 置換表キー分離・安全性テスト
// ===========================================================================
type KeyPath1 = ExtendPathKey<ExtendPathKey<"", DummyMoveA>, DummyMoveB>;
type KeyPath2 = ExtendPathKey<ExtendPathKey<"", DummyMoveB>, DummyMoveA>;
type _TestPathKeyOrderSensitive = Expect<IsFalse<Equal<KeyPath1, KeyPath2>>>;

type CacheStep1 = StoreDfPnCache<
  EmptyDfPnCache,
  KeyPath1,
  { readonly status: "open"; readonly pn: 2; readonly dn: 3 },
  "all",
  2
>;
type CacheStep2 = StoreDfPnCache<
  CacheStep1,
  KeyPath1,
  { readonly status: "no-mate"; readonly pn: "infinity"; readonly dn: 0 },
  "all",
  2
>;
type _TestCacheUpdateReplaces = Expect<
  Equal<
    LookupDfPnCache<CacheStep2, KeyPath1>,
    { readonly hit: true; readonly entry: { readonly status: "no-mate"; readonly pn: "infinity"; readonly dn: 0 } }
  >
>;
type _TestCacheNoCrossKeyHit = Expect<Equal<LookupDfPnCache<CacheStep2, KeyPath2>, { readonly hit: false }>>;
type _TestCacheNoneStoresNothing = Expect<
  Equal<
    StoreDfPnCache<
      EmptyDfPnCache,
      KeyPath1,
      { readonly status: "open"; readonly pn: 2; readonly dn: 3 },
      "none",
      3
    >,
    EmptyDfPnCache
  >
>;
type _TestCacheSelectiveSkipsPly1 = Expect<
  Equal<
    StoreDfPnCache<
      EmptyDfPnCache,
      KeyPath1,
      { readonly status: "open"; readonly pn: 2; readonly dn: 3 },
      "selective",
      1
    >,
    EmptyDfPnCache
  >
>;

// ===========================================================================
// 4. 将棋求解の正確性検証（IDDFS 一致・全 16 項目、Section 11.3）
// ===========================================================================

// 4-a. 1手詰（基本・頭金）
type HeadGoldSFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
type DfPnHeadGold = Solve<HeadGoldSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type IDDFSHeadGold = Solve<HeadGoldSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestMate1Exact = Expect<Equal<DfPnHeadGold, IDDFSHeadGold>>;

// 4-b. 3手詰（玉方複数応手＋変化手順 variations: true）
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type DfPnMate3Vars = Solve<
  Mate3SFEN,
  { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type IDDFSMate3Vars = Solve<
  Mate3SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestMate3ExactWithVars = Expect<Equal<DfPnMate3Vars, IDDFSMate3Vars>>;

// 4-c. 5手詰（最短性・玉方最長抵抗・変化手順の完全一致）
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";
type DfPnMate5 = Solve<
  Mate5SFEN,
  { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type IDDFSMate5 = Solve<
  Mate5SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestMate5Match = Expect<Equal<DfPnMate5, IDDFSMate5>>;
type _TestMate5Is5 = Expect<
  Equal<DfPnMate5 extends { status: "solved"; mateIn: infer M } ? M : never, 5>
>;

// 4-d. 複数最短初手（全最短初手の完全収集・hasMultipleShortestFirstMoves）
type MultiFirstSFEN = "3lkl3/9/4G4/9/9/9/9/9/9 b GR 1";
type DfPnMulti = Solve<
  MultiFirstSFEN,
  { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; variations: true }
>;
type IDDFSMulti = Solve<
  MultiFirstSFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; variations: true }
>;
type _TestMultiFirstMatch = Expect<
  IsTrue<
    DfPnMulti extends { status: "solved"; mateIn: infer M1; firstMoves: infer F1 extends readonly string[] }
      ? IDDFSMulti extends { status: "solved"; mateIn: infer M2; firstMoves: infer F2 extends readonly string[] }
        ? Equal<M1, M2> extends true
          ? TupleSetEqual<F1, F2>
          : false
        : false
      : false
  >
>;
type _TestMultiFlag = Expect<
  Equal<
    DfPnMulti extends { status: "solved"; hasMultipleShortestFirstMoves: infer B } ? B : never,
    true
  >
>;

// 4-e. 短い詰み筋が長い詰み筋より確実に選ばれる
type ShorterBeatsLongerSFEN = "k8/2ppppppp/1+R7/9/9/9/9/9/9 b BG 1";
type DfPnShorter = Solve<
  ShorterBeatsLongerSFEN,
  { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type IDDFSShorter = Solve<
  ShorterBeatsLongerSFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type _TestShorterMatch = Expect<Equal<DfPnShorter, IDDFSShorter>>;
type _TestShorterIs1 = Expect<
  Equal<DfPnShorter extends { status: "solved"; mateIn: infer M } ? M : never, 1>
>;

// 4-f. 不詰（逃れあり・打ち歩詰め・王手なし）
type EscapeNoMateSFEN = "4k4/9/9/9/9/9/9/9/9 b G 1";
type _TestEscapeNoMate = Expect<
  Equal<
    Solve<EscapeNoMateSFEN, { algorithm: "df-pn"; maxDepth: 5; maxNodes: 200; rules: "tsume" }>,
    { status: "no-mate" }
  >
>;
type DropPawnNoMateSFEN = "4k4/9/4P4/9/9/9/9/9/9 b P 1";
type _TestDropPawnNoMate = Expect<
  Equal<
    Solve<DropPawnNoMateSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>,
    { status: "no-mate" }
  >
>;
type NoCheckSFEN = "4k4/9/9/9/9/9/9/9/9 b - 1";
type _TestNoCheckNoMate = Expect<
  Equal<
    Solve<NoCheckSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    { status: "no-mate" }
  >
>;

// 4-g. 両ルールモード（無駄合: tsume = 1手詰, all-defenses = 3手詰）
type UselessInterposeSFEN = "3lkl3/9/3p1p3/9/4R4/9/9/9/9 b - 1";
type _TestUselessTsume = Expect<
  Equal<
    Solve<UselessInterposeSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<UselessInterposeSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;
type _TestUselessAllDef = Expect<
  Equal<
    Solve<UselessInterposeSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>,
    Solve<UselessInterposeSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>
  >
>;

// 4-h. 双玉・後手攻め
type DualKingSFEN = "4k4/9/4G4/9/9/9/9/9/4K4 b G 1";
type _TestDualKing = Expect<
  Equal<
    Solve<DualKingSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<DualKingSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;
type WhiteMate3SFEN = "9/9/9/gp7/1p7/2L6/K1P6/PP7/9 w s 1";
type _TestWhiteAttacker = Expect<
  Equal<
    Solve<WhiteMate3SFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<WhiteMate3SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;

// 4-i. 玉方残り駒補完（SolvePosition: fillDefenderHand false vs true）
type InterposeRawPos = ParseSFEN<"3lkl3/3p1p3/3G1R3/9/9/9/9/9/9 b - 1">;
type _TestFillFalse = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "df-pn"; fillDefenderHand: false; rules: "all-defenses"; maxDepth: 5 }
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
      { algorithm: "df-pn"; fillDefenderHand: true; rules: "all-defenses"; maxDepth: 5; maxNodes: 200 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 4-j. 連続王手の千日手（no-mate）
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
    SolvePosition<PerpetualLoopPos, { algorithm: "df-pn"; maxDepth: 5; maxNodes: 200 }>,
    { status: "no-mate" }
  >
>;

// 4-k. 探索深さ不足・ノード予算不足・一部最短初手のみ発見済み時の厳格 node-limit
type _TestMaxDepth0 = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: "df-pn"; maxDepth: 0; maxNodes: 500 }>, { status: "depth-limit" }>
>;
type _TestMaxNodes0 = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 0 }>, { status: "node-limit" }>
>;
type _TestDepthLimit = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "df-pn"; maxDepth: 1; maxNodes: 500 }>, { status: "depth-limit" }>
>;
type _TestNodeLimit = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 1 }>, { status: "node-limit" }>
>;
// MultiFirstSFEN は複数最短初手があり maxNodes: 3 では全初手検証が完了しないため node-limit を返す
type _TestPartialFirstMovesReturnsNodeLimit = Expect<
  Equal<
    Solve<MultiFirstSFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 3; rules: "all-defenses" }>,
    { status: "node-limit" }
  >
>;
// Mate3SFEN は深さ 1 反証途中で予算が尽きた場合（maxNodes: 4）、最短性未確定のまま solved を返さない
type _TestUnverifiedShortestReturnsNodeLimit = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "df-pn"; maxDepth: 7; maxNodes: 4; rules: "tsume" }>,
    { status: "node-limit" }
  >
>;

// 4-l. キャッシュ戦略 A ("none") / B ("all") / C ("selective") 間の結果一致検証
type Mate3Pos = ParseSFEN<Mate3SFEN>;
type StratNoneMate3 = RunDfPnWithStrategy<Mate3Pos, 5, CreateBudget<200>, "tsume", true, "none">;
type StratAllMate3 = RunDfPnWithStrategy<Mate3Pos, 5, CreateBudget<200>, "tsume", true, "all">;
type StratSelMate3 = RunDfPnWithStrategy<Mate3Pos, 5, CreateBudget<200>, "tsume", true, "selective">;
type _TestStratNoneEqAll = Expect<Equal<StratNoneMate3, StratAllMate3>>;
type _TestStratAllEqSel = Expect<Equal<StratAllMate3, StratSelMate3>>;

// ===========================================================================
// 5. 内部エラー伝播（never を詰み・不詰・ノード制限へ変換しない）
// ===========================================================================
type _IE_AtkNever = Expect<
  Equal<
    DispatchDfPnAttackMoves<
      DummyPos,
      DummyMoveA,
      1,
      "infinity",
      "infinity",
      CreateBudget<10>,
      "tsume",
      readonly [],
      false,
      "k",
      EmptyDfPnCache,
      "none",
      never
    >["kind"],
    "internal-error"
  >
>;
type _IE_DefNever = Expect<
  Equal<
    DispatchDfPnDefenseMoves<
      DummyPos,
      DummyMoveA,
      2,
      "infinity",
      "infinity",
      CreateBudget<10>,
      "tsume",
      readonly [],
      false,
      "k",
      EmptyDfPnCache,
      "none",
      never
    >["kind"],
    "internal-error"
  >
>;
type _IE_HandleNever = Expect<
  Equal<
    HandleDfPnRootOutcome<false, never>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// ===========================================================================
// 6. 分離計測モード（RunDfPnWithStats）の結果一致・13 指標検証
// ===========================================================================
type DfPnDirectMate3 = RunDfPn<Mate3Pos, 5, CreateBudget<200>, "tsume", true>;
type DfPnStatsMate3 = RunDfPnWithStats<Mate3Pos, 5, CreateBudget<200>, "tsume", true>;

type _TestStatsMatchesDirect = Expect<Equal<DfPnStatsMate3["result"], DfPnDirectMate3>>;
type _TestStatsPositive = Expect<
  IsTrue<
    Gt<DfPnStatsMate3["stats"]["consumedBudget"], 0> extends true
      ? Gt<DfPnStatsMate3["stats"]["newExpansions"], 0> extends true
        ? Gt<DfPnStatsMate3["stats"]["pnUpdates"], 0> extends true
          ? Gte<DfPnStatsMate3["stats"]["iterations"], 2> extends true
            ? Gt<DfPnStatsMate3["stats"]["proofNodes"], 0> extends true
              ? Gte<DfPnStatsMate3["stats"]["maxPathLength"], 3>
              : false
            : false
          : false
        : false
      : false
  >
>;
