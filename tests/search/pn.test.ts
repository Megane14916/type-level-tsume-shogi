import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { Gt, Gte } from "../../src/core/arithmetic";
import type { ParseSFEN } from "../../src/notation/sfen";
import type { CreatePosition } from "../../src/position/position";
import type { Solve, SolvePosition } from "../../src";
import type { CreateBudget } from "../../src/search/budget";
import type {
  AggregateANDProofNumbers,
  AggregateORProofNumbers,
  AscendZipper,
  DispatchPNAttackMoves,
  DispatchPNDefenseMoves,
  HandlePNRootOutcome,
  PNAdd,
  PNCompare,
  PNIsInf,
  PNIsZero,
  PNLt,
  PNLte,
  PNMin,
  PNMinList,
  PNSumList,
  RecomputeANDNode,
  RecomputeORNode,
  RunArtificialPNSearch,
  RunPN,
  RunPNWithStats,
  SplitBestChildByDN,
  SplitBestORChildByPN,
} from "../../src/search/algorithms/pn";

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
// 1. 証明数・反証数演算（有限値・無限大・OR/AND 集約・祖先伝播）
// ===========================================================================

// 1-a. ゼロ判定・無限大判定
type _PNIsZero0 = Expect<IsTrue<PNIsZero<0>>>;
type _PNIsZero1 = Expect<IsFalse<PNIsZero<1>>>;
type _PNIsZeroInf = Expect<IsFalse<PNIsZero<"infinity">>>;
type _PNIsInfInf = Expect<IsTrue<PNIsInf<"infinity">>>;
type _PNIsInf0 = Expect<IsFalse<PNIsInf<0>>>;
type _PNIsInf5 = Expect<IsFalse<PNIsInf<5>>>;

// 1-b. 有限値の加算・無限大を含む加算（巨大タプルを作らず大数値も扱える）
type _PNAddFinite = Expect<Equal<PNAdd<3, 5>, 8>>;
type _PNAddZeroL = Expect<Equal<PNAdd<0, 7>, 7>>;
type _PNAddZeroR = Expect<Equal<PNAdd<7, 0>, 7>>;
type _PNAddOne = Expect<Equal<PNAdd<1, 41>, 42>>;
type _PNAddLarge = Expect<Equal<PNAdd<1234, 5678>, 6912>>;
type _PNAddInfL = Expect<Equal<PNAdd<"infinity", 5>, "infinity">>;
type _PNAddInfR = Expect<Equal<PNAdd<5, "infinity">, "infinity">>;
type _PNAddInfBoth = Expect<Equal<PNAdd<"infinity", "infinity">, "infinity">>;

// 1-c. 大小比較・最小値
type _PNCmpEq = Expect<Equal<PNCompare<4, 4>, 0>>;
type _PNCmpLt = Expect<Equal<PNCompare<3, 10>, -1>>;
type _PNCmpGt = Expect<Equal<PNCompare<10, 3>, 1>>;
type _PNCmpInfGt = Expect<Equal<PNCompare<"infinity", 9999>, 1>>;
type _PNCmpFinLtInf = Expect<Equal<PNCompare<9999, "infinity">, -1>>;
type _PNCmpInfEq = Expect<Equal<PNCompare<"infinity", "infinity">, 0>>;
type _PNLtTrue = Expect<IsTrue<PNLt<2, 5>>>;
type _PNLtFalse = Expect<IsFalse<PNLt<5, 5>>>;
type _PNLtInf = Expect<IsTrue<PNLt<5, "infinity">>>;
type _PNLteInf = Expect<IsTrue<PNLte<"infinity", "infinity">>>;
type _PNMinFin = Expect<Equal<PNMin<7, 3>, 3>>;
type _PNMinZero = Expect<Equal<PNMin<0, "infinity">, 0>>;
type _PNMinInf = Expect<Equal<PNMin<"infinity", 4>, 4>>;
type _PNMinList = Expect<Equal<PNMinList<readonly [5, "infinity", 2, 9]>, 2>>;
type _PNSumListFin = Expect<Equal<PNSumList<readonly [1, 2, 3, 4]>, 10>>;
type _PNSumListInf = Expect<Equal<PNSumList<readonly [1, "infinity", 3]>, "infinity">>;

// 1-d. OR ノード集約（pn = min, dn = sum）および AND ノード集約（pn = sum, dn = min）
type _AggOROpen = Expect<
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
type _AggORMate = Expect<
  Equal<
    AggregateORProofNumbers<
      readonly [
        { readonly pn: 4; readonly dn: 2 },
        { readonly pn: 0; readonly dn: "infinity" },
      ]
    >,
    { readonly pn: 0; readonly dn: "infinity" }
  >
>;
type _AggORDisproved = Expect<
  Equal<
    AggregateORProofNumbers<
      readonly [
        { readonly pn: "infinity"; readonly dn: 0 },
        { readonly pn: "infinity"; readonly dn: 0 },
      ]
    >,
    { readonly pn: "infinity"; readonly dn: 0 }
  >
>;
type _AggANDOpen = Expect<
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
type _AggANDMate = Expect<
  Equal<
    AggregateANDProofNumbers<
      readonly [
        { readonly pn: 0; readonly dn: "infinity" },
        { readonly pn: 0; readonly dn: "infinity" },
      ]
    >,
    { readonly pn: 0; readonly dn: "infinity" }
  >
>;
type _AggANDDisproved = Expect<
  Equal<
    AggregateANDProofNumbers<
      readonly [
        { readonly pn: 3; readonly dn: 2 },
        { readonly pn: "infinity"; readonly dn: 0 },
      ]
    >,
    { readonly pn: "infinity"; readonly dn: 0 }
  >
>;

// 1-e. RecomputeORNode / RecomputeANDNode / AscendZipper による祖先伝播
type DummyMoveA = { kind: "drop"; piece: "G"; to: "5b" };
type DummyMoveB = { kind: "drop"; piece: "S"; to: "5b" };
type DummyMoveC = { kind: "drop"; piece: "R"; to: "5b" };
type DummyPos = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }, "b">;
type DummyEmptyHand = DummyPos["hands"]["w"];

type OpenNodeA = {
  readonly kind: "and";
  readonly status: "open";
  readonly move: DummyMoveA;
  readonly children: readonly [];
  readonly pn: 4;
  readonly dn: 2;
};
type OpenNodeB = {
  readonly kind: "and";
  readonly status: "open";
  readonly move: DummyMoveB;
  readonly children: readonly [];
  readonly pn: 2;
  readonly dn: 3;
};
type ClosedNoMateC = {
  readonly kind: "closed";
  readonly status: "no-mate";
  readonly move: DummyMoveC;
  readonly pn: "infinity";
  readonly dn: 0;
};
type ClosedDLC = {
  readonly kind: "closed";
  readonly status: "depth-limit";
  readonly move: DummyMoveC;
  readonly pn: "infinity";
  readonly dn: 0;
};
type TermMateA = {
  readonly kind: "terminal-mate";
  readonly status: "mate";
  readonly move: DummyMoveA;
  readonly remainingAttackerHand: DummyEmptyHand;
  readonly pn: 0;
  readonly dn: "infinity";
};

// OR 集約（未確定）
type _RecompOROpen = Expect<
  Equal<
    RecomputeORNode<null, readonly [OpenNodeA, OpenNodeB, ClosedNoMateC]> extends {
      readonly status: infer S;
      readonly pn: infer PN;
      readonly dn: infer DN;
    }
      ? [S, PN, DN]
      : never,
    ["open", 2, 5]
  >
>;
// OR 集約（全子が no-mate なら no-mate、1 つでも depth-limit なら depth-limit）
type _RecompORAllNoMate = Expect<
  Equal<
    RecomputeORNode<null, readonly [ClosedNoMateC, ClosedNoMateC]>["status"],
    "no-mate"
  >
>;
type _RecompORWithDL = Expect<
  Equal<
    RecomputeORNode<null, readonly [ClosedNoMateC, ClosedDLC]>["status"],
    "depth-limit"
  >
>;
// AND 集約（open + depth-limit → open-dl, pn = ∞, dn = open.dn）
type _RecompANDOpenDL = Expect<
  Equal<
    RecomputeANDNode<DummyMoveA, readonly [OpenNodeA, ClosedDLC]> extends {
      readonly status: infer S;
      readonly pn: infer PN;
      readonly dn: infer DN;
    }
      ? [S, PN, DN]
      : never,
    ["open-dl", "infinity", 2]
  >
>;
// AND 集約（no-mate が 1 つあれば即 no-mate）
type _RecompANDNoMate = Expect<
  Equal<
    RecomputeANDNode<DummyMoveA, readonly [OpenNodeA, ClosedNoMateC]>["status"],
    "no-mate"
  >
>;
// MPN 選択の決定性（最小 pn 選択・同値タイブレークは先頭優先・既確定ノード非選択）
type _SplitORMinPN = Expect<
  Equal<
    SplitBestORChildByPN<readonly [ClosedNoMateC, OpenNodeA, OpenNodeB]>["chosen"]["move"],
    DummyMoveB
  >
>;
type _SplitANDMinDN = Expect<
  Equal<
    SplitBestChildByDN<readonly [ClosedDLC, OpenNodeB, OpenNodeA]>["chosen"]["move"],
    DummyMoveA
  >
>;
// AscendZipper による祖先伝播（非ルート OR が mate になれば上位ルート OR も root-mate に伝播）
type _AscendMatePropagates = Expect<
  Equal<
    AscendZipper<
      TermMateA,
      readonly [
        {
          readonly kind: "or-frame";
          readonly move: null;
          readonly left: readonly [OpenNodeB];
          readonly right: readonly [ClosedNoMateC];
        },
      ]
    > extends {
      readonly kind: infer K;
      readonly status: infer S;
      readonly pn: infer PN;
      readonly dn: infer DN;
      readonly children: infer Cs extends readonly unknown[];
    }
      ? [K, S, PN, DN, Cs["length"]]
      : never,
    ["root-mate", "mate", 0, "infinity", 3]
  >
>;

// ===========================================================================
// 2. 将棋ルールから独立した人工 AND/OR 木での PN-search 単体検証
// ===========================================================================

// 2-a. 証明数による最良枝選択の検証:
//   root (OR) -> [branchA (AND: 3 children a1, a2, a3), branchB (AND: 1 child b1 -> mate)]
//   展開順:
//   1. root 展開 -> [branchA(1,1), branchB(1,1)]
//   2. branchA 選択(タイブレーク先頭) -> 3 子なので pn=3, dn=1 に増加！
//   3. ここで branchB(pn=1) < branchA(pn=3) となるため、branchA の子 a1..a3 を展開せず branchB へ切り替わる！
//   4. branchB 展開 -> [b1(1,1)] -> pn=1, dn=1
//   5. b1 展開 -> mate -> branchB=mate -> root=mate で終了（a1, a2, a3 は未展開のまま！）
type ArtificialSwitchSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["branchA", "branchB"] };
  readonly branchA: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["a1", "a2", "a3"] };
  readonly branchB: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["b1"] };
  readonly a1: { readonly kind: "no-mate" };
  readonly a2: { readonly kind: "no-mate" };
  readonly a3: { readonly kind: "no-mate" };
  readonly b1: { readonly kind: "mate" };
};
type ResArtSwitch = RunArtificialPNSearch<ArtificialSwitchSpec, "root", CreateBudget<20>>;
type _TestArtSwitchStatus = Expect<Equal<ResArtSwitch["status"], "mate">>;
type _TestArtSwitchOrder = Expect<
  Equal<ResArtSwitch["expandedOrder"], readonly ["root", "branchA", "branchB", "b1"]>
>;

// 2-b. 部分木更新後も他枝が失われず、第 2 候補失敗後に第 1 候補へ戻って証明完了する（既展開ノードを再展開しない）
//   root (OR) -> [branchA (AND: [a1(mate), a2(mate)]), branchB (AND: [b1(no-mate)])]
//   1. root -> [branchA(1,1), branchB(1,1)]
//   2. branchA 展開 -> pn=2, dn=1
//   3. branchB 展開 -> [b1(1,1)] -> pn=1, dn=1
//   4. b1 展開 -> no-mate -> branchB=no-mate (closed)
//   5. branchA へ戻り、branchA を再展開せず子 a1 -> mate, a2 -> mate で証明完了！
type ArtificialBacktrackSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["branchA", "branchB"] };
  readonly branchA: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["a1", "a2"] };
  readonly branchB: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["b1"] };
  readonly a1: { readonly kind: "mate" };
  readonly a2: { readonly kind: "mate" };
  readonly b1: { readonly kind: "no-mate" };
};
type ResArtBacktrack = RunArtificialPNSearch<ArtificialBacktrackSpec, "root", CreateBudget<20>>;
type _TestArtBacktrackStatus = Expect<Equal<ResArtBacktrack["status"], "mate">>;
type _TestArtBacktrackOrder = Expect<
  Equal<ResArtBacktrack["expandedOrder"], readonly ["root", "branchA", "branchB", "b1", "a1", "a2"]>
>;

// 2-c. 深さ制限反証と確定不詰の区別（AND ノードで 1 番目の子が depth-limit、2 番目の子が no-mate のとき）
//   - AllowOpenDL = false（中間深さ）: 1 番目の子が depth-limit になった時点で open-dl となり即打ち切り
//   - AllowOpenDL = true（最大深さ）: 2 番目の子まで展開して真の no-mate を証明する！
type ArtificialDLvsNoMateSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["m1"] };
  readonly m1: { readonly kind: "expand"; readonly role: "and"; readonly children: readonly ["r1", "r2"] };
  readonly r1: { readonly kind: "depth-limit" };
  readonly r2: { readonly kind: "no-mate" };
};
type ResArtMidDepth = RunArtificialPNSearch<ArtificialDLvsNoMateSpec, "root", CreateBudget<20>, false>;
type ResArtFinalDepth = RunArtificialPNSearch<ArtificialDLvsNoMateSpec, "root", CreateBudget<20>, true>;
type _TestArtMidStopsEarly = Expect<Equal<ResArtMidDepth["status"], "open-dl">>;
type _TestArtMidOrder = Expect<Equal<ResArtMidDepth["expandedOrder"], readonly ["root", "m1", "r1"]>>;
type _TestArtFinalProvesNoMate = Expect<Equal<ResArtFinalDepth["status"], "no-mate">>;
type _TestArtFinalOrder = Expect<Equal<ResArtFinalDepth["expandedOrder"], readonly ["root", "m1", "r1", "r2"]>>;

// 2-d. ノード予算不足で正しく node-limit 終了し、不詰と混同しない
type ResArtBudgetOut = RunArtificialPNSearch<ArtificialBacktrackSpec, "root", CreateBudget<3>>;
type _TestArtBudgetOut = Expect<Equal<ResArtBudgetOut["status"], "node-limit">>;

// 2-e. 内部エラーが詰み・不詰に変換されず即座に伝播される
type ArtificialErrSpec = {
  readonly root: { readonly kind: "expand"; readonly role: "or"; readonly children: readonly ["bad", "good"] };
  readonly bad: { readonly kind: "internal-error"; readonly reason: "move-application-failed" };
  readonly good: { readonly kind: "mate" };
};
type ResArtErr = RunArtificialPNSearch<ArtificialErrSpec, "root", CreateBudget<10>>;
type _TestArtErr = Expect<
  Equal<
    ResArtErr extends { readonly status: infer S; readonly reason: infer R } ? [S, R] : never,
    ["internal-error", "move-application-failed"]
  >
>;

// ===========================================================================
// 3. 将棋求解の正確性検証（IDDFS 一致・全 16 項目）
// ===========================================================================

// 3-a. 1手詰（基本・頭金）
type HeadGoldSFEN = "4k4/9/4G4/9/9/9/9/9/9 b G 1";
type PNHeadGold = Solve<HeadGoldSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type IDDFSHeadGold = Solve<HeadGoldSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>;
type _TestMate1Exact = Expect<Equal<PNHeadGold, IDDFSHeadGold>>;

// 3-b. 3手詰（玉方複数応手＋変化手順 variations: true）
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type PNMate3Vars = Solve<
  Mate3SFEN,
  { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type IDDFSMate3Vars = Solve<
  Mate3SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestMate3ExactWithVars = Expect<Equal<PNMate3Vars, IDDFSMate3Vars>>;

// 3-c. 5手詰（反復深化 PN-search による最短性・玉方最長抵抗・変化手順の一致）
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";
type PNMate5 = Solve<
  Mate5SFEN,
  { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type IDDFSMate5 = Solve<
  Mate5SFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume"; variations: true }
>;
type _TestMate5Match = Expect<Equal<PNMate5, IDDFSMate5>>;
type _TestMate5Is5 = Expect<
  Equal<PNMate5 extends { status: "solved"; mateIn: infer M } ? M : never, 5>
>;

// 3-d. 複数最短初手（全最短初手の完全収集・variations: true の solutions 含む）
type MultiFirstSFEN = "3lkl3/9/4G4/9/9/9/9/9/9 b GR 1";
type PNMulti = Solve<
  MultiFirstSFEN,
  { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; variations: true }
>;
type IDDFSMulti = Solve<
  MultiFirstSFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; variations: true }
>;
type _TestMultiFirstMatch = Expect<
  IsTrue<
    PNMulti extends { status: "solved"; mateIn: infer M1; firstMoves: infer F1 extends readonly string[] }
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
    PNMulti extends { status: "solved"; hasMultipleShortestFirstMoves: infer B } ? B : never,
    true
  >
>;

// 3-e. 最初に並んだ長い詰み筋（3手詰）より短い詰み筋（1手詰）を確実に最短として選択
//      `smoke-m1-corner-rook` / 複数初手を含む 1手＋3手混在局面で 1手詰が確定する
type ShorterBeatsLongerSFEN = "k8/2ppppppp/1+R7/9/9/9/9/9/9 b BG 1";
type PNShorter = Solve<
  ShorterBeatsLongerSFEN,
  { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type IDDFSShorter = Solve<
  ShorterBeatsLongerSFEN,
  { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses"; fillDefenderHand: false }
>;
type _TestShorterMatch = Expect<Equal<PNShorter, IDDFSShorter>>;
type _TestShorterIs1 = Expect<
  Equal<PNShorter extends { status: "solved"; mateIn: infer M } ? M : never, 1>
>;

// 3-f. 不詰（一部の応手に逃れがある局面・打ち歩詰め不詰・王手なし不詰）
type EscapeNoMateSFEN = "4k4/9/9/9/9/9/9/9/9 b G 1";
type _TestEscapeNoMate = Expect<
  Equal<
    Solve<EscapeNoMateSFEN, { algorithm: "pn"; maxDepth: 5; maxNodes: 200; rules: "tsume" }>,
    { status: "no-mate" }
  >
>;
type DropPawnNoMateSFEN = "4k4/9/4P4/9/9/9/9/9/9 b P 1";
type _TestDropPawnNoMate = Expect<
  Equal<
    Solve<DropPawnNoMateSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>,
    { status: "no-mate" }
  >
>;
type NoCheckSFEN = "4k4/9/9/9/9/9/9/9/9 b - 1";
type _TestNoCheckNoMate = Expect<
  Equal<
    Solve<NoCheckSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    { status: "no-mate" }
  >
>;

// 3-g. 両ルールモード（無駄合: tsume は 1手詰、all-defenses は 3手詰）
type UselessInterposeSFEN = "3lkl3/9/3p1p3/9/4R4/9/9/9/9 b - 1";
type _TestUselessTsume = Expect<
  Equal<
    Solve<UselessInterposeSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<UselessInterposeSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;
type _TestUselessAllDef = Expect<
  Equal<
    Solve<UselessInterposeSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>,
    Solve<UselessInterposeSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "all-defenses" }>
  >
>;

// 3-h. 双玉・後手攻め
type DualKingSFEN = "4k4/9/4G4/9/9/9/9/9/4K4 b G 1";
type _TestDualKing = Expect<
  Equal<
    Solve<DualKingSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<DualKingSFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;
type WhiteMate3SFEN = "9/9/9/gp7/1p7/2L6/K1P6/PP7/9 w s 1";
type _TestWhiteAttacker = Expect<
  Equal<
    Solve<WhiteMate3SFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>,
    Solve<WhiteMate3SFEN, { algorithm: "iddfs"; maxDepth: 7; maxNodes: 500; rules: "tsume" }>
  >
>;

// 3-i. 玉方残り駒補完（SolvePosition: fillDefenderHand false vs true）
type InterposeRawPos = ParseSFEN<"3lkl3/3p1p3/3G1R3/9/9/9/9/9/9 b - 1">;
type _TestFillFalse = Expect<
  Equal<
    SolvePosition<
      InterposeRawPos,
      { algorithm: "pn"; fillDefenderHand: false; rules: "all-defenses"; maxDepth: 5 }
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
      { algorithm: "pn"; fillDefenderHand: true; rules: "all-defenses"; maxDepth: 5; maxNodes: 200 }
    > extends { status: "solved"; mateIn: infer M }
      ? M
      : never,
    3
  >
>;

// 3-j. 連続王手の千日手（no-mate）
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
    SolvePosition<PerpetualLoopPos, { algorithm: "pn"; maxDepth: 5; maxNodes: 200 }>,
    { status: "no-mate" }
  >
>;

// 3-k. 探索深さ不足・ノード予算不足・一部最短初手発見済みだが全最短初手未確定のときの厳格 node-limit
type _TestMaxDepth0 = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: "pn"; maxDepth: 0; maxNodes: 500 }>, { status: "depth-limit" }>
>;
type _TestMaxNodes0 = Expect<
  Equal<Solve<HeadGoldSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 0 }>, { status: "node-limit" }>
>;
type _TestDepthLimit = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "pn"; maxDepth: 1; maxNodes: 500 }>, { status: "depth-limit" }>
>;
type _TestNodeLimit = Expect<
  Equal<Solve<Mate3SFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 1 }>, { status: "node-limit" }>
>;
// MultiFirstSFEN は初手候補が複数あり、1 つ目の詰み初手は 2 ノード（ルート展開 1 + 初手 1）で証明されるが、
// 残りの初手検証を完了する前に maxNodes: 3 で枯渇するため、不完全な solved を返さず node-limit を返す！
type _TestPartialFirstMovesReturnsNodeLimit = Expect<
  Equal<
    Solve<MultiFirstSFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 3; rules: "all-defenses" }>,
    { status: "node-limit" }
  >
>;
// Mate3SFEN は深さ 1 の反証途中で予算が尽きた場合（maxNodes: 4）、最短性未確定のまま solved を返さない
type _TestUnverifiedShortestReturnsNodeLimit = Expect<
  Equal<
    Solve<Mate3SFEN, { algorithm: "pn"; maxDepth: 7; maxNodes: 4; rules: "tsume" }>,
    { status: "node-limit" }
  >
>;

// ===========================================================================
// 4. 内部エラー伝播（never を詰み・不詰・ノード制限へ変換しない）
// ===========================================================================
type _IE_AtkNever = Expect<
  Equal<
    DispatchPNAttackMoves<DummyPos, null, 1, readonly [], never>,
    { readonly kind: "internal-error"; readonly reason: "move-generation-failed" }
  >
>;
type _IE_DefNever = Expect<
  Equal<
    DispatchPNDefenseMoves<DummyPos, DummyMoveA, 2, readonly [], never>,
    { readonly kind: "internal-error"; readonly reason: "move-generation-failed" }
  >
>;
type _IE_HandleNever = Expect<
  Equal<
    HandlePNRootOutcome<false, never>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// ===========================================================================
// 5. 分離計測モード（RunPNWithStats）の結果一致・9 指標検証
// ===========================================================================
type HeadGoldPos = ParseSFEN<HeadGoldSFEN>;
type Mate3Pos = ParseSFEN<Mate3SFEN>;

type PN1Plain = RunPN<HeadGoldPos, 7, CreateBudget<500>, "tsume", false>;
type PN1Stats = RunPNWithStats<HeadGoldPos, 7, CreateBudget<500>, "tsume", false>;
type _TestStatsMatchPlain1 = Expect<Equal<PN1Stats["result"], PN1Plain>>;
type _TestStats1Iter = Expect<Equal<PN1Stats["stats"]["iterations"], 1>>;
type _TestStats1Proof = Expect<IsTrue<Gte<PN1Stats["stats"]["proofNodes"], 2>>>;
type _TestStats1Completion = Expect<IsTrue<Gt<PN1Stats["stats"]["completionNodes"], 0>>>;

type PN3Plain = RunPN<Mate3Pos, 7, CreateBudget<500>, "tsume", false>;
type PN3Stats = RunPNWithStats<Mate3Pos, 7, CreateBudget<500>, "tsume", false>;
type _TestStatsMatchPlain3 = Expect<Equal<PN3Stats["result"], PN3Plain>>;
type _TestStats3Iter = Expect<Equal<PN3Stats["stats"]["iterations"], 2>>;
type _TestStats3Depth = Expect<IsTrue<Gte<PN3Stats["stats"]["maxDepthReached"], 3>>>;
type _TestStats3Tree = Expect<IsTrue<Gt<PN3Stats["stats"]["maxTreeNodes"], 1>>>;
type _TestStats3MPN = Expect<IsTrue<Gt<PN3Stats["stats"]["mpnSelections"], 0>>>;
type _TestStats3Updates = Expect<IsTrue<Gt<PN3Stats["stats"]["pnUpdates"], 0>>>;
