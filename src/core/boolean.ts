/**
 * 論理否定（never および boolean を安全に扱う）。
 */
export type Not<A extends boolean> = [A] extends [never]
  ? never
  : [A] extends [true]
    ? false
    : [A] extends [false]
      ? true
      : boolean;

/**
 * 論理積。
 */
export type And<A extends boolean, B extends boolean> = [A] extends [never]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [false]
      ? false
      : [B] extends [false]
        ? false
        : [A] extends [true]
          ? [B] extends [true]
            ? true
            : boolean
          : boolean;

/**
 * 論理和。
 */
export type Or<A extends boolean, B extends boolean> = [A] extends [never]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [true]
      ? true
      : [B] extends [true]
        ? true
        : [A] extends [false]
          ? [B] extends [false]
            ? false
            : boolean
          : boolean;

/**
 * 排他的論理和。
 */
export type Xor<A extends boolean, B extends boolean> = [A] extends [never]
  ? never
  : [B] extends [never]
    ? never
    : [A] extends [true]
      ? Not<B>
      : [A] extends [false]
        ? B
        : boolean;

/**
 * 非分配的な条件分岐。
 */
export type If<Cond extends boolean, Then, Else> = [Cond] extends [never]
  ? never
  : [Cond] extends [true]
    ? Then
    : [Cond] extends [false]
      ? Else
      : Then | Else;

/**
 * タプル内のすべての真偽値が true であるかを判定する（空タプルは true）。
 */
export type All<
  T extends readonly boolean[],
  HasBoolean extends boolean = false,
> = T extends readonly [infer Head extends boolean, ...infer Tail extends readonly boolean[]]
  ? [Head] extends [never]
    ? never
    : [Head] extends [false]
      ? false
      : [Head] extends [true]
        ? All<Tail, HasBoolean>
        : All<Tail, true>
  : HasBoolean extends true
    ? boolean
    : true;

/**
 * タプル内のいずれかの真偽値が true であるかを判定する（空タプルは false）。
 */
export type Any<
  T extends readonly boolean[],
  HasBoolean extends boolean = false,
> = T extends readonly [infer Head extends boolean, ...infer Tail extends readonly boolean[]]
  ? [Head] extends [never]
    ? never
    : [Head] extends [true]
      ? true
      : [Head] extends [false]
        ? Any<Tail, HasBoolean>
        : Any<Tail, true>
  : HasBoolean extends true
    ? boolean
    : false;
