/**
 * 型レベルテスト用アサーションヘルパー。
 *
 * 注意: TypeScript の型制約 `T extends true` / `T extends false` 単体では
 * ボトム型である `never` がすり抜けてしまうため、真偽値検証には必ず
 * `Expect<IsTrue<T>>` / `Expect<IsFalse<T>>` / `Expect<Equal<A, B>>` を使用する。
 * （`IsTrue<never>` / `IsFalse<never>` / `Equal<never, true>` はいずれも `false` へ評価され、
 * `Expect<false>` として確実にコンパイルエラー TS2344 となる。）
 */
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <
  T,
>() => T extends B ? 1 : 2
  ? true
  : false;

export type NotEqual<A, B> = Equal<A, B> extends true ? false : true;

export type IsNever<T> = [T] extends [never] ? true : false;

export type IsNonNever<T> = [T] extends [never] ? false : true;

type IsAny<T> = 0 extends 1 & T ? true : false;

/**
 * `T` が厳密に `true` であることを判定する（`never`・`any`・`boolean`・`false` はすべて `false`）。
 */
export type IsTrue<T> = Equal<T, true>;

/**
 * `T` が厳密に `false` であることを判定する（`never`・`any`・`boolean`・`true` はすべて `false`）。
 */
export type IsFalse<T> = Equal<T, false>;

/**
 * `T` が `true` であることを強制する。
 * 直接 `Expect<Expr>` ではなく、常に `Equal`・`IsTrue`・`IsFalse`・`IsNever`・`IsNonNever`・
 * `ExpectExtends` など `never` を返さない述語と組み合わせて使用する。
 */
export type Expect<T extends true> = T;

/**
 * `Sub` が `never`・`any` ではなく、かつ `Super` に代入可能であることを非分配で判定する。
 */
export type ExpectExtends<Sub, Super> = IsNever<Sub> extends true
  ? false
  : IsAny<Sub> extends true
    ? false
    : [Sub] extends [Super]
      ? true
      : false;
