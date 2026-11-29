import type { Position } from "../src/position/position";
import type {
  Equal,
  Expect,
  ExpectExtends,
  IsFalse,
  IsNever,
  IsNonNever,
  IsTrue,
} from "./helpers";

// テストヘルパー自体の検証（never / any / boolean が正常系アサーションをすり抜けないこと）
type _IsNever1 = Expect<IsTrue<IsNever<never>>>;
type _IsNever2 = Expect<IsFalse<IsNever<true>>>;
type _IsNever3 = Expect<IsFalse<IsNever<Position>>>;
type _IsNonNever1 = Expect<IsFalse<IsNonNever<never>>>;
type _IsNonNever2 = Expect<IsTrue<IsNonNever<Position>>>;

type _Ext1 = Expect<IsFalse<ExpectExtends<never, Position>>>;
type _Ext2 = Expect<IsFalse<ExpectExtends<never, string>>>;
type _Ext3 = Expect<IsTrue<ExpectExtends<"a", string>>>;
type _Ext4 = Expect<IsFalse<ExpectExtends<string, "a">>>;
type _Ext5 = Expect<Equal<IsNever<never>, true>>;

// never を渡した場合に正常系アサーションが確実にコンパイルエラーになることを実証
// @ts-expect-error IsTrue<never> は false のため Expect でコンパイルエラー
type _Reject_IsTrueNever = Expect<IsTrue<never>>;
// @ts-expect-error IsFalse<never> は false のため Expect でコンパイルエラー
type _Reject_IsFalseNever = Expect<IsFalse<never>>;
// @ts-expect-error IsNonNever<never> は false のため Expect でコンパイルエラー
type _Reject_IsNonNever = Expect<IsNonNever<never>>;
// @ts-expect-error ExpectExtends<never, Position> は false のため Expect でコンパイルエラー
type _Reject_ExtendsNever = Expect<ExpectExtends<never, Position>>;
// @ts-expect-error Equal<never, true> は false のため Expect でコンパイルエラー
type _Reject_EqualNeverTrue = Expect<Equal<never, true>>;

// 誤った真偽値や広い boolean・string・number もコンパイルエラーとなること
// @ts-expect-error IsTrue<false> はコンパイルエラー
type _Reject_TrueFalse = Expect<IsTrue<false>>;
// @ts-expect-error IsFalse<true> はコンパイルエラー
type _Reject_FalseTrue = Expect<IsFalse<true>>;
// @ts-expect-error IsTrue<boolean> はコンパイルエラー
type _Reject_TrueBool = Expect<IsTrue<boolean>>;
// @ts-expect-error IsFalse<boolean> はコンパイルエラー
type _Reject_FalseBool = Expect<IsFalse<boolean>>;
// @ts-expect-error Equal<boolean, true> はコンパイルエラー
type _Reject_EqualBool = Expect<Equal<boolean, true>>;
// @ts-expect-error Equal<string, "a"> はコンパイルエラー
type _Reject_EqualWideStr = Expect<Equal<string, "a">>;
// @ts-expect-error Equal<number, 1> はコンパイルエラー
type _Reject_EqualWideNum = Expect<Equal<number, 1>>;
