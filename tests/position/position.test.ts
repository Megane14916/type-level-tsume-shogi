import type { MovePiece, PutPiece } from "../../src/position/board";
import type {
  CaptureToHand,
  EmptyHand,
  EmptyHands,
  NormalizeHand,
} from "../../src/position/hand";
import type {
  AddPieceToHand,
  CreatePosition,
  GetTurn,
  Move,
  NormalizePosition,
  PositionsEqual,
  RemovePieceFromHand,
  SwitchTurn,
  UpdateBoard,
  UpdateHand,
} from "../../src/position/position";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// 1手詰の基本局面例（plan.md の 4k4/9/5B3/9/9/9/9/9/9 b G 1 に相当）
type TsumePos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;

type _Pos1 = Expect<
  Equal<
    TsumePos,
    {
      board: { "5a": "wK"; "4c": "bB" };
      hands: {
        b: { P: 0; L: 0; N: 0; S: 0; G: 1; B: 0; R: 0 };
        w: EmptyHand;
      };
      turn: "b";
    }
  >
>;

// GetTurn / SwitchTurn
type _Turn1 = Expect<Equal<GetTurn<TsumePos>, "b">>;
type _Turn2 = Expect<Equal<GetTurn<SwitchTurn<TsumePos>>, "w">>;
type _Turn3 = Expect<Equal<SwitchTurn<SwitchTurn<TsumePos>>, TsumePos>>;

// Simulate dropping Gold on 5b purely at the type level
type AfterGoldDrop = SwitchTurn<
  UpdateBoard<
    RemovePieceFromHand<TsumePos, "b", "G">,
    PutPiece<TsumePos["board"], "5b", "bG">
  >
>;

type _DropSeq = Expect<
  Equal<
    AfterGoldDrop,
    {
      board: { "5a": "wK"; "4c": "bB"; "5b": "bG" };
      hands: {
        b: EmptyHand;
        w: EmptyHand;
      };
      turn: "w";
    }
  >
>;

// Simulate capture + hand addition
type BeforeCapture = CreatePosition<
  { "5a": "wK"; "5b": "w+S"; "5c": "bR" },
  {},
  "b"
>;
type AfterCapture = SwitchTurn<
  UpdateHand<
    UpdateBoard<BeforeCapture, MovePiece<BeforeCapture["board"], "5c", "5b", true>>,
    "b",
    CaptureToHand<BeforeCapture["hands"]["b"], "w+S">
  >
>;
type _CapSeq = Expect<
  Equal<
    AfterCapture,
    {
      board: { "5a": "wK"; "5b": "b+R" };
      hands: {
        b: NormalizeHand<{ S: 1 }>;
        w: EmptyHand;
      };
      turn: "w";
    }
  >
>;

// AddPieceToHand / RemovePieceFromHand error case
type _AddH = Expect<
  Equal<
    AddPieceToHand<TsumePos, "w", "P", 2>["hands"]["w"],
    NormalizeHand<{ P: 2 }>
  >
>;
type _RemErr = Expect<Equal<RemovePieceFromHand<TsumePos, "b", "R">, never>>;

// never propagation guards (failing MovePiece / CaptureToHand must not reset board/hand)
type _NeverBoard = Expect<Equal<UpdateBoard<TsumePos, never>, never>>;
type _NeverHand = Expect<Equal<UpdateHand<TsumePos, "b", never>, never>>;
type _NeverSide = Expect<Equal<UpdateHand<TsumePos, never, EmptyHand>, never>>;
type _NeverTurn = Expect<Equal<SwitchTurn<never>, never>>;
type _NeverNorm = Expect<Equal<NormalizePosition<never>, never>>;

// NormalizePosition & PositionsEqual
type UnnormalizedA = {
  board: { "5a": "wK" } & { "4c": "bB"; "1a"?: undefined };
  hands: {
    b: { P: 0; L: 0; N: 0; S: 0; G: 1; B: 0; R: 0 };
    w: EmptyHand;
  };
  turn: "b";
};
type _Eq1 = Expect<IsTrue<PositionsEqual<UnnormalizedA, TsumePos>>>;
type _Eq2 = Expect<IsFalse<PositionsEqual<TsumePos, SwitchTurn<TsumePos>>>>;
type _Norm = Expect<Equal<NormalizePosition<UnnormalizedA>, TsumePos>>;

// Move type structure
type _MoveCheck1 = Expect<IsTrue<
  { kind: "move"; from: "7g"; to: "7f"; promote: false } extends Move
    ? true
    : false
>>;
type _MoveCheck2 = Expect<IsTrue<
  { kind: "drop"; piece: "G"; to: "5b" } extends Move ? true : false
>>;

// P1-1: CreatePosition must reject invalid inputs before normalization (never mask them)
type _CP_OptBoard = Expect<
  Equal<CreatePosition<{ "5a": "wK"; "4c"?: "bB" }>, never>
>;
type _CP_NeverBoard = Expect<
  Equal<CreatePosition<{ "5a": "wK"; "1a": never }>, never>
>;
type _CP_BadCoordKey = Expect<
  Equal<CreatePosition<{ "5a": "wK"; "0a": "bB" }>, never>
>;
type _CP_BadHandKey = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G: 1; K: 1 } }>, never>
>;
type _CP_OptHandCount = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G?: 1 } }>, never>
>;
type _CP_AmbiguousHandCount = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G: 1 | 2 } }>, never>
>;
type _CP_OptHandSlot = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b?: { G: 1 } }>, never>
>;
type _CP_ExtraHandsKey = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G: 1 }; x: {} }>, never>
>;
type _CP_ValidExplicitUndef = Expect<
  Equal<
    CreatePosition<
      { "5a": "wK"; "4c": "bB"; "1a"?: undefined },
      { b: { G: 1; P?: undefined }; w?: undefined }
    >,
    TsumePos
  >
>;

// P1-2: Union boards / hands / positions rejected in CreatePosition, NormalizePosition, and single-position ops
type UnionBoardPos = {
  board: { "5a": "wK"; "1a": "bP" } | { "5a": "wK"; "2b": "bG" };
  hands: EmptyHands;
  turn: "b";
};
type UnionPos =
  | { board: { "5a": "wK"; "1a": "bP" }; hands: EmptyHands; turn: "b" }
  | { board: { "5a": "wK"; "2b": "bG" }; hands: EmptyHands; turn: "b" };

type _CP_UnionBoard = Expect<
  Equal<
    CreatePosition<{ "5a": "wK"; "1a": "bP" } | { "5a": "wK"; "2b": "bG" }>,
    never
  >
>;
type _CP_UnionHand = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G: 1 } | { S: 1 } }>, never>
>;
type _CP_UnionHands = Expect<
  Equal<CreatePosition<{ "5a": "wK" }, { b: { G: 1 } } | { w: { S: 1 } }>, never>
>;
type _NormUnionBoardPos = Expect<Equal<NormalizePosition<UnionBoardPos>, never>>;
type _NormUnionPos = Expect<Equal<NormalizePosition<UnionPos>, never>>;
type _SwitchUnionPos = Expect<Equal<SwitchTurn<UnionPos>, never>>;
type _UpdBoardUnionPos = Expect<
  Equal<UpdateBoard<UnionPos, { "5a": "wK" }>, never>
>;
type _UpdBoardUnionB = Expect<
  Equal<
    UpdateBoard<TsumePos, { "5a": "wK" } | { "5a": "wK"; "1a": "bP" }>,
    never
  >
>;
type _UpdHandUnionPos = Expect<
  Equal<UpdateHand<UnionPos, "b", EmptyHand>, never>
>;
type _UpdHandUnionH = Expect<
  Equal<UpdateHand<TsumePos, "b", EmptyHand | NormalizeHand<{ G: 1 }>>, never>
>;
// Invalid/union positions must never compare equal to each other
type _PosEqInvalid = Expect<IsFalse<PositionsEqual<UnionPos, UnionBoardPos>>>;
// Readonly board normalizes identically to mutable board
type _PosEqReadonly = Expect<IsTrue<
  PositionsEqual<
    { board: { readonly "5a": "wK" }; hands: EmptyHands; turn: "b" },
    { board: { "5a": "wK" }; hands: EmptyHands; turn: "b" }
  >
>>;
// SwitchTurn with turn: never must propagate never
type _SwitchNeverTurn = Expect<
  Equal<
    SwitchTurn<{ board: { "5a": "wK" }; hands: EmptyHands; turn: never }>,
    never
  >
>;
