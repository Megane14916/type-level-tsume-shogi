import type { Position } from "../../../position/position";
import type { NodeBudget } from "../../budget";
import type {
  HandleSearchAtDepthResult,
  IterativeDeepening,
} from "../../iterative-deepening";
import type { SearchRulesMode } from "../../types";

/**
 * 既存反復深化 AND/OR 探索（`"iddfs"`）のアルゴリズムモジュールエントリポイント。
 *
 * 既存の探索順序・枝刈り・早期終了・予算消費・全最短初手・変化手順・エラー伝播を
 * 一切変更せず、そのまま `IterativeDeepening` へ接続する。
 */
export type RunIDDFS<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = IterativeDeepening<Pos, MaxDepth, Budget, Rules, IncludeVariations>;

export type { HandleSearchAtDepthResult, IterativeDeepening };
