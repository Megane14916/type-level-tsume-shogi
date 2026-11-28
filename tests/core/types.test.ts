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

// IsUnion (including subsumption and mutually assignable object unions)
type _Union1 = ExpectFalse<IsUnion<never>>;
type _Union2 = ExpectFalse<IsUnion<1>>;
type _Union3 = ExpectFalse<IsUnion<"a">>;
type _Union4 = ExpectTrue<IsUnion<1 | 2>>;
type _Union5 = ExpectTrue<IsUnion<boolean>>;
type _Union6 = ExpectFalse<IsUnion<true>>;
type _Union7 = ExpectFalse<IsUnion<unknown>>;
type _Union8 = ExpectFalse<IsUnion<{ "5a": "wK" }>>;
type _Union9 = ExpectFalse<IsUnion<{ "5a": "wK" } & { "4c": "bB" }>>;
type _Union10 = ExpectTrue<
  IsUnion<{ "5a": "wK"; "1a": "bP" } | { "5a": "wK"; "2b": "bG" }>
>;
// 包含関係のある Union（boolean ではなく厳密に true となること）
type _Union11 = Expect<
  Equal<IsUnion<{ "5a": "wK" } | { "5a": "wK"; "1a": "bP" }>, true>
>;
// 相互代入関係のある Union（{ "5a": "wK" } と { "5a": "wK"; "1a"?: "bP" } 等）
type _Union12 = Expect<
  Equal<IsUnion<{ "5a": "wK" } | { "5a": "wK"; "1a"?: "bP" }>, true>
>;
type _Union13 = Expect<Equal<IsUnion<{} | { "1a"?: "bP" }>, true>>;
// ブランド付きプリミティブの相互代入 Union および 混合 Union
type _UnionBranded = Expect<
  Equal<IsUnion<("wK" & { a: 1 }) | ("wK" & { a: 1; b?: 2 })>, true>
>;
type _UnionMixed = Expect<Equal<IsUnion<{} | string>, true>>;
// TypeScript 自体が構築時に単一型へ自動簡約するケース（制約の明示テスト）
type _Union14 = ExpectFalse<IsUnion<"a" | string>>;
type _Union15 = ExpectFalse<IsUnion<1 | number>>;
type _Union16 = ExpectFalse<IsUnion<{ "5a": "wK" } | never>>;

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
