import type { CreatePosition, Position } from "../../src/position/position";
import type {
  HasDoublePawn,
  HasDoublePawnOnFile,
  HasImmobilePieces,
  HasValidBoardValues,
  HasValidHand,
  HasValidTurn,
  IsValidPosition,
  ValidatePosition,
} from "../../src/position/validate";
import type { EmptyHand, NormalizeHand } from "../../src/position/hand";
import type { Piece, Side } from "../../src/position/piece";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// HasValidTurn
type _VT1 = ExpectTrue<HasValidTurn<"b">>;
type _VT2 = ExpectTrue<HasValidTurn<"w">>;
type _VT3 = ExpectFalse<HasValidTurn<Side>>;
type _VT4 = ExpectFalse<HasValidTurn<never>>;

// HasValidHand
type _VH1 = ExpectTrue<HasValidHand<EmptyHand>>;
type _VH2 = ExpectTrue<HasValidHand<NormalizeHand<{ G: 2; P: 5 }>>>;
type _VH3 = ExpectFalse<
  HasValidHand<{ P: number; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>;
type _VH4 = ExpectFalse<
  HasValidHand<{ P: -1; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>;
type _VH5 = ExpectFalse<
  HasValidHand<{ P: 1 | 2; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }>
>;

// HasValidBoardValues
type _VB1 = ExpectTrue<HasValidBoardValues<{ "5a": "wK"; "4c": "bB" }>>;
type _VB2 = ExpectFalse<HasValidBoardValues<{ "5a": Piece }>>;
type _VB3 = ExpectFalse<HasValidBoardValues<{ "5a": "bP" | "wP" }>>;
type _VB4 = ExpectFalse<HasValidBoardValues<{ "5a"?: "wK" }>>;
type _VB5 = ExpectFalse<HasValidBoardValues<{ "5a": "wK"; "1a": never }>>;
type _VB6 = ExpectFalse<HasValidBoardValues<never>>;

// HasImmobilePieces
type _Imm1 = ExpectFalse<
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
>;
type _Imm2 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bP" }>>;
type _Imm3 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bL" }>>;
type _Imm4 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "1a": "bN" }>>;
type _Imm5 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "1b": "bN" }>>;
type _Imm6 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wP" }>>;
type _Imm7 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wL" }>>;
type _Imm8 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "9i": "wN" }>>;
type _Imm9 = ExpectTrue<HasImmobilePieces<{ "5a": "wK"; "9h": "wN" }>>;

// HasDoublePawn / HasDoublePawnOnFile
type _DP1 = ExpectTrue<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "bP" }, "b", 5>
>;
type _DP2 = ExpectFalse<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "b+P" }, "b", 5>
>; // と金は二歩にならない
type _DP3 = ExpectFalse<
  HasDoublePawnOnFile<{ "5e": "bP"; "5g": "wP" }, "b", 5>
>; // 敵味方の歩は二歩にならない
type _DP4 = ExpectTrue<
  HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "3f": "wP" }, "w">
>;
type _DP5 = ExpectTrue<HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "3f": "wP" }>>;
type _DP6 = ExpectFalse<
  HasDoublePawn<{ "5a": "wK"; "3c": "wP"; "4c": "wP"; "3f": "bP" }>
>;
type _DP7 = ExpectFalse<HasDoublePawn<{ "5a": "wK"; "5d": "bP"; "5g": "bP" }, never>>;
type _DP8 = ExpectFalse<HasDoublePawnOnFile<{}, "b", never>>;

// ValidatePosition: valid tsume (single king) and dual king
type ValidTsume = CreatePosition<{ "5a": "wK"; "4c": "bB" }, { b: { G: 1 } }>;
type _ValOk1 = ExpectTrue<IsValidPosition<ValidTsume>>;
type _ValOk2 = Expect<
  Equal<ValidatePosition<ValidTsume>, { valid: true; position: ValidTsume }>
>;

type ValidDualKing = CreatePosition<{ "5a": "wK"; "5i": "bK" }>;
type _ValOk3 = ExpectTrue<IsValidPosition<ValidDualKing>>;
type _ValOk4 = ExpectTrue<
  IsValidPosition<ValidDualKing, { mode: "standard" }>
>;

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
type _ValDefenderBlack = ExpectTrue<
  IsValidPosition<CreatePosition<{ "5i": "bK" }, {}, "w">, { defender: "b" }>
>;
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
type _ValExact18Pawns = ExpectTrue<
  IsValidPosition<
    CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 9 }; w: { P: 8 } }>
  >
>;
type _Err19Pawns = Expect<
  Equal<
    ValidatePosition<
      CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 10 }; w: { P: 8 } }>
    >,
    { valid: false; reason: "piece-limit-exceeded" }
  >
>;
