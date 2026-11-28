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

type AllImpl<
  T extends readonly boolean[],
  HasFalse extends boolean = false,
  HasBoolean extends boolean = false,
> = T extends readonly [
  infer Head extends boolean,
  ...infer Tail extends readonly boolean[],
]
  ? [Head] extends [never]
    ? never
    : [Head] extends [false]
      ? AllImpl<Tail, true, HasBoolean>
      : [Head] extends [true]
        ? AllImpl<Tail, HasFalse, HasBoolean>
        : AllImpl<Tail, HasFalse, true>
  : HasFalse extends true
    ? false
    : HasBoolean extends true
      ? boolean
      : true;

/**
 * タプル内のすべての真偽値が true であるかを判定する（空タプルは true）。
 * 要素に never を含む場合は要素順によらず never、可変長配列の場合は boolean を返す。
 */
export type All<T extends readonly boolean[]> = [T] extends [never]
  ? never
  : number extends T["length"]
    ? boolean
    : AllImpl<T>;

type AnyImpl<
  T extends readonly boolean[],
  HasTrue extends boolean = false,
  HasBoolean extends boolean = false,
> = T extends readonly [
  infer Head extends boolean,
  ...infer Tail extends readonly boolean[],
]
  ? [Head] extends [never]
    ? never
    : [Head] extends [true]
      ? AnyImpl<Tail, true, HasBoolean>
      : [Head] extends [false]
        ? AnyImpl<Tail, HasTrue, HasBoolean>
        : AnyImpl<Tail, HasTrue, true>
  : HasTrue extends true
    ? true
    : HasBoolean extends true
      ? boolean
      : false;

/**
 * タプル内のいずれかの真偽値が true であるかを判定する（空タプルは false）。
 * 要素に never を含む場合は要素順によらず never、可変長配列の場合は boolean を返す。
 */
export type Any<T extends readonly boolean[]> = [T] extends [never]
  ? never
  : number extends T["length"]
    ? boolean
    : AnyImpl<T>;
