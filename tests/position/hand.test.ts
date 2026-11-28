import type {
  AddToHand,
  AvailableHandKinds,
  CaptureToHand,
  EmptyHand,
  GetHandCount,
  HasInHand,
  NormalizeHand,
  RemoveFromHand,
  SetHandCount,
  TotalHandCount,
} from "../../src/position/hand";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// NormalizeHand
type GoldOneHand = NormalizeHand<{ G: 1 }>;
type _Norm1 = Expect<
  Equal<GoldOneHand, { P: 0; L: 0; N: 0; S: 0; G: 1; B: 0; R: 0 }>
>;
type _Norm2 = Expect<Equal<NormalizeHand<{}>, EmptyHand>>;

// GetHandCount / HasInHand
type _Get1 = Expect<Equal<GetHandCount<GoldOneHand, "G">, 1>>;
type _Get2 = Expect<Equal<GetHandCount<GoldOneHand, "P">, 0>>;
type _Has1 = ExpectTrue<HasInHand<GoldOneHand, "G">>;
type _Has2 = ExpectFalse<HasInHand<GoldOneHand, "S">>;

// SetHandCount
type _Set1 = Expect<
  Equal<
    SetHandCount<EmptyHand, "P", 3>,
    { P: 3; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }
  >
>;
type _Set2 = Expect<Equal<SetHandCount<EmptyHand, "P", -1>, never>>;
type _Set3 = Expect<Equal<SetHandCount<EmptyHand, never, 3>, never>>;
type _Set4 = Expect<Equal<SetHandCount<EmptyHand, "P" | "G", 3>, never>>;
type _NormNever = Expect<Equal<NormalizeHand<never>, never>>;
type _NormIdem = Expect<Equal<NormalizeHand<GoldOneHand>, GoldOneHand>>;

// AddToHand / RemoveFromHand
type AfterAdd = AddToHand<GoldOneHand, "G">;
type _Add1 = Expect<
  Equal<AfterAdd, { P: 0; L: 0; N: 0; S: 0; G: 2; B: 0; R: 0 }>
>;
type AfterAddMany = AddToHand<EmptyHand, "P", 4>;
type _Add2 = Expect<Equal<GetHandCount<AfterAddMany, "P">, 4>>;

type AfterRem = RemoveFromHand<AfterAdd, "G">;
type _Rem1 = Expect<Equal<AfterRem, GoldOneHand>>;
type AfterRemZero = RemoveFromHand<GoldOneHand, "G">;
type _Rem2 = Expect<Equal<AfterRemZero, EmptyHand>>;
type _Rem3 = Expect<Equal<RemoveFromHand<EmptyHand, "G">, never>>;
type _Rem4 = Expect<Equal<RemoveFromHand<GoldOneHand, "G", 2>, never>>;

// CaptureToHand (demotes promoted pieces, forbids king)
type AfterCapPromoted = CaptureToHand<EmptyHand, "w+R">;
type _Cap1 = Expect<
  Equal<AfterCapPromoted, { P: 0; L: 0; N: 0; S: 0; G: 0; B: 0; R: 1 }>
>;
type AfterCapUnpromoted = CaptureToHand<AfterCapPromoted, "wP">;
type _Cap2 = Expect<
  Equal<AfterCapUnpromoted, { P: 1; L: 0; N: 0; S: 0; G: 0; B: 0; R: 1 }>
>;
type _Cap3 = Expect<Equal<CaptureToHand<EmptyHand, "wK">, never>>;

// AvailableHandKinds / TotalHandCount
type _Avail1 = Expect<Equal<AvailableHandKinds<EmptyHand>, never>>;
type _Avail2 = Expect<Equal<AvailableHandKinds<AfterCapUnpromoted>, "P" | "R">>;
type _Tot1 = Expect<Equal<TotalHandCount<EmptyHand>, 0>>;
type _Tot2 = Expect<
  Equal<TotalHandCount<NormalizeHand<{ P: 3; G: 2; R: 1 }>>, 6>
>;
