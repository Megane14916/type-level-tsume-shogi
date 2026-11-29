import type { CreatePosition, SwitchTurn } from "../../src/position/position";
import type {
  CountPositionInHistory,
  HasPositionInHistory,
  IsFourfoldRepetition,
  IsPerpetualCheckRepetition,
} from "../../src/rules/repetition";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

type PosA = CreatePosition<{ "5a": "wK"; "5c": "bR" }, { b: { G: 1 } }, "b">;
type PosB = CreatePosition<{ "5a": "wK"; "5c": "bR" }, { b: { G: 2 } }, "b">; // 持ち駒違い
type PosC = SwitchTurn<PosA>; // 手番違い

// HasPositionInHistory / IsPerpetualCheckRepetition
type _H1 = Expect<IsFalse<HasPositionInHistory<PosA, readonly []>>>;
type _H2 = Expect<IsTrue<HasPositionInHistory<PosA, readonly [PosB, PosA]>>>;
type _H3 = Expect<IsFalse<HasPositionInHistory<PosA, readonly [PosB, PosC]>>>; // 盤面同一でも持ち駒/手番が違えば別局面
type _P1 = Expect<IsTrue<IsPerpetualCheckRepetition<PosA, readonly [PosA]>>>;
type _P2 = Expect<IsFalse<IsPerpetualCheckRepetition<PosA, readonly [PosB]>>>;

// CountPositionInHistory / IsFourfoldRepetition
type _Cnt0 = Expect<Equal<CountPositionInHistory<PosA, readonly [PosB]>, 0>>;
type _Cnt2 = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA, PosB, PosA]>, 2>
>;
type _Cnt3 = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA, PosB, PosA, PosA]>, 3>
>;
type _RepF = Expect<IsFalse<
  IsFourfoldRepetition<PosA, readonly [PosA, PosB, PosA]>
>>;
type _RepT = Expect<IsTrue<
  IsFourfoldRepetition<PosA, readonly [PosA, PosB, PosA, PosA]>
>>;

// Union / never ガード（局面 Union・履歴タプル Union の両方を拒否）
type _RepUnion = Expect<IsFalse<HasPositionInHistory<PosA | PosB, readonly [PosA]>>>;
type _RepUnionHist = Expect<IsFalse<
  HasPositionInHistory<PosA, readonly [PosA] | readonly [PosB]>
>>;
type _RepCountUnionHist = Expect<
  Equal<CountPositionInHistory<PosA, readonly [PosA] | readonly [PosB]>, never>
>;
type _RepNever = Expect<IsFalse<HasPositionInHistory<never, readonly [PosA]>>>;
