import type { Equal, IsUnion } from "../core/types";

type IsAny<T> = Equal<T, any>;

/**
 * `CheckBoard` の結果オブジェクトを検証用リテラル型へ変換する。
 * `never`・`any`・曖昧なトップレベル Union・不正オブジェクトが空虚に通過することを防止する。
 */
export type BoardAssertionOf<R> = [R] extends [never]
  ? "内部エラー：検証結果が never になりました"
  : IsAny<R> extends true
    ? "エラー：検証結果が any 型です"
    : IsUnion<R> extends true
      ? "エラー：検証結果が曖昧な Union 型です"
      : R extends { readonly valid: infer V }
        ? Equal<V, true> extends true
          ? true
          : R extends { readonly message: infer M extends string }
            ? [M] extends [never]
              ? "エラー：盤面検証に失敗しました"
              : string extends M
                ? "エラー：盤面検証に失敗しました"
                : M
            : "エラー：盤面検証に失敗しました"
        : "エラー：不正な検証結果オブジェクトです";

/**
 * `CheckBoard` の判定結果が正解盤面（`valid: true` かつ `status: "valid" | "checkmate"`）
 * でない場合に、エディタ上で TypeScript コンパイルエラー（TS2344）を発生させる簡易検証型（互換用）。
 *
 * 注意: TypeScript の型制約 `R extends { valid: true; ... }` 単体では `never` や `any` が
 * 制約を通過するため、厳密な検証には `ExpectBoard<BoardAssertionOf<Result>>` の使用を推奨します。
 *
 * 例:
 * ```ts
 * type Result = CheckBoard<Problem, Board>;
 * type Check = ExpectBoard<BoardAssertionOf<Result>>; // 推奨
 * type CheckCompat = AssertBoard<Result>; // 互換用
 * ```
 */
export type AssertBoard<
  R extends {
    readonly valid: true;
    readonly status: "valid" | "checkmate";
  },
> = R;

/**
 * `BoardAssertionOf<Result>` と組み合わせて `never` / `any` も含めて厳密検証する補助型。
 */
export type ExpectBoard<T extends true> = T;
