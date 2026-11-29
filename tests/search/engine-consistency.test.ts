import type { ApplyMoves } from "../../src/notation/usi";
import type { Opponent } from "../../src/position/piece";
import type { CreatePosition, Move, Position } from "../../src/position/position";
import type { ApplyMove } from "../../src/rules/apply";
import type { IsInCheck } from "../../src/rules/check";
import type { GenerateLegalMoves } from "../../src/rules/legal";
import type { Solve, SolvePosition } from "../../src/search/solve";
import type { GenerateAttackMoves } from "../../src/tsume/attack-moves";
import type {
  GenerateDefenseMoves,
  GenerateDefenseMovesTuple,
} from "../../src/tsume/defense-moves";
import type { IsCheckmate } from "../../src/tsume/mate";
import type {
  FilterUselessInterpositions,
  IsUselessDropInterposition,
} from "../../src/tsume/useless-interposition";
import type {
  Equal,
  Expect,
  IsFalse,
  IsNonNever,
  IsTrue,
} from "../helpers";

// ============================================================
// ヘルパー: 通常の合法手生成から王手となる手だけを抽出した参照集合
// ============================================================
type FilterCheckingLegalMoves<P extends Position, M extends Move> = M extends Move
  ? ApplyMove<P, M> extends infer Next extends Position
    ? [Next] extends [never]
      ? never
      : IsInCheck<Next, Opponent<P["turn"]>> extends true
        ? M
        : never
    : never
  : never;

type ReferenceAttackMoves<P extends Position> = FilterCheckingLegalMoves<
  P,
  GenerateLegalMoves<P>
>;

// ============================================================
// 1. 整合性テスト: 王手生成 == 通常の合法手のうち王手となる手の集合
// ============================================================

// 1a. 片玉・駒打ち王手＋盤上王手（成り／不成含む）
type ConsistAtk1 = CreatePosition<
  { "5a": "wK"; "4c": "bB"; "6c": "bS" },
  { b: { G: 1; P: 1 } },
  "b"
>;
type _Consist_Atk1 = Expect<
  Equal<GenerateAttackMoves<ConsistAtk1>, ReferenceAttackMoves<ConsistAtk1>>
>;

// 1b. 開き王手・両王手を含む局面
type ConsistAtk2 = CreatePosition<
  { "5a": "wK"; "5c": "bS"; "5e": "bR"; "4b": "wP" },
  { b: { N: 1 } },
  "b"
>;
type _Consist_Atk2 = Expect<
  Equal<GenerateAttackMoves<ConsistAtk2>, ReferenceAttackMoves<ConsistAtk2>>
>;

// 1c. 双玉・攻め方自玉ピンを含む局面（ピン駒の王手が正しく除外されること）
type ConsistAtk3 = CreatePosition<
  { "5a": "wK"; "5i": "bK"; "5h": "bG"; "5e": "wR"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _Consist_Atk3 = Expect<
  Equal<GenerateAttackMoves<ConsistAtk3>, ReferenceAttackMoves<ConsistAtk3>>
>;

// 1d. 後手攻めの王手生成
type ConsistAtk4 = CreatePosition<
  { "5i": "bK"; "4g": "wB"; "5g": "wP" },
  { w: { G: 1; L: 1 } },
  "w"
>;
type _Consist_Atk4 = Expect<
  Equal<GenerateAttackMoves<ConsistAtk4>, ReferenceAttackMoves<ConsistAtk4>>
>;

// ============================================================
// 2. 整合性テスト: 玉方の合法応手生成 == 通常の合法手生成（王手局面）
// ============================================================

// 2a. 単一飛び駒王手（玉逃げ・捕獲・移動合・打ち合すべて混在）
type ConsistDef1 = CreatePosition<
  { "5a": "wK"; "4b": "wS"; "5e": "bR"; "6c": "wG" },
  { w: { P: 1; G: 1 } },
  "w"
>;
type _Consist_Def1 = Expect<
  Equal<GenerateDefenseMoves<ConsistDef1>, GenerateLegalMoves<ConsistDef1>>
>;

// 2b. 両王手（5e飛車と3c角の同時王手：玉移動のみが合法、6b金による移動合や打ち合は不可）
type ConsistDef2 = CreatePosition<
  { "5a": "wK"; "3c": "bB"; "5e": "bR"; "6b": "wG" },
  { w: { G: 1 } },
  "w"
>;
type _Consist_Def2 = Expect<
  Equal<GenerateDefenseMoves<ConsistDef2>, GenerateLegalMoves<ConsistDef2>>
>;

// 2c. 双玉で玉方の逆王手合駒や打ち歩詰め合駒を含む局面
type ConsistDef3 = CreatePosition<
  {
    "5a": "wK";
    "5e": "bR";
    "3c": "bK";
    "2c": "bL";
    "4c": "bL";
    "3b": "wG";
  },
  { w: { P: 1; B: 1 } },
  "w"
>;
type _Consist_Def3 = Expect<
  Equal<GenerateDefenseMoves<ConsistDef3>, GenerateLegalMoves<ConsistDef3>>
>;

// ============================================================
// 3. P2-4: 余詰・複数解答の判定範囲（最短複数初手 vs 途中手別解）
// ============================================================

// 3a. 複数の最短初手が存在する局面 → hasMultipleShortestFirstMoves: true
type MultiFirstSFEN = "3lkl3/9/5B3/9/9/9/9/9/9 b RG 1";
type AnsMultiFirst = Solve<MultiFirstSFEN>;
type _P2_4_MultiFirst = Expect<
  Equal<
    AnsMultiFirst extends {
      hasMultipleShortestFirstMoves: infer F;
      hasMultipleSolutions: infer S;
      firstMoves: infer FM;
    }
      ? [F, S, FM]
      : never,
    [true, true, ["G*5b", "R*5b"]]
  >
>;

// 3b. 初手は一意（S*2d）だが 3 手目に 2 通りの詰み（1f1e と 2f1e）が存在する局面
// → 判定範囲は最短初手レベルのため hasMultipleShortestFirstMoves: false
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type AnsMidAlt = Solve<Mate3SFEN>;
type _P2_4_MidAlt_Flag = Expect<
  Equal<
    AnsMidAlt extends {
      hasMultipleShortestFirstMoves: infer F;
      hasMultipleSolutions: infer S;
      firstMoves: infer FM;
    }
      ? [F, S, FM]
      : never,
    [false, false, ["S*2d"]]
  >
>;
// 実際に 3 手目が 1f1e・2f1e の双方で詰みになることを型レベルで実証
type _P2_4_MidAlt_Line1 = Expect<IsTrue<
  IsCheckmate<
    ApplyMoves<Mate3SFEN, ["S*2d", "1c1d", "1f1e"], { fillDefenderHand: true }>
  >
>>;
type _P2_4_MidAlt_Line2 = Expect<IsTrue<
  IsCheckmate<
    ApplyMoves<Mate3SFEN, ["S*2d", "1c1d", "2f1e"], { fillDefenderHand: true }>
  >
>>;

// ============================================================
// 4. P2-5: 無駄合判定の公開 API 違法手ガード・双玉逆王手
// ============================================================

// 公開 IsUselessDropInterposition は未所持駒や二歩の違法打ち合を false で拒否する
type CheckDropGuardPos = CreatePosition<
  {
    "5d": "wK";
    "4c": "wL";
    "5c": "wP";
    "6c": "wL";
    "4d": "wP";
    "6d": "wP";
    "4e": "wL";
    "6e": "wL";
    "3g": "bB";
    "5g": "bR";
  },
  { b: {}; w: { P: 1 } },
  "w"
>;
// 銀は未所持 → 違法打ち合なので false
type _P2_5_UnownedNotUseless = Expect<IsFalse<
  IsUselessDropInterposition<
    CheckDropGuardPos,
    { kind: "drop"; piece: "S"; to: "5e" }
  >
>>;
// 歩は 5c に既に後手未成歩があるため二歩（違法）→ false
type _P2_5_NifuNotUseless = Expect<IsFalse<
  IsUselessDropInterposition<
    CheckDropGuardPos,
    { kind: "drop"; piece: "P"; to: "5e" }
  >
>>;

// ============================================================
// 5. P2-6: 探索予算管理・深さ上限ちょうど・反復深化引き継ぎ・variations 枯渇
// ============================================================

type Mate1SFEN = "4k4/9/5B3/9/9/9/9/9/9 b G 1";
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

// 5a. 探索上限ちょうどで成立する詰み（1手・3手・5手）
type _P2_6_ExactDepth1 = Expect<
  Equal<Solve<Mate1SFEN, { maxDepth: 1 }>["status"], "solved">
>;
type _P2_6_ExactDepth3 = Expect<
  Equal<Solve<Mate3SFEN, { maxDepth: 3 }>["status"], "solved">
>;
type _P2_6_ExactDepth5 = Expect<
  Equal<Solve<Mate5SFEN, { maxDepth: 5 }>["status"], "solved">
>;

// 5b. 予算不足（ルートで1消費 → 玉方ノード入口で枯渇し合法応手生成前に即 node-limit、
//     さらに複数候補手の途中枯渇時に余詰なしと誤断定せず node-limit を返す）
// 候補王手が 5c5b+ / 5c5b の2手のみの1手詰（必要ノード数 = ルート1 + 2手分2 = 計3ノード）
type TwoCheckMate1SFEN = "3lkl3/3p5/4P4/4L4/9/9/9/9/9 b - 1";
type _P2_6_Budget0 = Expect<
  Equal<Solve<TwoCheckMate1SFEN, { maxNodes: 0 }>, { status: "node-limit" }>
>;
type _P2_6_Budget1 = Expect<
  Equal<Solve<TwoCheckMate1SFEN, { maxNodes: 1 }>, { status: "node-limit" }>
>;
// maxNodes: 2 は1手目(5c5b+)で詰み確認後に2手目(5c5b)入口で枯渇 → 余詰なしと誤断定せず node-limit
type _P2_6_Budget2MidRoot = Expect<
  Equal<Solve<TwoCheckMate1SFEN, { maxNodes: 2 }>, { status: "node-limit" }>
>;
type _P2_6_Budget3Exact = Expect<
  Equal<Solve<TwoCheckMate1SFEN, { maxNodes: 3 }>["status"], "solved">
>;

// 5c. 反復深化での予算引き継ぎ（深さ1で消費した残予算を深さ3へ引き継ぎ、不足時は node-limit）
// Mate3SFEN は深さ1のみなら maxDepth: 1, maxNodes: 4 で depth-limit まで到達するが、
// 深さ3へ引き継ぐと途中で予算が尽きて node-limit となる
type _P2_6_ID_Depth1Ok = Expect<
  Equal<Solve<Mate3SFEN, { maxDepth: 1; maxNodes: 4 }>, { status: "depth-limit" }>
>;
type _P2_6_ID_CarryOver = Expect<
  Equal<Solve<Mate3SFEN, { maxDepth: 3; maxNodes: 4 }>, { status: "node-limit" }>
>;

// 5d. variations: true で変化手順の取得途中に予算枯渇 → 部分欠落させず node-limit
type _P2_6_VarBudget = Expect<
  Equal<
    Solve<Mate5SFEN, { variations: true; maxNodes: 5 }>,
    { status: "node-limit" }
  >
>;

// ============================================================
// 6. 整合性テスト: Solve の解答手順を合法性検証付き ApplyMoves で最後まで再生し、
//    手数一致・最終局面の詰み条件（all-defenses / tsume）を完全検証
// ============================================================

type Ans1 = Solve<Mate1SFEN>;
type Ans3 = Solve<Mate3SFEN>;
type Ans5 = Solve<Mate5SFEN>;

// 6a. solution["length"] === mateIn
type _Len1 = Expect<Equal<Ans1["solution"]["length"], Ans1["mateIn"]>>;
type _Len3 = Expect<Equal<Ans3["solution"]["length"], Ans3["mateIn"]>>;
type _Len5 = Expect<Equal<Ans5["solution"]["length"], Ans5["mateIn"]>>;

// 6b. 合法性検証付き ApplyMoves で最後まで適用でき、最終局面で王手かつ通常合法手ゼロ
type Final1 = ApplyMoves<Mate1SFEN, Ans1["solution"], { fillDefenderHand: true }>;
type Final3 = ApplyMoves<Mate3SFEN, Ans3["solution"], { fillDefenderHand: true }>;
type Final5 = ApplyMoves<Mate5SFEN, Ans5["solution"], { fillDefenderHand: true }>;

type _Final1_NotNever = Expect<IsTrue<IsNonNever<Final1>>>;
type _Final1_Check = Expect<IsTrue<IsInCheck<Final1, Final1["turn"]>>>;
type _Final1_NoLegal = Expect<Equal<GenerateLegalMoves<Final1>, never>>;
type _Final3_NotNever = Expect<IsTrue<IsNonNever<Final3>>>;
type _Final3_Check = Expect<IsTrue<IsInCheck<Final3, Final3["turn"]>>>;
type _Final3_NoLegal = Expect<Equal<GenerateLegalMoves<Final3>, never>>;
type _Final5_NotNever = Expect<IsTrue<IsNonNever<Final5>>>;
type _Final5_Check = Expect<IsTrue<IsInCheck<Final5, Final5["turn"]>>>;
type _Final5_NoLegal = Expect<Equal<GenerateLegalMoves<Final5>, never>>;

// 6c. 無駄合が存在する局面での all-defenses と tsume の最終局面整合性
type UselessPos = CreatePosition<
  {
    "5d": "wK";
    "4c": "wL";
    "5c": "wP";
    "6c": "wL";
    "4d": "wP";
    "6d": "wP";
    "4e": "wL";
    "6e": "wL";
    "3g": "bB";
    "7e": "bG";
    "5f": "bN";
    "5g": "bR";
  },
  { b: {}; w: { S: 1 } },
  "b"
>;

type AnsAllDef = SolvePosition<UselessPos, { rules: "all-defenses" }>;
type FinalAllDef = ApplyMoves<
  UselessPos,
  AnsAllDef extends { solution: infer S extends readonly Move[] } ? S : never
>;
type _AllDef_Len = Expect<
  Equal<
    AnsAllDef extends { solution: infer S extends readonly Move[]; mateIn: infer M }
      ? [S["length"], M]
      : never,
    [3, 3]
  >
>;
// all-defenses の最終局面には通常の合法応手が 1 つも存在しない
type _AllDef_NotNever = Expect<IsTrue<IsNonNever<FinalAllDef>>>;
type _AllDef_Check = Expect<IsTrue<IsInCheck<FinalAllDef, FinalAllDef["turn"]>>>;
type _AllDef_NoLegal = Expect<Equal<GenerateLegalMoves<FinalAllDef>, never>>;

type AnsTsume = SolvePosition<UselessPos, { rules: "tsume" }>;
type FinalTsume = ApplyMoves<
  UselessPos,
  AnsTsume extends { solution: infer S extends readonly Move[] } ? S : never
>;
type _Tsume_Len = Expect<
  Equal<
    AnsTsume extends { solution: infer S extends readonly Move[]; mateIn: infer M }
      ? [S["length"], M]
      : never,
    [1, 1]
  >
>;
// tsume の最終局面では王手がかかっており、通常の合法応手（無駄合）は残るが、
// 無駄合判定基準で除外した後は 1 つも応手が残らない！
type _Tsume_NotNever = Expect<IsTrue<IsNonNever<FinalTsume>>>;
type _Tsume_Check = Expect<IsTrue<IsInCheck<FinalTsume, FinalTsume["turn"]>>>;
type _Tsume_HasRawUseless = Expect<IsFalse<
  Equal<GenerateLegalMoves<FinalTsume>, never>
>>;
type _Tsume_NoEffectiveDefense = Expect<
  Equal<
    FilterUselessInterpositions<
      FinalTsume,
      GenerateDefenseMovesTuple<FinalTsume>
    >,
    []
  >
>;
