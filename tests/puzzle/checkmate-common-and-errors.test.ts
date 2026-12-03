import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";
import type { ParseSFEN, ResolvePosition } from "../../src/notation/sfen";
import type { BoardMove, DropMove, Move } from "../../src/position/position";
import type {
  AssertionOf,
  AssertPuzzle,
  CheckPuzzle,
  Expect as PuzzleExpect,
  ValidateLine,
} from "../../src/puzzle";
import type { FinalizeCheckPuzzleWithCheckmateOutcome } from "../../src/puzzle/check-puzzle";
import type { DispatchTransitionWithCheckmateOutcome } from "../../src/puzzle/transition";
import type {
  DispatchValidateStepOutcome,
  FinalizeValidateLineWithCheckmateOutcome,
} from "../../src/puzzle/validate-line";
import type { ClassifyLeafDefenseMoves } from "../../src/search/and-or";
import type { Solve } from "../../src/search/solve";
import type {
  EffectiveDefenseMovesForRulesUnchecked,
  EvaluateCheckmateFromFilteredUnchecked,
  EvaluateCheckmateInCheckFromRawUnchecked,
  EvaluateCheckmateUnchecked,
  IsCheckmate,
} from "../../src/tsume/mate";
import type {
  Answer as Mate1Ans,
  Problem as Mate1Prob,
} from "../../examples/interactive/mate-in-1";
import type {
  Answer as Mate3Ans,
  Problem as Mate3Prob,
} from "../../examples/interactive/mate-in-3";
import type {
  Answer as Mate5Ans,
  Problem as Mate5Prob,
} from "../../examples/interactive/mate-in-5";

// ===========================================================================
// 1. 共通詰み判定（src/tsume/mate.ts）の基本3ケース：詰み・未詰み・非王手
// ===========================================================================

// 1-a. 正常な詰み局面（5a=v玉, 5b=金, 5c=金, 後手番）
type MatePos = ParseSFEN<"4k4/4G4/4G4/9/9/9/9/9/9 w - 1">;
type _TestMateTsume = Expect<
  Equal<EvaluateCheckmateUnchecked<MatePos, "tsume">, { status: "checkmate" }>
>;
type _TestMateAllDef = Expect<
  Equal<EvaluateCheckmateUnchecked<MatePos, "all-defenses">, { status: "checkmate" }>
>;
type _TestIsCheckmateCompat = Expect<IsTrue<IsCheckmate<MatePos>>>;

// 1-b. 正常な未詰み局面（王手だが逃げ道あり：5a=v玉, 5b=金 支えなし → 5a5b で取れる）
type NotMateInCheckPos = ParseSFEN<"4k4/4G4/9/9/9/9/9/9/9 w - 1">;
type _TestNotMateTsume = Expect<
  Equal<EvaluateCheckmateUnchecked<NotMateInCheckPos, "tsume">, { status: "not-checkmate" }>
>;
type _TestNotMateAllDef = Expect<
  Equal<
    EvaluateCheckmateUnchecked<NotMateInCheckPos, "all-defenses">,
    { status: "not-checkmate" }
  >
>;
type _TestIsCheckmateNotMate = Expect<IsFalse<IsCheckmate<NotMateInCheckPos>>>;

// 1-c. 王手されていない局面（合法応手がそもそも王手回避ではないため絶対に詰みと判定しない）
type NotInCheckPos = ParseSFEN<"4k4/9/4G4/9/9/9/9/9/9 w - 1">;
type _TestNotInCheckTsume = Expect<
  Equal<EvaluateCheckmateUnchecked<NotInCheckPos, "tsume">, { status: "not-checkmate" }>
>;
type _TestNotInCheckAllDef = Expect<
  Equal<EvaluateCheckmateUnchecked<NotInCheckPos, "all-defenses">, { status: "not-checkmate" }>
>;
type _TestIsCheckmateNotInCheck = Expect<IsFalse<IsCheckmate<NotInCheckPos>>>;

// ===========================================================================
// 2. all-defenses と tsume で詰み判定が異なる無駄合局面 ＋ 探索エンジンとの一致
// ===========================================================================

// 3lkl3/3p1p3/5G3/9/4R4/9/9/9/9 w p 1：
// 5a=v玉 が 5e=飛 の王手を受け、6a/4a=v香, 6b/4b=v歩 で逃げ道なし。4c=金 が 5b を支える。後手持駒は歩1枚。
// - all-defenses: P*5b / P*5c / P*5d の合駒があるため未詰み（not-checkmate）
// - tsume: すべての合駒が同飛成（4c金支え）で即詰みの無駄合として除外されるため詰み（checkmate）
type UselessOnlyPos = ParseSFEN<"3lkl3/3p1p3/5G3/9/4R4/9/9/9/9 w p 1">;

type _TestUselessCheckmateTsume = Expect<
  Equal<EvaluateCheckmateUnchecked<UselessOnlyPos, "tsume">, { status: "checkmate" }>
>;
type _TestUselessNotCheckmateAllDef = Expect<
  Equal<EvaluateCheckmateUnchecked<UselessOnlyPos, "all-defenses">, { status: "not-checkmate" }>
>;
type _TestUselessEffMovesTsume = Expect<
  Equal<EffectiveDefenseMovesForRulesUnchecked<UselessOnlyPos, "tsume">, []>
>;
type _TestUselessEffMovesAllDefNonEmpty = Expect<
  IsFalse<
    Equal<EffectiveDefenseMovesForRulesUnchecked<UselessOnlyPos, "all-defenses">, []>
  >
>;

// 探索エンジン（Solve）と対話型検証器（CheckPuzzle）の判定一致を両ルールモードで確認
type UselessInitSFEN = "3lkl3/3p1p3/5G3/9/5R3/9/9/9/9 b p 1";
type UselessInitDiagram = `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  金  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  飛  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：なし
 後手持駒：歩
 手番：先手
`;
type Useless1MoveAns = [
  `
 一   ・  ・  ・ v香 v玉 v香  ・  ・  ・
 二   ・  ・  ・ v歩  ・ v歩  ・  ・  ・
 三   ・  ・  ・  ・  ・  金  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];

// rules: "tsume" → 探索エンジンは 1手詰（solved, mateIn: 1）、対話型検証器も checkmate（valid: true）
type SolveUselessTsume = Solve<
  UselessInitSFEN,
  { rules: "tsume"; maxDepth: 1; fillDefenderHand: false }
>;
type PuzzleUselessTsume = CheckPuzzle<
  UselessInitDiagram,
  Useless1MoveAns,
  { rules: "tsume" }
>;
type _TestSyncTsumeSolve = Expect<
  Equal<
    SolveUselessTsume extends { status: "solved"; mateIn: infer M } ? M : never,
    1
  >
>;
type _TestSyncTsumePuzzle = Expect<
  Equal<
    PuzzleUselessTsume extends { valid: true; status: infer S } ? S : never,
    "checkmate"
  >
>;

// rules: "all-defenses" → 探索エンジンは 1手では詰まず depth-limit、対話型検証器も not-checkmate
type SolveUselessAllDef1 = Solve<
  UselessInitSFEN,
  { rules: "all-defenses"; maxDepth: 1; fillDefenderHand: false }
>;
type PuzzleUselessAllDef = CheckPuzzle<
  UselessInitDiagram,
  Useless1MoveAns,
  { rules: "all-defenses" }
>;
type _TestSyncAllDefSolve = Expect<
  Equal<SolveUselessAllDef1["status"], "depth-limit">
>;
type _TestSyncAllDefPuzzle = Expect<
  Equal<
    PuzzleUselessAllDef extends { valid: false; status: "invalid"; reason: infer R }
      ? R
      : never,
    "not-checkmate"
  >
>;

// ===========================================================================
// 3. 内部エラー（never / 非タプル）と空タプル（詰み）・未詰みの厳密区別
// ===========================================================================

// 3-a. 合法応手生成が never を返した場合 → move-generation-failed（空タプルと混同しない）
type _TestRawNeverTsume = Expect<
  Equal<
    EvaluateCheckmateInCheckFromRawUnchecked<MatePos, "tsume", never>,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;
type _TestRawNeverAllDef = Expect<
  Equal<
    EvaluateCheckmateInCheckFromRawUnchecked<MatePos, "all-defenses", never>,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;
type _TestRawEmptyIsCheckmate = Expect<
  Equal<
    EvaluateCheckmateInCheckFromRawUnchecked<MatePos, "tsume", readonly []>,
    { status: "checkmate" }
  >
>;
type _TestRawWideArrayIsError = Expect<
  Equal<
    EvaluateCheckmateInCheckFromRawUnchecked<MatePos, "all-defenses", readonly Move[]>,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;

// 盤上応手先頭時の早期終了（BoardMove なら無駄合フィルタを呼ばず not-checkmate）
type SampleBoardMove = { kind: "move"; from: "5a"; to: "4a"; promote: false } & BoardMove;
type _TestBoardMoveEarlyExit = Expect<
  Equal<
    EvaluateCheckmateInCheckFromRawUnchecked<
      NotMateInCheckPos,
      "tsume",
      readonly [SampleBoardMove]
    >,
    { status: "not-checkmate" }
  >
>;

// 探索エンジンの ClassifyLeafDefenseMoves も共通コアと完全一致
type _TestLeafNeverIsError = Expect<
  Equal<ClassifyLeafDefenseMoves<MatePos, "tsume", never>, "error">
>;
type _TestLeafEmptyIsMate = Expect<
  Equal<ClassifyLeafDefenseMoves<MatePos, "tsume", readonly []>, "mate">
>;
type _TestLeafBoardMoveIsHasDefense = Expect<
  Equal<
    ClassifyLeafDefenseMoves<NotMateInCheckPos, "tsume", readonly [SampleBoardMove]>,
    "has-defense"
  >
>;

// 3-b. 無駄合フィルタリングが内部的に失敗した場合（never / 非タプル）
type _TestFilterNeverError = Expect<
  Equal<
    EvaluateCheckmateFromFilteredUnchecked<never>,
    { status: "internal-error"; reason: "useless-interposition-filter-failed" }
  >
>;
type _TestFilterWideArrayError = Expect<
  Equal<
    EvaluateCheckmateFromFilteredUnchecked<readonly Move[]>,
    { status: "internal-error"; reason: "useless-interposition-filter-failed" }
  >
>;
type _TestFilterEmptyIsCheckmate = Expect<
  Equal<EvaluateCheckmateFromFilteredUnchecked<readonly []>, { status: "checkmate" }>
>;
type SampleDropMove = { kind: "drop"; piece: "P"; to: "5b" } & DropMove;
type _TestFilterNonEmptyIsNotCheckmate = Expect<
  Equal<
    EvaluateCheckmateFromFilteredUnchecked<readonly [SampleDropMove]>,
    { status: "not-checkmate" }
  >
>;

// 3-c. EvaluateCheckmateUnchecked 自体への never / 不正ルール渡し
type _TestEvalNeverPos = Expect<
  Equal<
    EvaluateCheckmateUnchecked<never, "tsume">,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;
type _TestEvalNeverRules = Expect<
  Equal<
    EvaluateCheckmateUnchecked<MatePos, never>,
    { status: "internal-error"; reason: "move-generation-failed" }
  >
>;

// ===========================================================================
// 4. 内部エラーの対話型検証器全体（Transition / ValidateLine / CheckPuzzle）への伝播
// ===========================================================================

type InitPosSample = ResolvePosition<"4k4/9/4G4/9/9/9/9/9/9 b G 1", { fillDefenderHand: true }>;

// 4-a. ValidateTransition での内部エラー伝播（move-generation-failed / useless-interposition-filter-failed / never）
type TrErrMoveGen = DispatchTransitionWithCheckmateOutcome<
  { status: "internal-error"; reason: "move-generation-failed" },
  MatePos,
  Mate1Ans[0],
  "b",
  "tsume",
  2
>;
type _TestTrErrMoveGen = Expect<
  Equal<
    TrErrMoveGen extends {
      ok: false;
      status: infer S;
      ply: infer P;
      reason: infer R;
      internalReason: infer IR;
    }
      ? [S, P, R, IR]
      : never,
    ["internal-error", 2, "internal-error", "move-generation-failed"]
  >
>;

type TrErrFilter = DispatchTransitionWithCheckmateOutcome<
  { status: "internal-error"; reason: "useless-interposition-filter-failed" },
  MatePos,
  Mate1Ans[0],
  "b",
  "tsume",
  2
>;
type _TestTrErrFilter = Expect<
  Equal<
    TrErrFilter extends {
      ok: false;
      status: infer S;
      reason: infer R;
      internalReason: infer IR;
    }
      ? [S, R, IR]
      : never,
    ["internal-error", "internal-error", "useless-interposition-filter-failed"]
  >
>;

type TrErrNever = DispatchTransitionWithCheckmateOutcome<
  never,
  MatePos,
  Mate1Ans[0],
  "b",
  "tsume",
  2
>;
type _TestTrErrNever = Expect<
  Equal<
    TrErrNever extends { ok: false; status: infer S; reason: infer R } ? [S, R] : never,
    ["internal-error", "internal-error"]
  >
>;

// 4-b. 途中ステップで内部エラー発生時、残り手順（"GARBAGE_NEVER_EVALUATED"）へ継続せず即停止・伝播する
type LoopHaltedOnInternalError = DispatchValidateStepOutcome<
  TrErrMoveGen,
  readonly ["GARBAGE_SHOULD_NOT_BE_REACHED"],
  "b",
  "tsume",
  2,
  InitPosSample,
  readonly ["G*5b"],
  readonly [MatePos]
>;
type _TestLoopHaltedStatus = Expect<
  Equal<
    LoopHaltedOnInternalError extends {
      ok: false;
      error: {
        valid: false;
        status: infer S;
        ply: infer P;
        reason: infer R;
        internalReason: infer IR;
        moves: infer Ms;
      };
    }
      ? [S, P, R, IR, Ms]
      : never,
    ["internal-error", 2, "internal-error", "move-generation-failed", readonly ["G*5b"]]
  >
>;

// 4-c. ValidateLine 最終局面の詰み判定内部エラーは in-progress ではなく status: "internal-error" になる
type LineErrMoveGen = FinalizeValidateLineWithCheckmateOutcome<
  { status: "internal-error"; reason: "move-generation-failed" },
  readonly ["G*5b"],
  readonly [MatePos],
  InitPosSample,
  MatePos,
  "b"
>;
type _TestLineErrMoveGen = Expect<
  Equal<
    LineErrMoveGen extends {
      valid: false;
      status: infer S;
      ply: infer P;
      reason: infer R;
      internalReason: infer IR;
    }
      ? [S, P, R, IR]
      : never,
    ["internal-error", 1, "internal-error", "move-generation-failed"]
  >
>;

type LineErrFilter = FinalizeValidateLineWithCheckmateOutcome<
  { status: "internal-error"; reason: "useless-interposition-filter-failed" },
  readonly ["G*5b"],
  readonly [MatePos],
  InitPosSample,
  MatePos,
  "b"
>;
type _TestLineErrFilter = Expect<
  Equal<
    LineErrFilter extends { valid: false; status: infer S; internalReason: infer IR }
      ? [S, IR]
      : never,
    ["internal-error", "useless-interposition-filter-failed"]
  >
>;

type LineErrNever = FinalizeValidateLineWithCheckmateOutcome<
  never,
  readonly ["G*5b"],
  readonly [MatePos],
  InitPosSample,
  MatePos,
  "b"
>;
type _TestLineErrNever = Expect<Equal<LineErrNever["status"], "internal-error">>;

// 4-d. CheckPuzzle 最終局面の詰み判定内部エラーは not-checkmate（誤答）ではなく status: "internal-error" になる
type PuzzleErrMoveGen = FinalizeCheckPuzzleWithCheckmateOutcome<
  { status: "internal-error"; reason: "move-generation-failed" },
  InitPosSample,
  MatePos,
  readonly [MatePos],
  readonly ["G*5b"],
  "b",
  "tsume"
>;
type _TestPuzzleErrMoveGen = Expect<
  Equal<
    PuzzleErrMoveGen extends {
      valid: false;
      status: infer S;
      ply: infer P;
      reason: infer R;
      internalReason: infer IR;
    }
      ? [S, P, R, IR]
      : never,
    ["internal-error", 1, "internal-error", "move-generation-failed"]
  >
>;

type PuzzleErrFilter = FinalizeCheckPuzzleWithCheckmateOutcome<
  { status: "internal-error"; reason: "useless-interposition-filter-failed" },
  InitPosSample,
  MatePos,
  readonly [MatePos],
  readonly ["G*5b"],
  "b",
  "tsume"
>;
type _TestPuzzleErrFilter = Expect<
  Equal<
    PuzzleErrFilter extends { valid: false; status: infer S; internalReason: infer IR }
      ? [S, IR]
      : never,
    ["internal-error", "useless-interposition-filter-failed"]
  >
>;

type PuzzleErrNever = FinalizeCheckPuzzleWithCheckmateOutcome<
  never,
  InitPosSample,
  MatePos,
  readonly [MatePos],
  readonly ["G*5b"],
  "b",
  "tsume"
>;
type _TestPuzzleErrNever = Expect<Equal<PuzzleErrNever["status"], "internal-error">>;

// ===========================================================================
// 5. 内部エラーに対して AssertionOf + AssertPuzzle / Expect で実際に型エラーが発生する
// ===========================================================================

type _TestAssertMsgMoveGen = Expect<
  Equal<
    AssertionOf<PuzzleErrMoveGen>,
    "1手目：内部エラー：玉方の合法応手生成に失敗したため詰みを判定できませんでした"
  >
>;
type _TestAssertMsgFilter = Expect<
  Equal<
    AssertionOf<PuzzleErrFilter>,
    "1手目：内部エラー：無駄合判定のフィルタリングに失敗したため詰みを判定できませんでした"
  >
>;

// @ts-expect-error 応手生成失敗の内部エラーで実際に TS2344 型エラーが発生する
type _ErrAssertMoveGen = AssertPuzzle<AssertionOf<PuzzleErrMoveGen>>;

// @ts-expect-error 無駄合フィルタ失敗の内部エラーで実際に TS2344 型エラーが発生する
type _ErrAssertFilter = AssertPuzzle<AssertionOf<PuzzleErrFilter>>;

// @ts-expect-error ValidateLine 側の内部エラーでも未完扱いにならず実際に TS2344 型エラーが発生する
type _ErrAssertLineInternal = PuzzleExpect<AssertionOf<LineErrMoveGen>>;

// @ts-expect-error 途中ステップで停止した内部エラー結果でも実際に TS2344 型エラーが発生する
type _ErrAssertLoopInternal = AssertPuzzle<AssertionOf<LoopHaltedOnInternalError["error"]>>;

// ===========================================================================
// 6. 既存 1手詰・3手詰・5手詰サンプルの正常動作確認
// ===========================================================================

type _TestSampleMate1 = Expect<Equal<CheckPuzzle<Mate1Prob, Mate1Ans>["status"], "checkmate">>;
type _TestSampleMate3 = Expect<Equal<CheckPuzzle<Mate3Prob, Mate3Ans>["status"], "checkmate">>;
type _TestSampleMate5 = Expect<Equal<CheckPuzzle<Mate5Prob, Mate5Ans>["status"], "checkmate">>;
type _TestSampleLine3 = Expect<Equal<ValidateLine<Mate3Prob, Mate3Ans>["status"], "checkmate">>;
