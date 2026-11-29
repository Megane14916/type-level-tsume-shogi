import type {
  Equal,
  Extends,
  IsNever,
  IsUnion,
  Simplify,
  ValueOf,
} from "../../src/core/types";
import type { Expect, IsFalse, IsTrue } from "../helpers";

// Equal
type _Eq1 = Expect<IsTrue<Equal<1, 1>>>;
type _Eq2 = Expect<IsFalse<Equal<1, 2>>>;
type _Eq3 = Expect<IsFalse<Equal<1, 1 | 2>>>;
type _Eq4 = Expect<IsTrue<Equal<never, never>>>;
type _Eq5 = Expect<IsFalse<Equal<never, unknown>>>;
type _Eq6 = Expect<IsTrue<Equal<{ a: 1; b: 2 }, { a: 1; b: 2 }>>>;
type _Eq7 = Expect<IsFalse<Equal<{ a: 1 } & { b: 2 }, { a: 1; b: 2 }>>>;

// IsNever
type _Never1 = Expect<IsTrue<IsNever<never>>>;
type _Never2 = Expect<IsFalse<IsNever<unknown>>>;
type _Never3 = Expect<IsFalse<IsNever<undefined>>>;
type _Never4 = Expect<IsFalse<IsNever<0>>>;
type _Never5 = Expect<IsFalse<IsNever<"">>>;

// IsUnion (including subsumption and mutually assignable object unions)
type _Union1 = Expect<IsFalse<IsUnion<never>>>;
type _Union2 = Expect<IsFalse<IsUnion<1>>>;
type _Union3 = Expect<IsFalse<IsUnion<"a">>>;
type _Union4 = Expect<IsTrue<IsUnion<1 | 2>>>;
type _Union5 = Expect<IsTrue<IsUnion<boolean>>>;
type _Union6 = Expect<IsFalse<IsUnion<true>>>;
type _Union7 = Expect<IsFalse<IsUnion<unknown>>>;
type _Union8 = Expect<IsFalse<IsUnion<{ "5a": "wK" }>>>;
type _Union9 = Expect<IsFalse<IsUnion<{ "5a": "wK" } & { "4c": "bB" }>>>;
type _Union10 = Expect<IsTrue<
  IsUnion<{ "5a": "wK"; "1a": "bP" } | { "5a": "wK"; "2b": "bG" }>
>>;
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
type _Union14 = Expect<IsFalse<IsUnion<"a" | string>>>;
type _Union15 = Expect<IsFalse<IsUnion<1 | number>>>;
type _Union16 = Expect<IsFalse<IsUnion<{ "5a": "wK" } | never>>>;

// Extends (non-distributive)
type _Ext1 = Expect<IsTrue<Extends<1, number>>>;
type _Ext2 = Expect<IsFalse<Extends<1 | "a", number>>>;
type _Ext3 = Expect<IsTrue<Extends<never, number>>>;

// Simplify
type _Simp1 = Expect<Equal<Simplify<{ a: 1 } & { b: 2 }>, { a: 1; b: 2 }>>;
type _Simp2 = Expect<Equal<Simplify<{}>, {}>>;

// ValueOf
type _Val1 = Expect<Equal<ValueOf<{ a: 1; b: "x" }>, 1 | "x">>;
type _Val2 = Expect<Equal<ValueOf<{}>, never>>;
