import type {
  Equal,
  Extends,
  IsNever,
  IsUnion,
  Simplify,
  ValueOf,
} from "../../src/core/types";
import type { Expect, ExpectFalse, ExpectTrue } from "../helpers";

// Equal
type _Eq1 = ExpectTrue<Equal<1, 1>>;
type _Eq2 = ExpectFalse<Equal<1, 2>>;
type _Eq3 = ExpectFalse<Equal<1, 1 | 2>>;
type _Eq4 = ExpectTrue<Equal<never, never>>;
type _Eq5 = ExpectFalse<Equal<never, unknown>>;
type _Eq6 = ExpectTrue<Equal<{ a: 1; b: 2 }, { a: 1; b: 2 }>>;
type _Eq7 = ExpectFalse<Equal<{ a: 1 } & { b: 2 }, { a: 1; b: 2 }>>;

// IsNever
type _Never1 = ExpectTrue<IsNever<never>>;
type _Never2 = ExpectFalse<IsNever<unknown>>;
type _Never3 = ExpectFalse<IsNever<undefined>>;
type _Never4 = ExpectFalse<IsNever<0>>;
type _Never5 = ExpectFalse<IsNever<"">>;

// IsUnion
type _Union1 = ExpectFalse<IsUnion<never>>;
type _Union2 = ExpectFalse<IsUnion<1>>;
type _Union3 = ExpectFalse<IsUnion<"a">>;
type _Union4 = ExpectTrue<IsUnion<1 | 2>>;
type _Union5 = ExpectTrue<IsUnion<boolean>>;
type _Union6 = ExpectFalse<IsUnion<true>>;

// Extends (non-distributive)
type _Ext1 = ExpectTrue<Extends<1, number>>;
type _Ext2 = ExpectFalse<Extends<1 | "a", number>>;
type _Ext3 = ExpectTrue<Extends<never, number>>;

// Simplify
type _Simp1 = Expect<Equal<Simplify<{ a: 1 } & { b: 2 }>, { a: 1; b: 2 }>>;
type _Simp2 = Expect<Equal<Simplify<{}>, {}>>;

// ValueOf
type _Val1 = Expect<Equal<ValueOf<{ a: 1; b: "x" }>, 1 | "x">>;
type _Val2 = Expect<Equal<ValueOf<{}>, never>>;
