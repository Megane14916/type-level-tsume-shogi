import type { Equal, IsUnion } from "../core/types";
import type { Position } from "../position/position";
import type { RunBoundedDFS } from "./algorithms/bounded-dfs";
import type { RunDfPn } from "./algorithms/df-pn";
import type { RunIDDFS } from "./algorithms/iddfs";
import type { RunMemoizedIDDFS } from "./algorithms/memoized-iddfs";
import type { RunPN } from "./algorithms/pn";
import type { NodeBudget } from "./budget";
import type { SearchAlgorithm, SearchRulesMode } from "./types";

/**
 * 内部用：事前検証済みの単一 `SearchAlgorithm` を最小再帰深さで該当アルゴリズムへ振り分ける。
 * - 選択された単一のアルゴリズムブランチのみを遅延評価（インスタンス化）する。
 * - 未知・未実装アルゴリズムへ暗黙フォールバックせず `internal-error` を返す。
 */
export type DispatchSearchAlgorithmUnchecked<
  Algorithm extends SearchAlgorithm,
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = [Algorithm] extends ["iddfs"]
  ? RunIDDFS<Pos, MaxDepth, Budget, Rules, IncludeVariations>
  : [Algorithm] extends ["bounded-dfs"]
    ? RunBoundedDFS<Pos, MaxDepth, Budget, Rules, IncludeVariations>
    : [Algorithm] extends ["memoized-iddfs"]
      ? RunMemoizedIDDFS<Pos, MaxDepth, Budget, Rules, IncludeVariations>
      : [Algorithm] extends ["pn"]
        ? RunPN<Pos, MaxDepth, Budget, Rules, IncludeVariations>
        : [Algorithm] extends ["df-pn"]
          ? RunDfPn<Pos, MaxDepth, Budget, Rules, IncludeVariations>
          : { status: "internal-error"; reason: "unexpected-search-state" };

/**
 * 探索アルゴリズムディスパッチャ（直接呼び出し向けの厳格ガード付き）。
 *
 * - `any`・`never`・曖昧な Union・未実装アルゴリズムが渡された場合は、
 *   暗黙的に `"iddfs"` へフォールバックせず明示的に `internal-error` を返す。
 */
export type DispatchSearchAlgorithm<
  Algorithm extends SearchAlgorithm,
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = [Algorithm] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Equal<Algorithm, any> extends true
    ? { status: "internal-error"; reason: "unexpected-search-state" }
    : IsUnion<Algorithm> extends true
      ? { status: "internal-error"; reason: "unexpected-search-state" }
      : DispatchSearchAlgorithmUnchecked<
          Algorithm,
          Pos,
          MaxDepth,
          Budget,
          Rules,
          IncludeVariations
        >;
