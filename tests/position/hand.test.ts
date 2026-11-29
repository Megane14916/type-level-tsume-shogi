import type {
  AddToHand,
  AvailableHandKinds,
  CaptureToHand,
  EmptyHand,
  GetHandCount,
  HasInHand,
  IsValidHandInput,
  IsValidPartialHandInput,
  NormalizeHand,
  RemoveFromHand,
  SetHandCount,
  TotalHandCount,
} from "../../src/position/hand";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// NormalizeHand
type GoldOneHand = NormalizeHand<{ G: 1 }>;
type _Norm1 = Expect<
  Equal<GoldOneHand, { P: 0; L: 0; N: 0; S: 0; G: 1; B: 0; R: 0 }>
>;
type _Norm2 = Expect<Equal<NormalizeHand<{}>, EmptyHand>>;

// GetHandCount / HasInHand
type _Get1 = Expect<Equal<GetHandCount<GoldOneHand, "G">, 1>>;
type _Get2 = Expect<Equal<GetHandCount<GoldOneHand, "P">, 0>>;
type _Has1 = Expect<IsTrue<HasInHand<GoldOneHand, "G">>>;
type _Has2 = Expect<IsFalse<HasInHand<GoldOneHand, "S">>>;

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

// P1-1 & P1-2: Hand structural validation before normalization & union hand rejection
type OptHandCount = { G?: 1 };
type NeverHandCount = { G: never };
type AmbiguousHandCount = { G: 1 | 2 };
type InvalidKeyPartialHand = { G: 1; K: 1 };
type InvalidKeyFullHand = {
  P: 0;
  L: 0;
  N: 0;
  S: 0;
  G: 1;
  B: 0;
  R: 0;
  K: 1;
};
type UnionPartialHand = { G: 1 } | { S: 1 };
type UnionPartialHandSub = { G: 1 } | { G: 1; P: 2 };
type UnionFullHand =
  | { P: 19; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 }
  | { P: 0; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };

type _VPH_Ok1 = Expect<IsTrue<IsValidPartialHandInput<{ G: 1 }>>>;
type _VPH_Ok2 = Expect<IsTrue<IsValidPartialHandInput<{ G: 1; P?: undefined }>>>;
type _VPH_Ok3 = Expect<IsTrue<IsValidPartialHandInput<{ G: 1; P: undefined }>>>;
type _VPH_Err1 = Expect<IsFalse<IsValidPartialHandInput<OptHandCount>>>;
type _VPH_Err2 = Expect<IsFalse<IsValidPartialHandInput<NeverHandCount>>>;
type _VPH_Err3 = Expect<IsFalse<IsValidPartialHandInput<AmbiguousHandCount>>>;
type _VPH_Err4 = Expect<IsFalse<IsValidPartialHandInput<InvalidKeyPartialHand>>>;
type _VPH_Err5 = Expect<IsFalse<IsValidPartialHandInput<UnionPartialHand>>>;
type _VPH_Err6 = Expect<IsFalse<IsValidPartialHandInput<UnionPartialHandSub>>>;

type _VH_Ok = Expect<IsTrue<IsValidHandInput<GoldOneHand>>>;
type _VH_Err1 = Expect<IsFalse<IsValidHandInput<InvalidKeyFullHand>>>;
type _VH_Err2 = Expect<IsFalse<IsValidHandInput<UnionFullHand>>>;

// NormalizeHand must reject invalid partial hands rather than coercing them
type _NH_OkUndef = Expect<
  Equal<NormalizeHand<{ G: 1; P?: undefined }>, GoldOneHand>
>;
type _NH_Err1 = Expect<Equal<NormalizeHand<OptHandCount>, never>>;
type _NH_Err2 = Expect<Equal<NormalizeHand<NeverHandCount>, never>>;
type _NH_Err3 = Expect<Equal<NormalizeHand<AmbiguousHandCount>, never>>;
type _NH_Err4 = Expect<Equal<NormalizeHand<InvalidKeyPartialHand>, never>>;
type _NH_Err5 = Expect<Equal<NormalizeHand<UnionPartialHand>, never>>;
type _NH_Err6 = Expect<Equal<NormalizeHand<UnionPartialHandSub>, never>>;

// Single-hand operations reject union hands cleanly
type _UnionHGet = Expect<Equal<GetHandCount<UnionFullHand, "P">, never>>;
type _UnionHHas = Expect<IsFalse<HasInHand<UnionFullHand, "P">>>;
type _UnionHSet = Expect<Equal<SetHandCount<UnionFullHand, "G", 1>, never>>;
type _UnionHAdd = Expect<Equal<AddToHand<UnionFullHand, "G">, never>>;
type _UnionHRem = Expect<Equal<RemoveFromHand<UnionFullHand, "P">, never>>;
type _UnionHTot = Expect<Equal<TotalHandCount<UnionFullHand>, never>>;
