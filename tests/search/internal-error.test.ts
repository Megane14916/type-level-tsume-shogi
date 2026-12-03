import type { EmptyHand } from "../../src/position/hand";
import type { CreatePosition, Move } from "../../src/position/position";
import type {
  AttackLoop,
  ClassifyLeafDefenseMoves,
  DefendLoop,
  DispatchAttackMoves,
  DispatchDefenseMoves,
  RootAttackLoop,
  RootDefendLoop,
} from "../../src/search/and-or";
import type { CreateBudget } from "../../src/search/budget";
import type { HandleSearchAtDepthResult } from "../../src/search/iterative-deepening";
import type { FormatSolveResultToUSI, Solve } from "../../src/search/solve";
import type {
  InternalErrorOutcome,
  SolvePositionResult,
  SolveResult,
} from "../../src/search/types";
import type { FilterUselessInterpositionsUnchecked } from "../../src/tsume/useless-interposition";
import type { Equal, Expect, ExpectExtends, IsTrue } from "../helpers";

// ============================================================
// P1: 探索中の指し手適用失敗を internal-error として扱い伝播させる
// ============================================================

type Budget5 = CreateBudget<5>;
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type InCheckDefPos = CreatePosition<
  { "5a": "wK"; "5b": "bG"; "4c": "bB" },
  {},
  "w"
>;

// 適用不能な手（持ち駒にない飛車打ち）
type ImpossibleDrop = { kind: "drop"; piece: "R"; to: "5b" };
// 正常な1手詰手
type WinningDrop = { kind: "drop"; piece: "G"; to: "5b" };

// 1. 攻め方（AttackLoop）での指し手適用失敗 → internal-error、予算を0にせず保持
type AtkFail = AttackLoop<
  Mate1Pos,
  1,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop]
>;
type _IE_AtkFail = Expect<
  Equal<
    AtkFail,
    {
      kind: "internal-error";
      reason: "move-application-failed";
      remainingBudget: Budget5;
    }
  >
>;

// 2. 玉方（DefendLoop）での指し手適用失敗 → no-mate ではなく internal-error、予算を保持
type DefFail = DefendLoop<
  InCheckDefPos,
  1,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop]
>;
type _IE_DefFail = Expect<
  Equal<
    DefFail,
    {
      kind: "internal-error";
      reason: "move-application-failed";
      remainingBudget: Budget5;
    }
  >
>;

// 3. RootDefendLoop での指し手適用失敗 → internal-error、予算を保持
type RootDefFail = RootDefendLoop<
  InCheckDefPos,
  WinningDrop,
  1,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop]
>;
type _IE_RootDefFail = Expect<
  Equal<
    RootDefFail,
    {
      kind: "internal-error";
      reason: "move-application-failed";
      remainingBudget: Budget5;
    }
  >
>;

// 4. RootAttackLoop で1手目が詰みを見つけた後、2手目が適用失敗 → BestMate を返さず internal-error
//    （内部エラーを含む枝を無視して最短詰み・完全性を誤って保証しないこと）
type RootAtkFailAfterMate = RootAttackLoop<
  Mate1Pos,
  1,
  Budget5,
  "tsume",
  false,
  readonly [Mate1Pos],
  readonly [WinningDrop, ImpossibleDrop]
>;
type _IE_RootAtkAfterMate = Expect<
  Equal<
    RootAtkFailAfterMate,
    {
      kind: "internal-error";
      reason: "move-application-failed";
      remainingBudget: CreateBudget<4>;
    }
  >
>;

// 5. AttackLoop でも既に BestMate がある状態で後続が適用失敗 → BestMate を返さず internal-error
type AtkFailWithBestMate = AttackLoop<
  Mate1Pos,
  3,
  Budget5,
  "tsume",
  readonly [Mate1Pos],
  readonly [ImpossibleDrop],
  {
    kind: "mate";
    length: 3;
    line: readonly [WinningDrop];
    remainingBudget: Budget5;
    remainingAttackerHand: Mate1Pos["hands"]["b"];
  }
>;
type _IE_AtkWithBestMate = Expect<
  Equal<
    AtkFailWithBestMate,
    {
      kind: "internal-error";
      reason: "move-application-failed";
      remainingBudget: Budget5;
    }
  >
>;

// 6. 反復深化（HandleSearchAtDepthResult）への伝播（no-mate / depth-limit / node-limit と区別）
type SampleInternalErr = {
  kind: "internal-error";
  reason: "move-application-failed";
  remainingBudget: Budget5;
};
type _IE_OutcomeAssignable = Expect<IsTrue<
  ExpectExtends<SampleInternalErr, InternalErrorOutcome>
>>;

type IDPropagated = HandleSearchAtDepthResult<
  Mate1Pos,
  5,
  "tsume",
  false,
  1,
  SampleInternalErr
>;
type _IE_IDPropagated = Expect<
  Equal<
    IDPropagated,
    {
      status: "internal-error";
      reason: "move-application-failed";
    }
  >
>;
type _IE_SolvePosResultAssignable = Expect<IsTrue<
  ExpectExtends<IDPropagated, SolvePositionResult>
>>;

// 7. 公開 Solve API 変換層（FormatSolveResultToUSI）への伝播と SolveResult 代入性
type USIPropagated = FormatSolveResultToUSI<IDPropagated>;
type _IE_USIPropagated = Expect<
  Equal<
    USIPropagated,
    {
      status: "internal-error";
      reason: "move-application-failed";
    }
  >
>;
type _IE_SolveResultAssignable = Expect<IsTrue<
  ExpectExtends<USIPropagated, SolveResult>
>>;

// 予期しない never が FormatSolveResultToUSI に渡された場合も internal-error となること
type _IE_USINeverGuard = Expect<
  Equal<
    FormatSolveResultToUSI<never>,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// FormatSolvedResult 内で Gte<firstMoves["length"], 2> が never になる異常入力も internal-error となること
type _IE_WideFirstMovesGuard = Expect<
  Equal<
    HandleSearchAtDepthResult<
      Mate1Pos,
      5,
      "tsume",
      false,
      1,
      {
        kind: "mate";
        length: 1;
        line: readonly [WinningDrop];
        firstMoves: readonly Move[];
        solutions: readonly [];
        variations: readonly [];
        remainingBudget: Budget5;
        remainingAttackerHand: EmptyHand;
      }
    >,
    { status: "internal-error"; reason: "unexpected-search-state" }
  >
>;

// 9. Phase 6-A Section 2 回帰: 合法手生成の失敗（never）と空タプル（[]）の厳密な区別
type _IE_GenFail_Leaf = Expect<
  Equal<ClassifyLeafDefenseMoves<InCheckDefPos, "tsume", never>, "error">
>;
type _IE_GenEmpty_Leaf = Expect<
  Equal<ClassifyLeafDefenseMoves<InCheckDefPos, "tsume", readonly []>, "mate">
>;
type _IE_GenFail_Atk = Expect<
  Equal<
    DispatchAttackMoves<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      readonly [],
      never
    >,
    {
      kind: "internal-error";
      reason: "move-generation-failed";
      remainingBudget: Budget5;
    }
  >
>;
type _IE_GenEmpty_Atk = Expect<
  Equal<
    DispatchAttackMoves<
      Mate1Pos,
      1,
      Budget5,
      "tsume",
      readonly [],
      readonly []
    >,
    { kind: "no-mate"; remainingBudget: Budget5 }
  >
>;
type _IE_GenFail_Def = Expect<
  Equal<
    DispatchDefenseMoves<
      InCheckDefPos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      never
    >,
    {
      kind: "internal-error";
      reason: "move-generation-failed";
      remainingBudget: Budget5;
    }
  >
>;
type _IE_GenEmpty_Def = Expect<
  Equal<
    DispatchDefenseMoves<
      InCheckDefPos,
      1,
      Budget5,
      "tsume",
      readonly [Mate1Pos],
      readonly []
    >,
    {
      kind: "mate";
      length: 0;
      line: readonly [];
      remainingBudget: Budget5;
      remainingAttackerHand: EmptyHand;
    }
  >
>;
type _IE_FilterNever = Expect<
  Equal<FilterUselessInterpositionsUnchecked<InCheckDefPos, never>, never>
>;
type _IE_GenFail_Propagate = Expect<
  Equal<
    FormatSolveResultToUSI<
      HandleSearchAtDepthResult<
        Mate1Pos,
        5,
        "tsume",
        false,
        1,
        {
          kind: "internal-error";
          reason: "move-generation-failed";
          remainingBudget: Budget5;
        }
      >
    >,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;

// 10. 正常な詰将棋（1手詰・3手詰・5手詰）の探索結果が変わらないことの確認
type _IE_Normal1 = Expect<
  Equal<Solve<"4k4/9/5B3/9/9/9/9/9/9 b G 1">["status"], "solved">
>;
type _IE_Normal3 = Expect<
  Equal<Solve<"9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1">["status"], "solved">
>;
type _IE_Normal5 = Expect<
  Equal<Solve<"7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1">["status"], "solved">
>;
