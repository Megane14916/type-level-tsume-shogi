import type {
  Add,
  ApplyMove,
  ConsumeNode,
  CreateBudget,
  CreatePosition,
  DirUp,
  FillDefenderHand,
  FilterUselessInterpositions,
  GenerateAttackMoves,
  GenerateAttackMovesTuple,
  GenerateDefenseMoves,
  GenerateDefenseMovesTuple,
  GenerateLegalMoves,
  HasLegalMoves,
  HasPositionInHistory,
  IsBudgetExhausted,
  IsCheckmate,
  IsFourfoldRepetition,
  IsInCheck,
  IsLegalMove,
  IsPerpetualCheckRepetition,
  IsUselessDropInterposition,
  IsValidPosition,
  MovePiece,
  OffsetSquare,
  PositionsEqual,
  PutPiece,
  RemovePieceFromHand,
  SolvePosition,
  StepSquare,
  SwitchTurn,
  UpdateBoard,
  ValidatePosition,
} from "../src";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "./helpers";

// Public barrel export smoke tests via src/index.ts
type _PubMath = Expect<Equal<Add<2, 3>, 5>>;
type _PubCoord = Expect<Equal<StepSquare<"5e", DirUp>, "5d">>;
type _PubOff = Expect<Equal<OffsetSquare<"5e", 1, -2>, "6c">>;

type Initial = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _PubValid = ExpectTrue<IsValidPosition<Initial>>;
type _PubFilled = Expect<
  Equal<
    FillDefenderHand<Initial>["hands"]["w"],
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;

type AfterDrop = SwitchTurn<
  UpdateBoard<
    RemovePieceFromHand<Initial, "b", "G">,
    PutPiece<Initial["board"], "5b", "bG">
  >
>;
type _PubMove = Expect<
  Equal<MovePiece<AfterDrop["board"], "4c", "3b", true>["3b"], "b+B">
>;
type _PubEq = ExpectTrue<PositionsEqual<AfterDrop, AfterDrop>>;
type _PubValidate = ExpectTrue<ValidatePosition<AfterDrop>["valid"]>;

// Phase 2 public barrel export smoke tests
type _PubLegal = ExpectTrue<
  IsLegalMove<Initial, { kind: "drop"; piece: "G"; to: "5b" }>
>;
type AfterMateDrop = ApplyMove<
  Initial,
  { kind: "drop"; piece: "G"; to: "5b" }
>;
type _PubCheck = ExpectTrue<IsInCheck<AfterMateDrop, "w">>;
type _PubMateMoves = Expect<Equal<GenerateLegalMoves<AfterMateDrop>, never>>;
type _PubNoMoves = ExpectFalse<HasLegalMoves<AfterMateDrop>>;

// Phase 3 public barrel export smoke tests
type _PubAtk = ExpectTrue<
  { kind: "drop"; piece: "G"; to: "5b" } extends GenerateAttackMoves<Initial>
    ? true
    : false
>;
type _PubAtkTuple = ExpectTrue<
  GenerateAttackMovesTuple<Initial> extends readonly unknown[] ? true : false
>;
type _PubDef = Expect<Equal<GenerateDefenseMoves<AfterMateDrop>, never>>;
type _PubDefTuple = Expect<
  Equal<GenerateDefenseMovesTuple<AfterMateDrop>, []>
>;
type _PubCheckmate = ExpectTrue<IsCheckmate<AfterMateDrop>>;
type _PubBudget = ExpectTrue<
  IsBudgetExhausted<ConsumeNode<CreateBudget<1>>>
>;
type _PubSolve = Expect<
  Equal<SolvePosition<Initial>["status"], "solved">
>;

// Phase 4 public barrel export smoke tests
type _PubRep1 = ExpectTrue<HasPositionInHistory<Initial, readonly [Initial]>>;
type _PubRep2 = ExpectTrue<
  IsPerpetualCheckRepetition<Initial, readonly [Initial]>
>;
type _PubRep3 = ExpectFalse<
  IsFourfoldRepetition<Initial, readonly [Initial, Initial]>
>;
type _PubUseless = ExpectFalse<
  IsUselessDropInterposition<
    AfterMateDrop,
    { kind: "move"; from: "5a"; to: "4a"; promote: false }
  >
>;
type _PubFilterUseless = Expect<
  Equal<FilterUselessInterpositions<AfterMateDrop, []>, []>
>;
