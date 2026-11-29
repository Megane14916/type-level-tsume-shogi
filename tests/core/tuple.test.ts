import type {
  Concat,
  Drop,
  FilterOut,
  Flatten,
  Head,
  Includes,
  Init,
  IsEmpty,
  Last,
  Length,
  Push,
  Reverse,
  SplitAt,
  Tail,
  Take,
  TupleOf,
  Unshift,
} from "../../src/core/tuple";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// TupleOf
type _Tof1 = Expect<Equal<TupleOf<0>, []>>;
type _Tof2 = Expect<Equal<TupleOf<3, 1>, [1, 1, 1]>>;
type _Tof3 = Expect<Equal<Length<TupleOf<18>>, 18>>;
type _Tof4 = Expect<Equal<TupleOf<-1>, never>>;
type _Tof5 = Expect<Equal<TupleOf<1.5>, never>>;
type _Tof6 = Expect<Equal<TupleOf<number>, never>>;
type _Tof7 = Expect<Equal<TupleOf<1 | 2>, never>>;
type _Tof8 = Expect<Equal<TupleOf<-1 | 2>, never>>;

// Length & IsEmpty
type _Len1 = Expect<Equal<Length<[]>, 0>>;
type _Len2 = Expect<Equal<Length<[1, 2, 3]>, 3>>;
type _Emp1 = Expect<IsTrue<IsEmpty<[]>>>;
type _Emp2 = Expect<IsFalse<IsEmpty<[1]>>>;
type _Emp3 = Expect<IsFalse<IsEmpty<never>>>;

// Head / Tail / Last / Init
type _Head1 = Expect<Equal<Head<[1, 2, 3]>, 1>>;
type _Head2 = Expect<Equal<Head<[]>, never>>;
type _Tail1 = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type _Tail2 = Expect<Equal<Tail<[1]>, []>>;
type _Tail3 = Expect<Equal<Tail<[]>, []>>;
type _Last1 = Expect<Equal<Last<[1, 2, 3]>, 3>>;
type _Last2 = Expect<Equal<Last<[]>, never>>;
type _Init1 = Expect<Equal<Init<[1, 2, 3]>, [1, 2]>>;
type _Init2 = Expect<Equal<Init<[1]>, []>>;
type _Init3 = Expect<Equal<Init<[]>, []>>;

// Push / Unshift / Concat
type _Push1 = Expect<Equal<Push<[1, 2], 3>, [1, 2, 3]>>;
type _Unshift1 = Expect<Equal<Unshift<[2, 3], 1>, [1, 2, 3]>>;
type _Concat1 = Expect<Equal<Concat<[1, 2], [3, 4]>, [1, 2, 3, 4]>>;
type _Concat2 = Expect<Equal<Concat<[], [1]>, [1]>>;

// Reverse
type _Rev1 = Expect<Equal<Reverse<[]>, []>>;
type _Rev2 = Expect<Equal<Reverse<[1]>, [1]>>;
type _Rev3 = Expect<Equal<Reverse<[1, 2, 3, 4]>, [4, 3, 2, 1]>>;

// Take / Drop / SplitAt
type _Take1 = Expect<Equal<Take<[1, 2, 3, 4], 2>, [1, 2]>>;
type _Take2 = Expect<Equal<Take<[1, 2], 5>, [1, 2]>>;
type _Take3 = Expect<Equal<Take<[1, 2], 0>, []>>;
type _Take4 = Expect<Equal<Take<[1, 2], -1>, never>>;

type _Drop1 = Expect<Equal<Drop<[1, 2, 3, 4], 2>, [3, 4]>>;
type _Drop2 = Expect<Equal<Drop<[1, 2], 5>, []>>;
type _Drop3 = Expect<Equal<Drop<[1, 2], 0>, [1, 2]>>;
type _Drop4 = Expect<Equal<Drop<[1, 2], number>, never>>;
type _Drop5 = Expect<Equal<Drop<readonly [1, 2, 3], 0>, [1, 2, 3]>>;
type _Drop6 = Expect<Equal<Drop<readonly [1, 2, 3], 1>, [2, 3]>>;

type _Split1 = Expect<Equal<SplitAt<[1, 2, 3, 4], 2>, [[1, 2], [3, 4]]>>;
type _Split2 = Expect<Equal<SplitAt<[1, 2, 3], 0>, [[], [1, 2, 3]]>>;
type _Split3 = Expect<Equal<SplitAt<[1, 2, 3], 5>, [[1, 2, 3], []]>>;
type _Split4 = Expect<Equal<SplitAt<readonly [1, 2, 3], 0>, [[], [1, 2, 3]]>>;

// Includes / FilterOut
type _Inc1 = Expect<IsTrue<Includes<[1, 2, 3], 2>>>;
type _Inc2 = Expect<IsFalse<Includes<[1, 2, 3], 4>>>;
type _Inc3 = Expect<IsFalse<Includes<[1, 2 | 3], 2>>>;
type _Inc4 = Expect<IsTrue<Includes<[1, 2 | 3], 2 | 3>>>;

type _Filt1 = Expect<Equal<FilterOut<[1, 2, 1, 3], 1>, [2, 3]>>;
type _Filt2 = Expect<Equal<FilterOut<[1, 2], 9>, [1, 2]>>;

// Flatten
type _Flat1 = Expect<Equal<Flatten<[[1, 2], [], [3], [4, 5]]>, [1, 2, 3, 4, 5]>>;
type _Flat2 = Expect<Equal<Flatten<[]>, []>>;
