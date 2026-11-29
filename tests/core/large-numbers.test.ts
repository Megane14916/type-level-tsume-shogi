import type {
  Add,
  Compare,
  Dec,
  Gt,
  Gte,
  Inc,
  IsNonNegativeInteger,
  Lt,
  Lte,
  Max,
  Min,
  Sub,
  Sum,
} from "../../src/core/arithmetic";
import type { EmptyHand, TotalHandCount } from "../../src/position/hand";
import type {
  FillDefenderHand,
  IsInventoryWithinLimits,
} from "../../src/position/inventory";
import type { CreatePosition } from "../../src/position/position";
import type { ValidatePosition } from "../../src/position/validate";
import type { CreateBudget } from "../../src/search/budget";
import type { Solve, SolvePosition } from "../../src/search/solve";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// ============================================================
// P2-3: 10進桁演算と巨大な数値入力に対する安全処理（TS2589 なし）
// ============================================================

// 1. 10進桁演算の境界値・大数値テスト
type _Arith_Inc40 = Expect<Equal<Inc<40>, 41>>;
type _Arith_Inc41 = Expect<Equal<Inc<41>, 42>>;
type _Arith_Inc99 = Expect<Equal<Inc<99>, 100>>;
type _Arith_Inc99999 = Expect<Equal<Inc<99999>, 100000>>;
type _Arith_Inc100000 = Expect<Equal<Inc<100000>, 100001>>;

type _Arith_Dec41 = Expect<Equal<Dec<41>, 40>>;
type _Arith_Dec42 = Expect<Equal<Dec<42>, 41>>;
type _Arith_Dec100 = Expect<Equal<Dec<100>, 99>>;
type _Arith_Dec100000 = Expect<Equal<Dec<100000>, 99999>>;

type _Arith_AddLarge1 = Expect<Equal<Add<100000, 2>, 100002>>;
type _Arith_AddLarge2 = Expect<Equal<Add<99999, 1>, 100000>>;
type _Arith_AddLarge3 = Expect<Equal<Add<123456, 876544>, 1000000>>;
type _Arith_SubLarge1 = Expect<Equal<Sub<100000, 1>, 99999>>;
type _Arith_SubLarge2 = Expect<Equal<Sub<100000, 100000>, 0>>;
type _Arith_SubLarge3 = Expect<Equal<Sub<100000, 100001>, never>>;
type _Arith_SubLarge4 = Expect<Equal<Sub<1000000, 1>, 999999>>;

type _Arith_Cmp1 = Expect<Equal<Compare<1, 100000>, -1>>;
type _Arith_Cmp2 = Expect<Equal<Compare<100000, 1>, 1>>;
type _Arith_Cmp3 = Expect<Equal<Compare<100000, 100000>, 0>>;
type _Arith_Cmp4 = Expect<Equal<Compare<99999, 100000>, -1>>;
type _Arith_Cmp5 = Expect<Equal<Compare<100000, 99999>, 1>>;
type _Arith_Lte1 = ExpectFalse<Lte<100000, 18>>;
type _Arith_Lte2 = ExpectTrue<Lte<1, 100000>>;
type _Arith_Gt = ExpectTrue<Gt<100000, 99999>>;
type _Arith_Lt = ExpectTrue<Lt<99999, 100000>>;
type _Arith_Gte = ExpectTrue<Gte<100000, 100000>>;
type _Arith_Min = Expect<Equal<Min<100000, 18>, 18>>;
type _Arith_Max = Expect<Equal<Max<100000, 18>, 100000>>;
type _Arith_SumLarge = Expect<Equal<Sum<[100000, 200000, 300000]>, 600000>>;

// 2. 不正数値（負数・小数・指数表記・Union・never・広い number）の拒否
type _Bad_Neg = ExpectFalse<IsNonNegativeInteger<-1>>;
type _Bad_Float = ExpectFalse<IsNonNegativeInteger<1.5>>;
type _Bad_Exp = ExpectFalse<IsNonNegativeInteger<1e21>>;
type _Bad_Union = ExpectFalse<IsNonNegativeInteger<1 | 2>>;
type _Bad_Never = ExpectFalse<IsNonNegativeInteger<never>>;
type _Bad_Wide = ExpectFalse<IsNonNegativeInteger<number>>;
type _Bad_CmpNeg = Expect<Equal<Compare<-1, 10>, never>>;
type _Bad_AddFloat = Expect<Equal<Add<1.5, 2>, never>>;

// 3. 極端に大きな持ち駒枚数が TS2589 を起こさず piece-limit-exceeded で拒否されること
type HugePawnPos = CreatePosition<{ "5a": "wK" }, { b: { P: 100000 } }>;
type HugeGoldPos = CreatePosition<{ "5a": "wK" }, { w: { G: 999999 } }>;

type _Huge_Inv = ExpectFalse<IsInventoryWithinLimits<HugePawnPos>>;
type _Huge_Val = Expect<
  Equal<
    ValidatePosition<HugePawnPos>,
    { valid: false; reason: "piece-limit-exceeded" }
  >
>;
type _Huge_Fill = Expect<Equal<FillDefenderHand<HugePawnPos>, never>>;
type _Huge_Solve1 = Expect<
  Equal<
    Solve<HugePawnPos>,
    { status: "invalid-position"; reason: "piece-limit-exceeded" }
  >
>;
type _Huge_Solve2 = Expect<
  Equal<
    SolvePosition<HugeGoldPos>,
    { status: "invalid-position"; reason: "piece-limit-exceeded" }
  >
>;
// TotalHandCount も巨大値で TS2589 を起こさない
type _Huge_TotalHand = Expect<
  Equal<TotalHandCount<HugePawnPos["hands"]["b"]>, 100000>
>;

// 4. 駒種ごとの最大枚数とその前後（境界値検証）
type _Lim_P_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { P: 18 } }>>
>;
type _Lim_P_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { P: 19 } }>>
>;
type _Lim_L_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { L: 4 } }>>
>;
type _Lim_L_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { L: 5 } }>>
>;
type _Lim_N_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { N: 4 } }>>
>;
type _Lim_N_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { N: 5 } }>>
>;
type _Lim_S_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { S: 4 } }>>
>;
type _Lim_S_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { S: 5 } }>>
>;
type _Lim_G_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { G: 4 } }>>
>;
type _Lim_G_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { G: 5 } }>>
>;
type _Lim_B_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { B: 2 } }>>
>;
type _Lim_B_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { B: 3 } }>>
>;
type _Lim_R_Ok = ExpectTrue<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { R: 2 } }>>
>;
type _Lim_R_Ng = ExpectFalse<
  IsInventoryWithinLimits<CreatePosition<{ "5a": "wK" }, { b: { R: 3 } }>>
>;
// 盤上 + 持ち駒合算での境界値（盤上1枚 + 持駒17枚 = 18 OK / 持駒18枚 = 19 NG）
type _Lim_Combined_Ok = ExpectTrue<
  IsInventoryWithinLimits<
    CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 17 } }>
  >
>;
type _Lim_Combined_Ng = ExpectFalse<
  IsInventoryWithinLimits<
    CreatePosition<{ "5a": "wK"; "5e": "bP" }, { b: { P: 18 } }>
  >
>;

// 5. 極端に大きな maxDepth / maxNodes でも TS2589 にならず正常に探索できること
type Mate1SFEN = "4k4/9/5B3/9/9/9/9/9/9 b G 1";
type _Huge_MaxDepth_Solved = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: 100000 }>,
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
type _Huge_MaxDepth_NoMate = Expect<
  Equal<
    Solve<"4k4/9/9/9/9/9/9/9/4P4 b - 1", { maxDepth: 999999 }>,
    { status: "no-mate" }
  >
>;
type _Huge_MaxNodes_Solved = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: 100000; maxNodes: 100000 }>["status"],
    "solved"
  >
>;
type _Huge_Budget = Expect<
  Equal<CreateBudget<100000>, ["0", "0", "0", "0", "0", "1"]>
>;

// 6. 不正な maxDepth / maxNodes（負数・小数・指数・Union・never・広い number）の拒否
type _Opt_NegDepth = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: -3 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_FloatDepth = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: 3.5 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_UnionDepth = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: 1 | 3 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_WideDepth = Expect<
  Equal<
    Solve<Mate1SFEN, { maxDepth: number }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_NegNodes = Expect<
  Equal<
    Solve<Mate1SFEN, { maxNodes: -1 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_FloatNodes = Expect<
  Equal<
    Solve<Mate1SFEN, { maxNodes: 10.2 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_UnionNodes = Expect<
  Equal<
    Solve<Mate1SFEN, { maxNodes: 10 | 20 }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_NeverNodes = Expect<
  Equal<
    Solve<Mate1SFEN, { maxNodes: never }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _Opt_WideNodes = Expect<
  Equal<
    Solve<Mate1SFEN, { maxNodes: number }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
