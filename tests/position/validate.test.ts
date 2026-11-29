import type { CreatePosition, Position } from "../../src/position/position";
import type {
  HasDoublePawn,
  HasDoublePawnOnFile,
  HasImmobilePieces,
  HasValidBoardValues,
  HasValidHand,
  HasValidTurn,
  IsValidPosition,
  ValidateOptions,
  ValidatePosition,
} from "../../src/position/validate";
import type { EmptyHand, EmptyHands, NormalizeHand } from "../../src/position/hand";
import type { Piece, Side } from "../../src/position/piece";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// HasValidTurn
type _VT1 = Expect<IsTrue<HasValidTurn<"b">>>;
type _VT2 = Expect<IsTrue<HasValidTurn<"w">>>;
type _VT3 = Expect<IsFalse<HasValidTurn<Side>>>;
type _VT4 = Expect<IsFalse<HasValidTurn<never>>>;

// HasValidHand
type _VH1 = Expect<IsTrue<HasValidHand<EmptyHand>>>;
type _VH2 = Expect<IsTrue<HasValidHand<NormalizeHand<{ G: 2; P: 5 }>>>>;
type _VH3 = Expect<IsFalse<
  HasValidHand<{ P: number; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>>;
type _VH4 = Expect<IsFalse<
  HasValidHand<{ P: -1; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>>;
type _VH5 = Expect<IsFalse<
  HasValidHand<{ P: 1 | 2; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>>;

// HasValidBoardValues
type _VB1 = Expect<IsTrue<HasValidBoardValues<{ "5a": "wK"; "4c": "bB" }>>>;
type _VB2 = Expect<IsFalse<HasValidBoardValues<{ "5a": Piece }>>>;
type _VB3 = Expect<IsFalse<HasValidBoardValues<{ "5a": "bP" | "wP" }>>>;
type _VB4 = Expect<IsFalse<HasValidBoardValues<{ "5a"?: "wK" }>>>;
type _VB5 = Expect<IsFalse<HasValidBoardValues<{ "5a": "wK"; "1a": never }>>>;
type _VB6 = Expect<IsFalse<HasValidBoardValues<never>>>;

// HasImmobilePieces
type _Imm1 = Expect<IsFalse<
  HasImmobilePieces<{
    "5a": "wK";
    "1a": "b+P"; // 成駒（と金）は1段目OK
    "2a": "b+L";
    "3a": "b+N";
    "4b": "bP";
    "5c": "bN";
    "6i": "w+P";
    "7h": "wP";
    "8g": "wN";
  }>
>>;
type _Imm2 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bP" }>>>;
type _Imm3 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bL" }>>>;
type _Imm4 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bN" }>>>;
type _Imm5 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "1b": "bN" }>>>;
type _Imm6 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wP" }>>>;
type _Imm7 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wL" }>>>;
type _Imm8 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wN" }>>>;
type _Imm9 = Expect<IsTrue<HasImmobilePieces<{ "5a": "wK"; "9h": "wN" }>>>;

// HasDoublePawn / HasDoublePawnOnFile
type _DP1 = Expect<IsTrue<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "bP" }, "b", 5>
>>;
type _DP2 = Expect<IsFalse<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "b+P" }, "b", 5>
>>; // と金は二歩にならない
type _DP3 = Expect<IsFalse<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "wP" }, "b", 5>
>>; // 敵味方の歩は二歩にならない
type _DP4 = Expect<IsTrue<
  HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "3f": "wP" }, "w">
>>;
type _DP5 = Expect<IsTrue<HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "3f": "wP" }>>>;
type _DP6 = Expect<IsFalse<
  HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "4c": "wP"; "3f": "bP" }>
>>;
type _DP7 = Expect<IsFalse<HasDoublePawn<{ "5a": "wK"; "5d": "bP"; "5g": "bP" }, never>>>;
type _DP8 = Expect<IsFalse<HasDoublePawnOnFile<{}, "b", never>>>;

// ValidatePosition: valid tsume (single king) and dual king
type ValidTsume = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }>;
type _ValOk1 = Expect<IsTrue<IsValidPosition<ValidTsume>>>;
type _ValOk2 = Expect<
  Equal<ValidatePosition<ValidTsume>, { valid: true; position: ValidTsume }>
>;

type ValidDualKing = CreatePosition<{ "5a": "wK"; "5i": "bK" }>;
type _ValOk3 = Expect<IsTrue<IsValidPosition<ValidDualKing>>>;
type _ValOk4 = Expect<IsTrue<
  IsValidPosition<ValidDualKing, { mode: "standard" }>
>>;

// ValidatePosition: missing king
type _ErrMissingStandard = Expect<
  Equal<
    ValidatePosition<ValidTsume, { mode: "standard" }>,
    { valid: false; reason: "missing-king" }
  >
>;
type _ErrMissingTsume = Expect<
  Equal<
    ValidatePosition<CreatePosition<{ "4c": "bB" }>>,
    { valid: false; reason: "missing-king" }
  >
>;

// ValidatePosition: too many kings
type _ErrTooManyKings = Expect<
  Equal<
    ValidatePosition<CreatePosition<{ "5a": "wK"; "4a": "wK" }>>,
    { valid: false; reason: "too-many-kings" }
  >
>;

// ValidatePosition: piece limit exceeded
type _ErrLimit = Expect<
  Equal<
    ValidatePosition<
      CreatePosition<{ "5a": "wK"; "1b": "bR"; "2b": "wR" }, { b: { R: 1 } }>
    >,
    { valid: false; reason: "piece-limit-exceeded" }
  >
>;

// ValidatePosition: immobile piece
type _ErrImmobile = Expect<
  Equal<
    ValidatePosition<CreatePosition<{ "5a": "wK"; "1a": "bP" }>>,
    { valid: false; reason: "immobile-piece" }
  >
>;

// ValidatePosition: double pawn
type _ErrDoublePawn = Expect<
  Equal<
    ValidatePosition<CreatePosition<{ "5a": "wK"; "5d": "bP"; "5g": "bP" }>>,
    { valid: false; reason: "double-pawn" }
  >
>;

// ValidatePosition: invalid turn / hand / board
type _ErrTurn = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: { b: EmptyHand; w: EmptyHand };
      turn: Side;
    }>,
    { valid: false; reason: "invalid-turn" }
  >
>;
type _ErrHand = Expect<
  Equal<
    ValidatePosition<Position>,
    { valid: false; reason: "invalid-turn" }
  >
>;
type _ErrHandOnly = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: {
        b: { P: number; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };
        w: EmptyHand;
      };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-hand" }
  >
>;
type _ErrBoard = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": Piece };
      hands: { b: EmptyHand; w: EmptyHand };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;
// Optional piece keys and never values must be rejected (never bypassing double-pawn checks!)
type _ErrOptionalBoard = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a"?: "wK"; "5d"?: "bP"; "5g"?: "bP" };
      hands: { b: EmptyHand; w: EmptyHand };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;
type _ErrNeverBoardVal = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK"; "1a": never };
      hands: { b: EmptyHand; w: EmptyHand };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;

// Additional mode / defender / boundary tests
type _ValDefenderBlack = Expect<IsTrue<
  IsValidPosition<CreatePosition<{ "5i": "bK" }, {}, "w">, { defender: "b" }>
>>;
type _ErrDefenderBlackMissing = Expect<
  Equal<
    ValidatePosition<
      CreatePosition<{ "5a": "wK" }, {}, "w">,
      { defender: "b" }
    >,
    { valid: false; reason: "missing-king" }
  >
>;
type _ErrStandardTwoSameKings = Expect<
  Equal<
    ValidatePosition<
      CreatePosition<{ "5a": "wK"; "4a": "wK"; "5i": "bK" }>,
      { mode: "standard" }
    >,
    { valid: false; reason: "too-many-kings" }
  >
>;
// Exact pawn limit (18 valid, 19 invalid)
type _ValExact18Pawns = Expect<IsTrue<
  IsValidPosition<
    CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 9 }; w: { P: 8 } }>
  >
>>;
type _Err19Pawns = Expect<
  Equal<
    ValidatePosition<
      CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 10 }; w: { P: 8 } }>
    >,
    { valid: false; reason: "piece-limit-exceeded" }
  >
>;

// P1-1: Invalid CreatePosition inputs must stay invalid (never masked into valid positions)
type _P1_OptViaCreate = Expect<IsFalse<
  IsValidPosition<CreatePosition<{ "5a": "wK"; "4c"?: "bB" }>>
>>;
type _P1_NeverViaCreate = Expect<IsFalse<
  IsValidPosition<CreatePosition<{ "5a": "wK"; "1a": never }>>
>>;
type _P1_InvalidKeyDirect = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK"; "0a": "bB" };
      hands: EmptyHands;
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;
type _P1_InvalidHandKeyDirect = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: {
        b: { P: 0; L: 0; N: 0; S: 0; G: 1; B: 0; R: 0; K: 1 };
        w: EmptyHand;
      };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-hand" }
  >
>;
type _P1_ExtraPosKeyDirect = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: EmptyHands;
      turn: "b";
      extra: true;
    }>,
    { valid: false; reason: "invalid-position" }
  >
>;

// P1-2: Union boards / hands / positions (disjoint, subsumption, mutually assignable, one-branch invalid)
type UnionBoardOneInvalid =
  | { "5a": "wK"; "1a": "bP" } // 1段目の歩（行き所のない駒）
  | { "5a": "wK"; "2b": "bG" };
type UnionBoardSubsumption =
  | { "5a": "wK" }
  | { "5a": "wK"; "1a": "bP" };
type UnionBoardMutuallyAssignable =
  | { "5a": "wK" }
  | { "5a": "wK"; "1a"?: "bP" };
type UnionHandOneInvalid =
  | { P: 19; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }
  | EmptyHand;
type UnionHandSubsumption =
  | EmptyHand
  | { P: 0; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0; K: 1 };
type UnionHandsObj =
  | { b: EmptyHand; w: EmptyHand }
  | { b: NormalizeHand<{ G: 1 }>; w: EmptyHand };
type UnionPositionOneInvalid =
  | { board: { "5a": "wK"; "1a": "bP" }; hands: EmptyHands; turn: "b" }
  | { board: { "5a": "wK"; "2b": "bG" }; hands: EmptyHands; turn: "b" };
type UnionPositionSubsumption =
  | { board: { "5a": "wK" }; hands: EmptyHands; turn: "b" }
  | { board: { "5a": "wK"; "1a": "bP" }; hands: EmptyHands; turn: "b" };

type _P2_UnionBoard1 = Expect<
  Equal<
    ValidatePosition<{ board: UnionBoardOneInvalid; hands: EmptyHands; turn: "b" }>,
    { valid: false; reason: "invalid-board" }
  >
>;
type _P2_UnionBoard2 = Expect<
  Equal<
    ValidatePosition<{ board: UnionBoardSubsumption; hands: EmptyHands; turn: "b" }>,
    { valid: false; reason: "invalid-board" }
  >
>;
type _P2_UnionBoard3 = Expect<
  Equal<
    ValidatePosition<{
      board: UnionBoardMutuallyAssignable;
      hands: EmptyHands;
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;
type _P2_UnionHand1 = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: { b: UnionHandOneInvalid; w: EmptyHand };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-hand" }
  >
>;
type _P2_UnionHand2 = Expect<
  Equal<
    ValidatePosition<{
      board: { "5a": "wK" };
      hands: { b: UnionHandSubsumption; w: EmptyHand };
      turn: "b";
    }>,
    { valid: false; reason: "invalid-hand" }
  >
>;
type _P2_UnionHands = Expect<
  Equal<
    ValidatePosition<{ board: { "5a": "wK" }; hands: UnionHandsObj; turn: "b" }>,
    { valid: false; reason: "invalid-hand" }
  >
>;
type _P2_UnionPos1 = Expect<
  Equal<
    ValidatePosition<UnionPositionOneInvalid>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_UnionPos2 = Expect<
  Equal<
    ValidatePosition<UnionPositionSubsumption>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_NeverPos = Expect<
  Equal<ValidatePosition<never>, { valid: false; reason: "invalid-position" }>
>;
type _P2_UnionBoardPredicates = Expect<
  Equal<HasImmobilePieces<UnionBoardOneInvalid>, never>
>;
type _P2_UnionBoardDoublePawn = Expect<
  Equal<HasDoublePawn<UnionBoardOneInvalid>, never>
>;

// ValidateOptions union / optional / extra-key / index-signature rejection
type _P2_OptUnionMode = Expect<
  Equal<
    ValidatePosition<ValidTsume, { mode: "tsume" } | { mode: "standard" }>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptUnionModeBool = Expect<IsFalse<
  IsValidPosition<ValidTsume, { mode: "tsume" } | { mode: "standard" }>
>>;
type _P2_OptUnionDual = Expect<
  Equal<
    ValidatePosition<ValidDualKing, { mode: "tsume" } | { mode: "standard" }>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptUnionDef = Expect<IsFalse<
  IsValidPosition<ValidTsume, { defender: "b" } | { defender: "w" }>
>>;
type _P2_OptSubsumption = Expect<
  Equal<
    ValidatePosition<ValidTsume, { mode: "tsume" } | {}>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptOptionalMode = Expect<
  Equal<
    ValidatePosition<ValidTsume, { mode?: "standard" }>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptOptionalDef = Expect<
  Equal<
    ValidatePosition<ValidTsume, { defender?: "b" }>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptWidened = Expect<
  Equal<
    ValidatePosition<ValidTsume, ValidateOptions>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptTypoKey = Expect<
  Equal<
    ValidatePosition<ValidTsume, { mode: "tsume"; mod: "standard" }>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptIndexSig = Expect<
  Equal<
    ValidatePosition<ValidTsume, Record<string, "tsume">>,
    { valid: false; reason: "invalid-position" }
  >
>;
type _P2_OptExplicitUndef = Expect<IsTrue<
  IsValidPosition<ValidTsume, { mode?: undefined; defender?: undefined }>
>>;
type _P2_BoardIndexSig = Expect<
  Equal<
    ValidatePosition<{
      board: Record<string, "bP">;
      hands: EmptyHands;
      turn: "b";
    }>,
    { valid: false; reason: "invalid-board" }
  >
>;
