import type { EmptyHand, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { Solve } from "../../src/search/solve";
import type { SolveResult } from "../../src/search/types";
import type { Equal, Expect, ExpectTrue } from "../helpers";

// 1. docs/plan.md Section 4.1 の代表1手詰 SFEN を Solve で直接解く
type AnsMate1 = Solve<"4k4/9/5B3/9/9/9/9/9/9 b G 1">;
type _Solve_Mate1 = Expect<
  Equal<
    AnsMate1,
    {
      status: "solved";
      mateIn: 1;
      solution: ["G*5b"];
      firstMoves: ["G*5b"];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;

// 2. 3手詰 SFEN（デフォルトの詰将棋残り駒補完あり・手数指定なし）
type Mate3SFEN = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type AnsMate3 = Solve<Mate3SFEN>;
type _Solve_Mate3 = Expect<
  Equal<
    AnsMate3,
    {
      status: "solved";
      mateIn: 3;
      solution: ["S*2d", "1c1d", "1f1e"];
      firstMoves: ["S*2d"];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;

// 3. 5手詰 SFEN + 変化手順（variations: true）を USI 形式で取得
type Mate5SFEN = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";
type AnsMate5Var = Solve<Mate5SFEN, { variations: true }>;
type _Solve_Mate5_Status = Expect<
  Equal<
    AnsMate5Var extends {
      status: infer S;
      mateIn: infer M;
      solution: infer Sol;
      firstMoves: infer FM;
    }
      ? [S, M, Sol, FM]
      : never,
    [
      "solved",
      5,
      ["S*2d", "1c1d", "S*1e", "1d2e", "2g2f"],
      ["S*2d"],
    ]
  >
>;
type _Solve_Mate5_Vars = Expect<
  Equal<
    AnsMate5Var extends { variations: infer V } ? V : never,
    [
      {
        reply: "1c1b";
        mateIn: 3;
        line: ["S*2d", "1c1b", "S*1c"];
        remainingAttackerHand: EmptyHand;
      },
      {
        reply: "1c1d";
        mateIn: 5;
        line: ["S*2d", "1c1d", "S*1e", "1d2e", "2g2f"];
        remainingAttackerHand: EmptyHand;
      },
    ]
  >
>;

// 4. SFEN 入力時の fillDefenderHand デフォルト（true）と明示的 false の違い
// 5a後手玉、4a/6a後手香、4b/6b後手歩、4e先手飛、先手持駒なし:
// - fillDefenderHand: false なら玉方に合駒がなく 4e5e で1手詰
// - デフォルト（fillDefenderHand: true）なら玉方が残り駒で合駒できるため1手詰にならない
type InterposeSFEN = "3lkl3/3p1p3/9/9/5R3/9/9/9/9 b - 1";
type _Solve_NoFill_Mate1 = Expect<
  Equal<
    Solve<InterposeSFEN, { maxDepth: 1; fillDefenderHand: false }>,
    {
      status: "solved";
      mateIn: 1;
      solution: ["4e5e"];
      firstMoves: ["4e5e"];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;
type _Solve_DefaultFill_NotMate1 = Expect<
  Equal<Solve<InterposeSFEN, { maxDepth: 1 }>, { status: "depth-limit" }>
>;

// 5. 駒余り・余詰のある SFEN
type ExtraMultiSFEN = "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1";
type AnsExtraMulti = Solve<ExtraMultiSFEN, { variations: true }>;
type _Solve_ExtraMulti = Expect<
  Equal<
    AnsExtraMulti extends {
      status: "solved";
      mateIn: 1;
      firstMoves: infer FM;
      hasExtraPieces: infer E;
      hasMultipleSolutions: infer M;
      remainingAttackerHand: infer H;
    }
      ? [FM, E, M, H]
      : never,
    [["G*5b", "R*5b"], true, true, NormalizeHand<{ R: 1; P: 1 }>]
  >
>;

// 6. Position 入力も Solve で直接受け取り USI で出力できること
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _Solve_PositionInput = Expect<Equal<Solve<Mate1Pos>, AnsMate1>>;

// 7. no-mate / depth-limit / node-limit / invalid-position の区別
type _Solve_NoMate = Expect<
  Equal<Solve<"4k4/9/9/9/9/9/9/9/4P4 b - 1">, { status: "no-mate" }>
>;
type _Solve_DepthLimit = Expect<
  Equal<Solve<Mate3SFEN, { maxDepth: 1 }>, { status: "depth-limit" }>
>;
type _Solve_NodeLimit = Expect<
  Equal<Solve<Mate3SFEN, { maxNodes: 1 }>, { status: "node-limit" }>
>;
type _Solve_InvalidSFEN = Expect<
  Equal<
    Solve<"not-a-valid-sfen">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Solve_InvalidBoardSFEN = Expect<
  Equal<
    Solve<"4k3/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Solve_MissingKingSFEN = Expect<
  Equal<
    Solve<"9/9/5B3/9/9/9/9/9/9 b G 1">,
    { status: "invalid-position"; reason: "missing-king" }
  >
>;
type _Solve_UnionInput = Expect<
  Equal<
    Solve<"4k4/9/5B3/9/9/9/9/9/9 b G 1" | Mate3SFEN>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Solve_NeverInput = Expect<
  Equal<Solve<never>, { status: "invalid-position"; reason: "invalid-position" }>
>;
type _Solve_BadOption = Expect<
  Equal<
    Solve<"4k4/9/5B3/9/9/9/9/9/9 b G 1", { maxDepth: -1 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;

// 8. 追加網羅テスト: fillDefenderHand の undefined / Position デフォルト・variations.solutions・後手攻め・既王手・SolveResult 代入性
type _Solve_SFEN_UndefinedFill = Expect<
  Equal<
    Solve<InterposeSFEN, { maxDepth: 1; fillDefenderHand: undefined }>,
    { status: "depth-limit" }
  >
>;
type InterposePos = CreatePosition<
  {
    "4a": "wL";
    "5a": "wK";
    "6a": "wL";
    "4b": "wP";
    "6b": "wP";
    "4e": "bR";
  },
  {},
  "b"
>;
type _Solve_Pos_DefaultNoFill = Expect<
  Equal<
    Solve<InterposePos, { maxDepth: 1 }> extends {
      status: "solved";
      solution: infer S;
    }
      ? S
      : never,
    ["4e5e"]
  >
>;
type _Solve_Pos_UndefinedNoFill = Expect<
  Equal<
    Solve<InterposePos, { maxDepth: 1; fillDefenderHand: undefined }> extends {
      status: "solved";
      solution: infer S;
    }
      ? S
      : never,
    ["4e5e"]
  >
>;
type _Solve_Pos_ExplicitFill = Expect<
  Equal<
    Solve<InterposePos, { maxDepth: 1; fillDefenderHand: true }>,
    { status: "depth-limit" }
  >
>;
type _Solve_ExtraMulti_Solutions = Expect<
  Equal<
    AnsExtraMulti extends { solutions: infer S } ? S : never,
    [
      {
        firstMove: "G*5b";
        mateIn: 1;
        line: ["G*5b"];
        remainingAttackerHand: NormalizeHand<{ R: 1; P: 1 }>;
        hasExtraPieces: true;
      },
      {
        firstMove: "R*5b";
        mateIn: 1;
        line: ["R*5b"];
        remainingAttackerHand: NormalizeHand<{ G: 1; P: 1 }>;
        hasExtraPieces: true;
      },
    ]
  >
>;
type _Solve_WhiteAttackSFEN = Expect<
  Equal<
    Solve<"9/9/9/9/9/9/5b3/9/4K4 w g 1">,
    {
      status: "solved";
      mateIn: 1;
      solution: ["G*5h"];
      firstMoves: ["G*5h"];
      remainingAttackerHand: EmptyHand;
      hasExtraPieces: false;
      hasMultipleShortestFirstMoves: false;
      hasMultipleSolutions: false;
    }
  >
>;
type _Solve_AlreadyInCheckSFEN = Expect<
  Equal<
    Solve<"4k4/4G4/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Solve_WideString = Expect<
  Equal<
    Solve<string>,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Solve_TemplateSFEN = Expect<
  Equal<
    Solve<`${string} b G 1`> extends { status: infer S } ? S : never,
    "invalid-position"
  >
>;
type _Solve_Assignable1 = ExpectTrue<AnsMate1 extends SolveResult ? true : false>;
type _Solve_Assignable2 = ExpectTrue<
  AnsMate5Var extends SolveResult ? true : false
>;
type _Solve_Assignable3 = ExpectTrue<
  Solve<"not-a-valid-sfen"> extends SolveResult ? true : false
>;
