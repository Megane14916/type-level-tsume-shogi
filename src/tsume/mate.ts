import type { IsUnion } from "../core/types";
import type { BoardMove, Move, Position } from "../position/position";
import type { IsInCheckUnchecked } from "../rules/check";
import type { GenerateDefenseMovesTupleUnchecked } from "./defense-moves";
import type { FilterUselessInterpositionsUnchecked } from "./useless-interposition";

/**
 * 詰将棋ルールモード（探索エンジン・対話型検証器の双方で共有する単一定義）。
 * - `"tsume"`: 無駄合（証明可能な無駄な打ち合）を除外した詰将棋標準ルール
 * - `"all-defenses"`: 無駄合を含めすべての合法応手を考慮するルール
 */
export type TsumeRulesMode = "tsume" | "all-defenses";

/**
 * 詰み判定の内部エラー理由。
 * 正常な「詰み」「未詰み」およびユーザーの誤答とは厳密に区別する。
 */
export type CheckmateInternalErrorReason =
  | "move-generation-failed"
  | "useless-interposition-filter-failed";

/**
 * 3 状態の詰み判定結果（詰み／未詰み／内部エラー）。
 */
export type CheckmateOutcome =
  | { status: "checkmate" }
  | { status: "not-checkmate" }
  | {
      status: "internal-error";
      reason: CheckmateInternalErrorReason;
    };

/**
 * 指定ルールモードにおける玉方の有効応手タプルを生成する共通ヘルパー（内部用）。
 * - `all-defenses`: `GenerateDefenseMovesTupleUnchecked` の全合法応手
 * - `tsume`: `FilterUselessInterpositionsUnchecked` で無駄合を除外した応手
 * - 合法応手生成や無駄合フィルタリングが `never` になった場合は空タプルと混同せず `never` を返す。
 */
export type EffectiveDefenseMovesForRulesUnchecked<
  P extends Position,
  Rules extends TsumeRulesMode = "tsume",
> = [P] extends [never]
  ? never
  : [Rules] extends [never]
    ? never
    : GenerateDefenseMovesTupleUnchecked<P> extends infer Raw extends readonly Move[]
      ? [Raw] extends [never]
        ? never
        : [Rules] extends ["tsume"]
          ? FilterUselessInterpositionsUnchecked<P, Raw> extends infer Filtered extends readonly Move[]
            ? [Filtered] extends [never]
              ? never
              : Filtered
            : never
          : [Rules] extends ["all-defenses"]
            ? Raw
            : never
      : never;

/**
 * 無駄合フィルタリング済み応手タプルから 3 状態の詰み判定結果を導出する（内部用）。
 * `never` や非タプル配列を空タプル（詰み）や通常応手（未詰み）と混同せず `useless-interposition-filter-failed` を返す。
 */
export type EvaluateCheckmateFromFilteredUnchecked<
  Filtered extends readonly Move[],
> = [Filtered] extends [never]
  ? {
      status: "internal-error";
      reason: "useless-interposition-filter-failed";
    }
  : [Filtered] extends [readonly []]
    ? { status: "checkmate" }
    : [Filtered] extends [readonly [Move, ...readonly Move[]]]
      ? { status: "not-checkmate" }
      : {
          status: "internal-error";
          reason: "useless-interposition-filter-failed";
        };

/**
 * 王手がかかっている検証済み単一局面について、生成済み合法応手タプル `Raw` から
 * 指定ルールモードでの詰み判定を行う共通コア（内部用）。
 * - `Raw` が `never` または非タプルなら `move-generation-failed`。
 * - `Raw` が空タプル `[]` なら `checkmate`。
 * - `rules: "tsume"` で先頭手が盤上応手（`BoardMove` は先頭に生成され無駄合除外の対象外）なら、
 *   無駄合判定や整列を行わずに即座に `not-checkmate` を返す（早期終了）。
 * - 打ち合のみが残る場合のみ `FilterUselessInterpositionsUnchecked` を実行し、
 *   フィルタリング結果が `never` の場合は `useless-interposition-filter-failed` を返す。
 */
export type EvaluateCheckmateInCheckFromRawUnchecked<
  Pos extends Position,
  Rules extends TsumeRulesMode,
  Raw extends readonly Move[],
> = [Raw] extends [never]
  ? { status: "internal-error"; reason: "move-generation-failed" }
  : [Rules] extends [never]
    ? { status: "internal-error"; reason: "move-generation-failed" }
    : [Raw] extends [readonly []]
      ? { status: "checkmate" }
      : [Rules] extends ["tsume"]
        ? [Raw] extends [readonly [infer First extends Move, ...readonly Move[]]]
          ? [First] extends [BoardMove]
            ? { status: "not-checkmate" }
            : EvaluateCheckmateFromFilteredUnchecked<
                FilterUselessInterpositionsUnchecked<Pos, Raw>
              >
          : { status: "internal-error"; reason: "move-generation-failed" }
        : [Rules] extends ["all-defenses"]
          ? [Raw] extends [readonly [Move, ...readonly Move[]]]
            ? { status: "not-checkmate" }
            : { status: "internal-error"; reason: "move-generation-failed" }
          : { status: "internal-error"; reason: "move-generation-failed" };

/**
 * 王手がかかっていることが既に確認済みの単一局面について、指定ルールモードでの詰み判定を行う（内部用）。
 * 探索エンジンの `DefendNode` / `RootDefendNode` 葉ノードのように、直前で `IsInCheckUnchecked` が
 * 確認済みの箇所から二重の王手判定を避けつつ共通判定ロジックを利用するためのエントリポイント。
 */
export type EvaluateCheckmateInCheckUnchecked<
  Pos extends Position,
  Rules extends TsumeRulesMode = "tsume",
> = [Pos] extends [never]
  ? { status: "internal-error"; reason: "move-generation-failed" }
  : GenerateDefenseMovesTupleUnchecked<Pos> extends infer Raw extends readonly Move[]
    ? EvaluateCheckmateInCheckFromRawUnchecked<Pos, Rules, Raw>
    : { status: "internal-error"; reason: "move-generation-failed" };

/**
 * 構造検証済み単一局面において、指定ルールモードでの詰み判定を行う共通関数（内部用）。
 * - 王手されていない局面は応手生成を行わず即座に `{ status: "not-checkmate" }` を返す。
 * - 王手されている局面は `EvaluateCheckmateInCheckUnchecked` を用いて
 *   `checkmate` / `not-checkmate` / `internal-error` の 3 状態を返す。
 */
export type EvaluateCheckmateUnchecked<
  Pos extends Position,
  Rules extends TsumeRulesMode = "tsume",
> = [Pos] extends [never]
  ? { status: "internal-error"; reason: "move-generation-failed" }
  : [Rules] extends [never]
    ? { status: "internal-error"; reason: "move-generation-failed" }
    : IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends infer InCheck
      ? [InCheck] extends [never]
        ? { status: "internal-error"; reason: "move-generation-failed" }
        : [InCheck] extends [true]
          ? EvaluateCheckmateInCheckUnchecked<Pos, Rules>
          : [InCheck] extends [false]
            ? { status: "not-checkmate" }
            : { status: "internal-error"; reason: "move-generation-failed" }
      : { status: "internal-error"; reason: "move-generation-failed" };

/**
 * 構造検証済み単一局面において手番側（玉方）が詰んでいるかを判定する（内部用・全合法応手基準）。
 * 条件: 手番側の玉に王手がかかっており、王手を解除する合法応手が 1 つも存在しないこと。
 * 応手生成結果が `never`（内部エラー）の場合は空タプルと区別し、誤って詰みと判定せず `false` を返す。
 */
export type IsCheckmateUnchecked<P extends Position> =
  EvaluateCheckmateUnchecked<P, "all-defenses"> extends { status: "checkmate" }
    ? true
    : false;

/**
 * 単一局面において手番側が詰んでいるかを判定する。
 * 不正／Union 局面の場合は `false`。
 */
export type IsCheckmate<P extends Position> = [P] extends [never]
  ? false
  : IsUnion<P> extends true
    ? false
    : [P["board"]] extends [never]
      ? false
      : [P["hands"]] extends [never]
        ? false
        : [P["turn"]] extends [never]
          ? false
          : IsUnion<P["board"]> extends true
            ? false
            : IsUnion<P["hands"]> extends true
              ? false
              : IsUnion<P["turn"]> extends true
                ? false
                : IsCheckmateUnchecked<P>;
