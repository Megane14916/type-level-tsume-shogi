import type {
  All,
  And,
  Any,
  If,
  Not,
  Or,
  Xor,
} from "../../src/core/boolean";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// Not
type _Not1 = ExpectFalse<Not<true>>;
type _Not2 = ExpectTrue<Not<false>>;
type _Not3 = Expect<Equal<Not<boolean>, boolean>>;
type _Not4 = Expect<Equal<Not<never>, never>>;

// And
type _And1 = ExpectTrue<And<true, true>>;
type _And2 = ExpectFalse<And<true, false>>;
type _And3 = ExpectFalse<And<false, true>>;
type _And4 = ExpectFalse<And<false, false>>;
type _And5 = ExpectFalse<And<false, boolean>>;
type _And6 = ExpectFalse<And<boolean, false>>;
type _And7 = Expect<Equal<And<true, boolean>, boolean>>;
type _And8 = Expect<Equal<And<never, true>, never>>;

// Or
type _Or1 = ExpectTrue<Or<true, true>>;
type _Or2 = ExpectTrue<Or<true, false>>;
type _Or3 = ExpectTrue<Or<false, true>>;
type _Or4 = ExpectFalse<Or<false, false>>;
type _Or5 = ExpectTrue<Or<true, boolean>>;
type _Or6 = ExpectTrue<Or<boolean, true>>;
type _Or7 = Expect<Equal<Or<false, boolean>, boolean>>;
type _Or8 = Expect<Equal<Or<false, never>, never>>;

// Xor
type _Xor1 = ExpectFalse<Xor<true, true>>;
type _Xor2 = ExpectTrue<Xor<true, false>>;
type _Xor3 = ExpectTrue<Xor<false, true>>;
type _Xor4 = ExpectFalse<Xor<false, false>>;
type _Xor5 = Expect<Equal<Xor<true, boolean>, boolean>>;
type _Xor6 = Expect<Equal<Xor<never, false>, never>>;

// If
type _If1 = Expect<Equal<If<true, "yes", "no">, "yes">>;
type _If2 = Expect<Equal<If<false, "yes", "no">, "no">>;
type _If3 = Expect<Equal<If<boolean, "yes", "no">, "yes" | "no">>;
type _If4 = Expect<Equal<If<never, "yes", "no">, never>>;

// All
type _All1 = ExpectTrue<All<[]>>;
type _All2 = ExpectTrue<All<[true, true, true]>>;
type _All3 = ExpectFalse<All<[true, false, true]>>;
type _All4 = Expect<Equal<All<[true, boolean]>, boolean>>;
type _All5 = ExpectFalse<All<[boolean, false]>>;
type _All6 = Expect<Equal<All<[true, never]>, never>>;
type _All7 = Expect<Equal<All<[false, never]>, never>>;
type _All8 = Expect<Equal<All<[never, false]>, never>>;
type _All9 = Expect<Equal<All<false[]>, boolean>>;
type _All10 = Expect<Equal<All<never>, never>>;

// Any
type _Any1 = ExpectFalse<Any<[]>>;
type _Any2 = ExpectFalse<Any<[false, false]>>;
type _Any3 = ExpectTrue<Any<[false, true, false]>>;
type _Any4 = Expect<Equal<Any<[false, boolean]>, boolean>>;
type _Any5 = ExpectTrue<Any<[boolean, true]>>;
type _Any6 = Expect<Equal<Any<[false, never]>, never>>;
type _Any7 = Expect<Equal<Any<[true, never]>, never>>;
type _Any8 = Expect<Equal<Any<[never, true]>, never>>;
type _Any9 = Expect<Equal<Any<true[]>, boolean>>;
type _Any10 = Expect<Equal<Any<never>, never>>;
