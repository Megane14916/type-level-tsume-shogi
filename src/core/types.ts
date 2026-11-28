/**
 * 型レベルの厳密な等価性判定。
 */
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <
  T,
>() => T extends B ? 1 : 2
  ? true
  : false;

/**
 * 型が never であるかを判定する。
 */
export type IsNever<T> = [T] extends [never] ? true : false;

type IsUnionCheck<T, U = T> = T extends unknown
  ? [U] extends [T]
    ? Equal<U, T> extends true
      ? false
      : true
    : true
  : never;

/**
 * 型が Union Type（2つ以上の異なるメンバーを持つ）であるかを判定する。
 * 包含関係（例: `{ a: 1 } | { a: 1; b: 2 }`）や相互代入関係（例: `{ a: 1 } | { a: 1; b?: 2 }`）の
 * オブジェクト Union に対しても `boolean` ではなく厳密に `true` を返す。
 *
 * 制約: TypeScript が Union 構築時に単一型へ自動簡約するケース（`T | never`, `T | T`,
 * `"a" | string`, `1 | number`, `T | unknown` 等）は型システム上 Union として保持されないため `false` となる。
 */
export type IsUnion<T> = [T] extends [never]
  ? false
  : [true] extends [IsUnionCheck<T>]
    ? true
    : false;

/**
 * 非分配的な部分型判定。
 */
export type Extends<A, B> = [A] extends [B] ? true : false;

/**
 * オブジェクト型の Intersection などを平坦化して正規化する。
 */
export type Simplify<T> = {
  [K in keyof T]: T[K];
};

/**
 * オブジェクト型の値の型を取得する。
 */
export type ValueOf<T> = T[keyof T];
