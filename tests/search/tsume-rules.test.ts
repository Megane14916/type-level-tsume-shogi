import type { EmptyHand, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { SolvePosition } from "../../src/search/solve";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// 1. 玉方残り駒補完 (fillDefenderHand: true) 付き探索
type Mate1Basic = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type AnsFilled = SolvePosition<Mate1Basic, { fillDefenderHand: true }>;
type _FillSolved = Expect<Equal<AnsFilled["status"], "solved">>;
type _FillMateIn = Expect<
  Equal<AnsFilled extends { mateIn: infer M } ? M : never, 1>
>;

// 2. 無駄合除外 (rules: "tsume") vs 全応手探索 (rules: "all-defenses") の比較検証
// 5d玉・周囲封鎖（4c/6c/4e/6e後手香、5c/4d/6d後手歩）、3g先手角（5eに紐付け）、
// 5f先手桂が4d（敵陣外なので成れず両王手にならない）へ跳ねて5g先手飛の純粋な開き王手！
// 玉方は 5e / 5f へ歩合できるがいずれも無駄合（5g飛の直取りで持ち駒不使用即詰み）
// - rules: "tsume"        → 無駄合除外により 1 手詰 (mateIn: 1, 獲得駒 P: 1 のみ)
// - rules: "all-defenses" → 無駄合を探索するため 3 手詰 (mateIn: 3, 無駄合の歩も取って P: 2)
type UselessComparisonPos = CreatePosition<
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
type AnsTsumeMode = SolvePosition<UselessComparisonPos, { rules: "tsume" }>;
type AnsAllDefensesMode = SolvePosition<
  UselessComparisonPos,
  { rules: "all-defenses" }
>;
type _CmpTsumeMateIn = Expect<
  Equal<AnsTsumeMode extends { mateIn: infer M } ? M : never, 1>
>;
type _CmpTsumeHand = Expect<
  Equal<
    AnsTsumeMode extends { remainingAttackerHand: infer H } ? H : never,
    NormalizeHand<{ P: 1 }>
  >
>;
type _CmpAllMateIn = Expect<
  Equal<AnsAllDefensesMode extends { mateIn: infer M } ? M : never, 3>
>;
type _CmpAllHand = Expect<
  Equal<
    AnsAllDefensesMode extends { remainingAttackerHand: infer H } ? H : never,
    NormalizeHand<{ P: 1; S: 1 }>
  >
>;

// 3. 連続王手の千日手（循環経路を誤って詰みとせず no-mate とする）
// 1e玉・1d/2d後手歩・3e/3f/1g/2g後手香（下向き壁）・2f先手飛（敵陣外なので成れない）
// 2f1f(王手) → 1e2e → 1f2f(王手) → 2e1e で初期局面へ完全復帰する連続王手千日手ループのみ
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
type AnsPerpetual = SolvePosition<PerpetualLoopPos, { maxDepth: 5 }>;
type _PerpetualNoMate = Expect<Equal<AnsPerpetual, { status: "no-mate" }>>;

// 4. 余詰・駒余り・変化手順 (variations: true)
type MultiMate1Pos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4c": "bB" },
  { b: { G: 1; R: 1 } },
  "b"
>;
type AnsMultiVar = SolvePosition<MultiMate1Pos, { variations: true }>;
type _MultiHasMulti = Expect<IsTrue<
  AnsMultiVar extends { hasMultipleSolutions: infer M } ? M : never
>>;
type _MultiHasExtra = Expect<IsTrue<
  AnsMultiVar extends { hasExtraPieces: infer E } ? E : never
>>;
type _MultiSolutionsLen = Expect<
  Equal<
    AnsMultiVar extends { solutions: infer S extends readonly unknown[] }
      ? S["length"]
      : never,
    2
  >
>;

// 5手詰で variations: true を指定すると、1c1b（3手変化）と 1c1d（5手本手順）の両方が取得できる！
type MateIn5Pos = CreatePosition<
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
type Ans5Var = SolvePosition<MateIn5Pos, { variations: true }>;
type _Var5Count = Expect<
  Equal<
    Ans5Var extends { variations: infer V extends readonly unknown[] }
      ? V["length"]
      : never,
    2
  >
>;
type _Var5NoExtra = Expect<IsFalse<
  Ans5Var extends { hasExtraPieces: infer E } ? E : never
>>;
type _Var5Unique = Expect<IsFalse<
  Ans5Var extends { hasMultipleSolutions: infer M } ? M : never
>>;
type _Var5RemainingEmpty = Expect<
  Equal<
    Ans5Var extends { remainingAttackerHand: infer H } ? H : never,
    EmptyHand
  >
>;

// 5. 駒余りの存在のみを理由として不詰としない（詰み判定と作品完全性の分離）
type ExtraPieceMate = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1; S: 1 } },
  "b"
>;
type AnsExtra = SolvePosition<ExtraPieceMate>;
type _ExtraSolved = Expect<Equal<AnsExtra["status"], "solved">>;
type _ExtraFlag = Expect<IsTrue<
  AnsExtra extends { hasExtraPieces: infer E } ? E : never
>>;
type _ExtraHand = Expect<
  Equal<
    AnsExtra extends { remainingAttackerHand: infer H } ? H : never,
    NormalizeHand<{ S: 1 }>
  >
>;

// 6. Critical #1 回帰: variations: true かつタイトな maxNodes では部分欠落させず node-limit を返す
type _VarTightNodes = Expect<
  Equal<
    SolvePosition<MateIn5Pos, { variations: true; maxNodes: 3 }>,
    { status: "node-limit" }
  >
>;

// 7. fillDefenderHand: true で上限超過・後手攻め・実際に玉方へ合駒補完されるケース
type OverflowFillPos = CreatePosition<
  { "5a": "wK"; "1b": "bR"; "2b": "b+R" },
  { b: { R: 1 } },
  "b"
>;
type _FillOverflow = Expect<
  Equal<
    SolvePosition<OverflowFillPos, { fillDefenderHand: true }>,
    { status: "invalid-position"; reason: "piece-limit-exceeded" }
  >
>;
type WhiteFillMate1 = CreatePosition<
  { "5i": "bK"; "4g": "wB" },
  { w: { G: 1 } },
  "w"
>;
type _FillWhiteSolved = Expect<
  Equal<
    SolvePosition<WhiteFillMate1, { fillDefenderHand: true }>["status"],
    "solved"
  >
>;

// 8. SearchOptions の Phase 4 オプション異常系検証
type _OptBadRules = Expect<
  Equal<
    SolvePosition<Mate1Basic, { rules: "tsume" | "all-defenses" }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _OptBadFill = Expect<
  Equal<
    SolvePosition<Mate1Basic, { fillDefenderHand: boolean }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _OptNeverFill = Expect<
  Equal<
    SolvePosition<Mate1Basic, { fillDefenderHand: never }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
