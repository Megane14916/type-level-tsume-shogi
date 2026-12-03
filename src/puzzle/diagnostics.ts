import type { Equal, IsUnion } from "../core/types";
import type { MovesToUSI, USIMove } from "../notation/usi";
import type { Move, Position } from "../position/position";
import type { GenerateAttackMovesTupleUnchecked } from "../tsume/attack-moves";
import type { EffectiveDefenseMovesForRulesUnchecked } from "../tsume/mate";
import type {
  ResolveDefenderPosition,
  ResolveInitialPuzzlePosition,
} from "./resolve-initial";
import type {
  IsValidPuzzleOptions,
  PuzzleOptions,
  PuzzleRulesMode,
} from "./types";

type IsAny<T> = Equal<T, any>;

/**
 * 検証結果型（`CheckPuzzle` / `ValidateLine` の返り値）をエディタ上の型エラー用型へ変換する。
 *
 * - 正常（`valid` が厳密な `true`）な場合のみ `true` を返す。
 * - 不正または未検証の場合は、日本語のエラーメッセージ文字列リテラル型を返す。
 * - `never`・`any`・広い `boolean`・曖昧な Union 型が `extends true` をすり抜けて
 *   空虚に検証成功となることを完全に防止する。
 */
export type AssertionOf<R> = [R] extends [never]
  ? "内部エラー：検証結果が never になりました"
  : IsAny<R> extends true
    ? "エラー：検証結果が any 型です"
    : IsUnion<R> extends true
      ? "エラー：検証結果が曖昧な Union 型です"
      : R extends { valid: infer V }
        ? Equal<V, true> extends true
          ? true
          : R extends { message: infer M extends string }
            ? [M] extends [never]
              ? "エラー：検証に失敗しました"
              : string extends M
                ? "エラー：検証に失敗しました"
                : M
            : "エラー：検証に失敗しました"
        : "エラー：不正な検証結果オブジェクトです";

/**
 * 検証失敗時に TypeScript コンパイルエラー（TS2344）を発生させるための補助型。
 * `AssertionOf<Result>` と組み合わせて使用することで、エラーメッセージ自体を診断に表示できる。
 *
 * 例:
 * ```ts
 * type Result = CheckPuzzle<Problem, Answer>;
 * type Check = AssertPuzzle<AssertionOf<Result>>;
 * ```
 */
export type AssertPuzzle<T extends true> = T;

/**
 * `AssertPuzzle` の別名（`type Check = Expect<AssertionOf<Result>>;` 形式用）。
 */
export type Expect<T extends true> = T;

type ResolveRulesForMoves<Options extends PuzzleOptions> =
  "rules" extends keyof Options
    ? [Options["rules"]] extends [undefined]
      ? "tsume"
      : Options["rules"] extends PuzzleRulesMode
        ? Options["rules"]
        : "tsume"
    : "tsume";

/**
 * 指定局面（日本語盤面文字列または `Position`）における攻め方の合法な王手候補を USI タプルで取得する。
 * 計算コスト分離のため、`CheckPuzzle` / `ValidateLine` とは別 API としてオンデマンドに呼び出す。
 * 不正入力（`never`・`any`・Union・不正オプション・違法局面）の場合は `never` を返す。
 */
export type AttackMovesUSI<
  Input extends string | Position,
  Options extends PuzzleOptions = {},
> = IsAny<Input> extends true
  ? never
  : [Input] extends [never]
    ? never
    : IsUnion<Input> extends true
      ? never
      : IsValidPuzzleOptions<Options> extends false
        ? never
        : ResolveInitialPuzzlePosition<Input, Options> extends {
              ok: true;
              position: infer Pos extends Position;
            }
          ? GenerateAttackMovesTupleUnchecked<Pos> extends infer Moves extends readonly Move[]
            ? [Moves] extends [never]
              ? never
              : MovesToUSI<Moves> extends infer USIs extends readonly USIMove[]
                ? USIs
                : never
            : never
          : never;

/**
 * 指定局面（日本語盤面文字列または `Position`）における玉方の合法応手候補を USI タプルで取得する。
 * 手番側（`turn`）を玉方として検証するため、片玉（`v玉` のみ）の日本語盤面・`Position` の双方で正しく動作する。
 * `rules: "tsume"`（デフォルト）では既存の無駄合判定で無駄合打ちを除外し、`rules: "all-defenses"` では全合法応手を返す。
 * 不正入力（`never`・`any`・Union・不正オプション・違法局面）の場合は `never` を返す。
 */
export type DefenseMovesUSI<
  Input extends string | Position,
  Options extends PuzzleOptions = {},
> = IsAny<Input> extends true
  ? never
  : [Input] extends [never]
    ? never
    : IsUnion<Input> extends true
      ? never
      : IsValidPuzzleOptions<Options> extends false
        ? never
        : ResolveDefenderPosition<Input, Options> extends {
              ok: true;
              position: infer Pos extends Position;
            }
          ? EffectiveDefenseMovesForRulesUnchecked<
              Pos,
              ResolveRulesForMoves<Options>
            > extends infer Moves extends readonly Move[]
            ? [Moves] extends [never]
              ? never
              : MovesToUSI<Moves> extends infer USIs extends readonly USIMove[]
                ? USIs
                : never
            : never
          : never;
