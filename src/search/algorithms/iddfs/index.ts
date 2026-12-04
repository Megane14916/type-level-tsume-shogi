/**
 * 既存反復深化 AND/OR 探索（`"iddfs"`）のアルゴリズムモジュールエントリポイント。
 *
 * 既存の探索順序・枝刈り・早期終了・予算消費・全最短初手・変化手順・エラー伝播を
 * 一切変更せず、余分な型再帰フレームを追加しない直接再エクスポートとして `IterativeDeepening` を公開する。
 */
export type {
  HandleSearchAtDepthResult,
  IterativeDeepening,
  IterativeDeepening as RunIDDFS,
} from "../../iterative-deepening";
