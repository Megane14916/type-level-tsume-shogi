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

/**
 * 型が Union Type（2つ以上のメンバーを持つ）であるかを判定する。
 */
export type IsUnion<T, U = T> = [T] extends [never]
  ? false
  : T extends unknown
    ? [U] extends [T]
      ? false
      : true
    : never;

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
