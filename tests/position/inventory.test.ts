import type {
  ComputeRemainingHand,
  CountBaseKindOnBoard,
  CountBoardInventory,
  CountPositionInventory,
  FillDefenderHand,
  IsInventoryWithinLimits,
} from "../../src/position/inventory";
import type { EmptyHands, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

type SamplePos = CreatePosition<
  {
    "5a": "wK";
    "4c": "bB";
    "3c": "b+P"; // と金も歩として集計される
    "7g": "bP";
    "5i": "bK";
  },
  {
    b: { G: 1; P: 2 };
    w: { S: 1 };
  },
  "b"
>;

// CountBaseKindOnBoard
type _Cnt1 = Expect<Equal<CountBaseKindOnBoard<SamplePos["board"], "P">, 2>>;
type _Cnt2 = Expect<Equal<CountBaseKindOnBoard<SamplePos["board"], "K">, 2>>;
type _Cnt3 = Expect<
  Equal<CountBaseKindOnBoard<SamplePos["board"], "K", "b">, 1>
>;
type _Cnt4 = Expect<
  Equal<CountBaseKindOnBoard<SamplePos["board"], "K", "w">, 1>
>;
type _Cnt5 = Expect<Equal<CountBaseKindOnBoard<SamplePos["board"], "R">, 0>>;

// CountBoardInventory
type _BInv = Expect<
  Equal<
    CountBoardInventory<SamplePos["board"]>,
    { P: 2; L: 0; N: 0; S: 0; G: 0; B: 1; R: 0; K: 2 }
  >
>;

// CountPositionInventory
type _PInv = Expect<
  Equal<
    CountPositionInventory<SamplePos>,
    { P: 4; L: 0; N: 0; S: 1; G: 1; B: 1; R: 0; K: 2 }
  >
>;

// IsInventoryWithinLimits
type _Lim1 = ExpectTrue<IsInventoryWithinLimits<SamplePos>>;

type TooManyRooks = CreatePosition<
  { "5a": "wK"; "1a": "bR"; "2a": "w+R" },
  { b: { R: 1 } }
>;
type _Lim2 = ExpectFalse<IsInventoryWithinLimits<TooManyRooks>>;

type TooManySameKings = CreatePosition<{ "5a": "wK"; "4a": "wK" }>;
type _Lim3 = ExpectFalse<IsInventoryWithinLimits<TooManySameKings>>;

// ComputeRemainingHand / FillDefenderHand
type TsumeStart = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;

type _RemHand = Expect<
  Equal<
    ComputeRemainingHand<TsumeStart["board"], TsumeStart["hands"]["b"]>,
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;

type FilledTsume = FillDefenderHand<TsumeStart>;
type _Filled1 = Expect<
  Equal<
    FilledTsume["hands"]["w"],
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;
type _Filled2 = Expect<
  Equal<FilledTsume["hands"]["b"], NormalizeHand<{ G: 1 }>>
>;

// Overflow and invalid inputs produce never / false
type OverflowPos = CreatePosition<
  { "5a": "wK"; "1a": "bB"; "2a": "b+B" },
  { b: { B: 1 } }
>;
type _FilledErr = Expect<Equal<FillDefenderHand<OverflowPos>, never>>;
type _FilledUnion = Expect<Equal<FillDefenderHand<TsumeStart, "b" | "w">, never>>;
type _FilledBlackDef = Expect<
  Equal<
    FillDefenderHand<
      CreatePosition<{ "5i": "bK"; "4g": "wB" }, { w: { G: 1 } }, "w">,
      "b"
    >["hands"]["b"],
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;
type _InvalidHandLim = ExpectFalse<
  IsInventoryWithinLimits<{
    board: { "5a": "wK" };
    hands: {
      b: { P: number; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };
      w: NormalizeHand<{}>;
    };
    turn: "b";
  }>
>;

// P1-2: Union boards / hands / positions rejected in inventory calculations
type UnionInvBoard =
  | { "5a": "wK"; "1a": "bP" }
  | { "5a": "wK"; "2b": "bG" };
type SubInvBoard = { "5a": "wK" } | { "5a": "wK"; "1a": "bP" };
type UnionInvPos =
  | { board: { "5a": "wK" }; hands: EmptyHands; turn: "b" }
  | { board: { "5a": "wK"; "1a": "bP" }; hands: EmptyHands; turn: "b" };

type _CntUnion1 = Expect<Equal<CountBaseKindOnBoard<UnionInvBoard, "P">, never>>;
type _CntUnion2 = Expect<Equal<CountBoardInventory<SubInvBoard>, never>>;
type _CntUnion3 = Expect<Equal<CountPositionInventory<UnionInvPos>, never>>;
type _LimUnion1 = ExpectFalse<
  IsInventoryWithinLimits<{ board: UnionInvBoard; hands: EmptyHands; turn: "b" }>
>;
type _LimUnion2 = ExpectFalse<IsInventoryWithinLimits<UnionInvPos>>;
type _RemUnion1 = Expect<
  Equal<ComputeRemainingHand<UnionInvBoard, EmptyHands["b"]>, never>
>;
type _RemUnion2 = Expect<
  Equal<
    ComputeRemainingHand<
      { "5a": "wK" },
      EmptyHands["b"] | NormalizeHand<{ G: 1 }>
    >,
    never
  >
>;
type _FillUnionPos = Expect<Equal<FillDefenderHand<UnionInvPos>, never>>;
// FillDefenderHand must reject extra position keys and union turn
type _FillExtraPos = Expect<
  Equal<
    FillDefenderHand<{
      board: { "5a": "wK" };
      hands: EmptyHands;
      turn: "b";
      extra: true;
    }>,
    never
  >
>;
type _FillUnionTurn = Expect<
  Equal<
    FillDefenderHand<{
      board: { "5a": "wK" };
      hands: EmptyHands;
      turn: "b" | "w";
    }>,
    never
  >
>;
// CountPositionInventory must return never on invalid internal fields
type _CntPosNeverBoard = Expect<
  Equal<
    CountPositionInventory<{ board: never; hands: EmptyHands; turn: "b" }>,
    never
  >
>;
type _CntPosNeverHands = Expect<
  Equal<
    CountPositionInventory<{ board: { "5a": "wK" }; hands: never; turn: "b" }>,
    never
  >
>;
type _CntPosUnionCount = Expect<
  Equal<
    CountPositionInventory<{
      board: { "5a": "wK" };
      hands: {
        b: { P: 1 | 2; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };
        w: EmptyHands["w"];
      };
      turn: "b";
    }>,
    never
  >
>;
