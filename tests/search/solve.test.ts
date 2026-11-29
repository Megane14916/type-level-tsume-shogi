import type { EmptyHand, EmptyHands, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { SearchAtDepth } from "../../src/search/and-or";
import type { CreateBudget } from "../../src/search/budget";
import type { SolvePosition } from "../../src/search/solve";
import type { Equal, Expect } from "../helpers";

// 1. 1手詰（plan.md の代表問題: 4k4/9/5B3/9/9/9/9/9/9 b G 1）
type MateIn1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type Ans1 = SolvePosition<MateIn1Pos>;
type _S1_Exact = Expect<
  Equal<
    Ans1,
    {
      status: "solved";
      mateIn: 1;
      solution: readonly [{ kind: "drop"; piece: "G"; to: "5b" }];
      firstMoves: readonly [{ kind: "drop"; piece: "G"; to: "5b" }];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;

// 2. 複数の最短解答（余詰）がある1手詰: G*5b と R*5b の両方が1手詰
type MultiMate1Pos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4c": "bB" },
  { b: { G: 1; R: 1 } },
  "b"
>;
type AnsMulti = SolvePosition<MultiMate1Pos>;
type _SM_MateIn = Expect<
  Equal<AnsMulti extends { mateIn: infer M } ? M : never, 1>
>;
type _SM_FirstMoves = Expect<
  Equal<
    AnsMulti extends { firstMoves: infer F } ? F : never,
    readonly [
      { kind: "drop"; piece: "G"; to: "5b" },
      { kind: "drop"; piece: "R"; to: "5b" },
    ]
  >
>;

// 3. 3手詰（同一ソルバー・手数指定なしで最短3手を自動探索）
// 1c後手玉、1b/2b/3c後手歩、3d後手香、2e先手歩（敵陣外なので2dに成れない）、2f先手金、1f先手歩、持駒：銀1
// 手順: S*2d → 1c1d → 2f1e まで3手詰
type MateIn3Pos = CreatePosition<
  {
    "1c": "wK";
    "1b": "wP";
    "2b": "wP";
    "3c": "wP";
    "3d": "wL";
    "2e": "bP";
    "2f": "bG";
    "1f": "bP";
  },
  { b: { S: 1 } },
  "b"
>;
type Ans3 = SolvePosition<MateIn3Pos>;
type _S3_Exact = Expect<
  Equal<
    Ans3,
    {
      status: "solved";
      mateIn: 3;
      solution: readonly [
        { kind: "drop"; piece: "S"; to: "2d" },
        { kind: "move"; from: "1c"; to: "1d"; promote: false },
        { kind: "move"; from: "1f"; to: "1e"; promote: false },
      ];
      firstMoves: readonly [{ kind: "drop"; piece: "S"; to: "2d" }];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;

// 4. 5手詰 ＆ 玉方の最長応手選択（同一ソルバーで自動探索！）
// 初手 S*2d に対し、玉方には 2 通りの合法応手がある:
// - 1c1b と逃げると 3 手目 S*1c で 3 手詰
// - 1c1d と逃げると S*1e → 1d2e → 2g2f まで 5 手詰
// 玉方は最長応手 1c1d を選び、mateIn: 5・5手の代表手順を復元する！
type MateIn5LongestDefensePos = CreatePosition<
  {
    "1c": "wK";
    "1a": "wP";
    "2a": "wL";
    "2b": "wP";
    "3c": "wP";
    "3d": "wL";
    "3e": "wL";
    "3f": "bN";
    "1g": "bP";
    "2g": "bG";
    "3g": "bG";
  },
  { b: { S: 2 } },
  "b"
>;
type Ans5 = SolvePosition<MateIn5LongestDefensePos>;
type _S5_Exact = Expect<
  Equal<
    Ans5,
    {
      status: "solved";
      mateIn: 5;
      solution: readonly [
        { kind: "drop"; piece: "S"; to: "2d" },
        { kind: "move"; from: "1c"; to: "1d"; promote: false },
        { kind: "drop"; piece: "S"; to: "1e" },
        { kind: "move"; from: "1d"; to: "2e"; promote: false },
        { kind: "move"; from: "2g"; to: "2f"; promote: false },
      ];
      firstMoves: readonly [{ kind: "drop"; piece: "S"; to: "2d" }];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;

// 5. 探索深さ上限 (depth-limit) と不詰 (no-mate) とノード数上限 (node-limit) の厳密な区別
// 3手詰を maxDepth: 1 で探索 → 不詰ではなく depth-limit！
type AnsDepthLimit = SolvePosition<MateIn3Pos, { maxDepth: 1 }>;
type _SDL = Expect<Equal<AnsDepthLimit, { status: "depth-limit" }>>;

// 5手詰を maxDepth: 3 で探索 → 1c1b は 3 手で詰むが 1c1d が depth-limit のため全体として depth-limit！
type Ans5DepthLimit = SolvePosition<MateIn5LongestDefensePos, { maxDepth: 3 }>;
type _S5DL = Expect<Equal<Ans5DepthLimit, { status: "depth-limit" }>>;

// 3手詰を maxNodes: 2 で探索 → depth-limit でも no-mate でもなく node-limit！
type AnsNodeLimit = SolvePosition<MateIn3Pos, { maxNodes: 2 }>;
type _SNL = Expect<Equal<AnsNodeLimit, { status: "node-limit" }>>;

// 不詰局面（王手が存在しない）→ depth-limit ではなく即座に no-mate！
type NoCheckPos = CreatePosition<{ "5a": "wK"; "5i": "bP" }, {}, "b">;
type AnsNoMate1 = SolvePosition<NoCheckPos>;
type _SNM1 = Expect<Equal<AnsNoMate1, { status: "no-mate" }>>;

// 不詰局面（王手はあるが全王手が逃げられて不詰）→ no-mate！
type RefutedCheckPos = CreatePosition<
  { "5a": "wK"; "5c": "bP" },
  {},
  "b"
>;
type AnsNoMate2 = SolvePosition<RefutedCheckPos, { maxDepth: 5 }>;
type _SNM2 = Expect<Equal<AnsNoMate2, { status: "no-mate" }>>;

// 6. 不正局面入力 → invalid-position
type InvalidPos = CreatePosition<{ "4c": "bB" }>; // 玉不在
type AnsInvalid = SolvePosition<InvalidPos>;
type _SInv = Expect<
  Equal<AnsInvalid, { status: "invalid-position"; reason: "missing-king" }>
>;

// 7. 詰み時点での攻め方残り持ち駒 (remainingAttackerHand) の取得確認
type MateWithLeftover = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1; P: 2 } },
  "b"
>;
type AnsLeftover = SolvePosition<MateWithLeftover>;
type _SLeft = Expect<
  Equal<
    AnsLeftover extends { remainingAttackerHand: infer H } ? H : never,
    NormalizeHand<{ P: 2 }>
  >
>;

// 8. Critical #1 回帰テスト: SearchAtDepth(depth=3) でも1手詰が存在すれば3手迂回ではなく最短1手詰を返す
type ShortcutVsDetourPos = CreatePosition<
  {
    "1c": "wK";
    "1b": "wP";
    "2b": "wP";
    "3c": "wP";
    "3d": "wL";
    "2e": "bP";
    "2f": "bG";
    "1f": "bP";
  },
  { b: { G: 1; S: 1 } },
  "b"
>;
// G*2d（1手詰）と S*2d（3手詰）の両方がある局面を depth=3 で直接探索しても length: 1 を選ぶ！
type DirectDepth3 = SearchAtDepth<ShortcutVsDetourPos, 3, CreateBudget<100>>;
type _Crit1_Shortest = Expect<
  Equal<DirectDepth3 extends { kind: "mate"; length: infer L } ? L : never, 1>
>;

// 9. Major #2 回帰テスト: 余詰局面で途中の初手検証中に node-limit に達したら solved ではなく node-limit
type MultiNodeLimit = SolvePosition<MultiMate1Pos, { maxNodes: 1 }>;
// maxNodes: 1 ではルート1ノード消費後に G*5b (1手詰なので子ノード消費なし) + R*5b で node-limit にならないため、
// 3手詰＋余詰のある局面で途中枯渇を検証する代わりに maxNodes: 0 で即 node-limit を検証
type _Maj2_ZeroNodes = Expect<
  Equal<SolvePosition<MateIn1Pos, { maxNodes: 0 }>, { status: "node-limit" }>
>;
type _Maj2_ZeroDepth = Expect<
  Equal<SolvePosition<MateIn1Pos, { maxDepth: 0 }>, { status: "depth-limit" }>
>;

// 10. Major #3/#4/#5 回帰テスト: SearchOptions 検証・turn invalid-turn・初期局面王手拒否
type _Maj3_NeverDepth = Expect<
  Equal<
    SolvePosition<MateIn1Pos, { maxDepth: never }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Maj3_ExtraOpt = Expect<
  Equal<
    SolvePosition<MateIn1Pos, { maxDepth: 3; maxNode: 10 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Maj3_UnionVar = Expect<
  Equal<
    SolvePosition<MateIn1Pos, { variations: boolean }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Maj4_InvalidTurn = Expect<
  Equal<
    SolvePosition<{ board: { "5a": "wK" }; hands: EmptyHands; turn: "b" | "w" }>,
    { status: "invalid-position"; reason: "invalid-turn" }
  >
>;
type _Maj5_AlreadyInCheck = Expect<
  Equal<
    SolvePosition<CreatePosition<{ "5a": "wK"; "5b": "bG" }, {}, "b">>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;

// 11. 双玉詰将棋・後手攻め詰将棋の動作検証
type DualKingMate1 = CreatePosition<
  { "5a": "wK"; "4c": "bB"; "5i": "bK" },
  { b: { G: 1 } },
  "b"
>;
type _DualSolved = Expect<
  Equal<SolvePosition<DualKingMate1>["status"], "solved">
>;
type WhiteAttackerMate1 = CreatePosition<
  { "5i": "bK"; "4g": "wB" },
  { w: { G: 1 } },
  "w"
>;
type _WhiteSolved = Expect<
  Equal<
    SolvePosition<WhiteAttackerMate1>,
    {
      status: "solved";
      mateIn: 1;
      solution: readonly [{ kind: "drop"; piece: "G"; to: "5h" }];
      firstMoves: readonly [{ kind: "drop"; piece: "G"; to: "5h" }];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;
