import type { CreatePosition, SwitchTurn } from "../../src/position/position";
import type {
  CountPositionInHistory,
  HasPositionInHistory,
  IsFourfoldRepetition,
  IsPerpetualCheckRepetition,
} from "../../src/rules/repetition";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

type PosA = CreatePosition<{ "5a": "wK"; "5c": "bR" }, { b: { G: 1 } }, "b">;
type PosB = CreatePosition<{ "5a": "wK"; "5c": "bR" }, { b: { G: 2 } }, "b">; // 持ち駒違い
type PosC = SwitchTurn<PosA>; // 手番違い

// HasPositionInHistory / IsPerpetualCheckRepetition
type _H1 = ExpectFalse<HasPositionInHistory<PosA, readonly []>>;
type _H2 = ExpectTrue<HasPositionInHistory<PosA, readonly [PosB, PosA]>>;
type _H3 = ExpectFalse<HasPositionInHistory<PosA, readonly [PosB, PosC]>>; // 盤面同一でも持ち駒/手番が違えば別局面
type _P1 = ExpectTrue<IsPerpetualCheckRepetition<PosA, readonly [PosA]>>;
type _P2 = ExpectFalse<IsPerpetualCheckRepetition<PosA, readonly [PosB]>>;

// CountPositionInHistory / IsFourfoldRepetition
type _Cnt0 = Expect<Equal<CountPositionInHistory<PosA, readonly [PosB]>, 0>>;
type _Cnt2 = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA, PosB, PosA]>, 2>
>;
type _Cnt3 = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA, PosB, PosA, PosA]>, 3>
>;
type _RepF = ExpectFalse<
  IsFourfoldRepetition<PosA, readonly [PosA, PosB, PosA]>
>;
type _RepT = ExpectTrue<
  IsFourfoldRepetition<PosA, readonly [PosA, PosB, PosA, PosA]>
>;

// Union / never ガード（局面 Union・履歴タプル Union の両方を拒否）
type _RepUnion = ExpectFalse<HasPositionInHistory<PosA | PosB, readonly [PosA]>>;
type _RepUnionHist = ExpectFalse<
  HasPositionInHistory<PosA, readonly [PosA] | readonly [PosB]>
>;
type _RepCountUnionHist = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA] | readonly [PosB]>, never>
>;
type _RepNever = ExpectFalse<HasPositionInHistory<never, readonly [PosA]>>;
