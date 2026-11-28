import type {
  Add,
  Compare,
  Dec,
  Gt,
  Gte,
  Inc,
  IsNonNegativeInteger,
  IsPositive,
  IsZero,
  Lt,
  Lte,
  Max,
  Min,
  Sub,
  Sum,
} from "../../src/core/arithmetic";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// IsNonNegativeInteger / IsZero / IsPositive
type _Int1 = ExpectTrue<IsNonNegativeInteger<0>>;
type _Int2 = ExpectTrue<IsNonNegativeInteger<18>>;
type _Int3 = ExpectFalse<IsNonNegativeInteger<-1>>;
type _Int4 = ExpectFalse<IsNonNegativeInteger<1.5>>;
type _Int5 = ExpectFalse<IsNonNegativeInteger<number>>;
type _Int6 = ExpectFalse<IsNonNegativeInteger<never>>;
type _Int7 = ExpectFalse<IsNonNegativeInteger<-1 | 2>>;
type _Int8 = ExpectFalse<IsNonNegativeInteger<1 | 2>>;
type _Int9 = ExpectFalse<IsNonNegativeInteger<1e21>>;

type _Zero1 = ExpectTrue<IsZero<0>>;
type _Zero2 = ExpectFalse<IsZero<1>>;
type _Zero3 = ExpectFalse<IsZero<never>>;

type _Pos1 = ExpectFalse<IsPositive<0>>;
type _Pos2 = ExpectTrue<IsPositive<1>>;
type _Pos3 = ExpectFalse<IsPositive<-3>>;
type _Pos4 = ExpectFalse<IsPositive<number>>;

// Inc / Dec (including table boundary 40/41 and beyond)
type _Inc1 = Expect<Equal<Inc<0>, 1>>;
type _Inc2 = Expect<Equal<Inc<17>, 18>>;
type _Inc3 = Expect<Equal<Inc<40>, 41>>;
type _Inc4 = Expect<Equal<Inc<41>, 42>>;
type _Inc5 = Expect<Equal<Inc<50>, 51>>;
type _Inc6 = Expect<Equal<Inc<-1>, never>>;

type _Dec1 = Expect<Equal<Dec<0>, never>>;
type _Dec2 = Expect<Equal<Dec<1>, 0>>;
type _Dec3 = Expect<Equal<Dec<41>, 40>>;
type _Dec4 = Expect<Equal<Dec<42>, 41>>;
type _Dec5 = Expect<Equal<Dec<50>, 49>>;

// Add / Sub
type _Add1 = Expect<Equal<Add<0, 0>, 0>>;
type _Add2 = Expect<Equal<Add<0, 5>, 5>>;
type _Add3 = Expect<Equal<Add<5, 0>, 5>>;
type _Add4 = Expect<Equal<Add<7, 11>, 18>>;
type _Add5 = Expect<Equal<Add<25, 30>, 55>>;
type _Add6 = Expect<Equal<Add<number, 1>, never>>;
type _Add7 = Expect<Equal<Add<1 | 2, 3>, never>>;

type _Sub1 = Expect<Equal<Sub<18, 0>, 18>>;
type _Sub2 = Expect<Equal<Sub<18, 1>, 17>>;
type _Sub3 = Expect<Equal<Sub<18, 18>, 0>>;
type _Sub4 = Expect<Equal<Sub<18, 5>, 13>>;
type _Sub5 = Expect<Equal<Sub<3, 5>, never>>;
type _Sub6 = Expect<Equal<Sub<0, 1>, never>>;
type _Sub7 = Expect<Equal<Sub<5, 1 | 2>, never>>;

// Compare / Lt / Lte / Gt / Gte
type _Cmp1 = Expect<Equal<Compare<3, 5>, -1>>;
type _Cmp2 = Expect<Equal<Compare<5, 5>, 0>>;
type _Cmp3 = Expect<Equal<Compare<7, 5>, 1>>;
type _Cmp4 = Expect<Equal<Compare<number, 5>, never>>;
type _Cmp5 = Expect<Equal<Compare<0, 5>, -1>>;
type _Cmp6 = Expect<Equal<Compare<5, 0>, 1>>;
type _Cmp7 = Expect<Equal<Compare<1 | 2, 1>, never>>;
type _Cmp8 = Expect<Equal<Compare<1, 1 | 2>, never>>;

type _Lt1 = ExpectTrue<Lt<3, 5>>;
type _Lt2 = ExpectFalse<Lt<5, 5>>;
type _Lt3 = ExpectFalse<Lt<6, 5>>;
type _Lt4 = Expect<Equal<Lt<never, 5>, never>>;

type _Lte1 = ExpectTrue<Lte<3, 5>>;
type _Lte2 = ExpectTrue<Lte<5, 5>>;
type _Lte3 = ExpectFalse<Lte<6, 5>>;

type _Gt1 = ExpectFalse<Gt<3, 5>>;
type _Gt2 = ExpectFalse<Gt<5, 5>>;
type _Gt3 = ExpectTrue<Gt<6, 5>>;

type _Gte1 = ExpectFalse<Gte<3, 5>>;
type _Gte2 = ExpectTrue<Gte<5, 5>>;
type _Gte3 = ExpectTrue<Gte<6, 5>>;

// Min / Max / Sum
type _Min1 = Expect<Equal<Min<3, 7>, 3>>;
type _Min2 = Expect<Equal<Min<7, 3>, 3>>;
type _Min3 = Expect<Equal<Min<4, 4>, 4>>;

type _Max1 = Expect<Equal<Max<3, 7>, 7>>;
type _Max2 = Expect<Equal<Max<7, 3>, 7>>;
type _Max3 = Expect<Equal<Max<4, 4>, 4>>;

type _Sum1 = Expect<Equal<Sum<[]>, 0>>;
type _Sum2 = Expect<Equal<Sum<[1, 2, 3, 4]>, 10>>;
type _Sum3 = Expect<Equal<Sum<[18, 4, 4, 4, 4, 2, 2, 2]>, 40>>;
type _Sum4 = Expect<Equal<Sum<number[]>, never>>;
