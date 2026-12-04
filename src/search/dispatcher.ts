import type { Equal, IsUnion } from "../core/types";
import type { Position } from "../position/position";
import type { RunIDDFS } from "./algorithms/iddfs";
import type { NodeBudget } from "./budget";
import type { SearchAlgorithm, SearchRulesMode } from "./types";

/**
 * 探索アルゴリズムディスパッチャ。
 *
 * - 選択された単一の `SearchAlgorithm` に対応する実装ブランチのみを遅延評価（インスタンス化）する。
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
> = Equal<Algorithm, any> extends true
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : [Algorithm] extends [never]
    ? { status: "internal-error"; reason: "unexpected-search-state" }
    : IsUnion<Algorithm> extends true
      ? { status: "internal-error"; reason: "unexpected-search-state" }
      : [Algorithm] extends ["iddfs"]
        ? RunIDDFS<Pos, MaxDepth, Budget, Rules, IncludeVariations>
        : { status: "internal-error"; reason: "unexpected-search-state" };
