# 正確性検証レポート（Phase 6-A 改訂版）

本ドキュメントは、Phase 6-A における残存正確性問題の修正、外部将棋エンジン（`cshogi 1.3.3` / `python-shogi 1.1.1`）の仕様検証、`DfPn` と独立 `ExactAndOrVerifier` のクロスチェック、ルール検証、ソルバー比較検証、および全データセット再検証の結果を記録します。

## 1. 残存正確性問題の修正（`never` と空タプルの厳密分離）

- `src/search/types.ts`: `InternalErrorReason` に `"move-generation-failed"` を追加。
- `src/tsume/mate.ts`: `IsCheckmateUnchecked` で `[Moves] extends [never]` を明示的に `false` とし、生成失敗を詰みと誤認しないよう修正。
- `src/tsume/useless-interposition.ts`: `HasNoNonDropDefenses`・`FilterUselessInterpositionsUnchecked`・`FilterUselessInterpositionsSafe` で `never` と `readonly []`、および判定結果 `never` を厳密分離。
- `src/search/and-or.ts`: `GenerateDefenseMovesForRules`・3 値葉判定（`"mate" | "has-defense" | "error"`、先頭で `[LeafState] extends [never]` をガード）・内部専用 `DispatchAttackMoves` / `DispatchDefenseMoves` により、`never`（`internal-error`）と `readonly []`（`no-mate` / `mate`）を分離。
- `tests/search/internal-error.test.ts`: 回帰テストを追加。

## 2. 外部エンジン（`cshogi 1.3.3` `DfPn`）の仕様調査と実機検証

`cshogi 1.3.3` の `DfPn` を実局面・データセット上で実験検証し、以下の仕様・制約を確認しました:

1. **`result` の意味**:
   - `MATE (1)`: `set_max_depth(d)` 以内の強制詰みを証明。
   - `NO_MATE (2)`: 深さ上限・ノード上限に一度も到達せず反証木が閉じた**完全な不詰証明**。`max_depth < mateIn` の詰みあり局面（`evaluation.json` の 5〜19 手詰で検証）で `NO_MATE` を誤返却したケースは **0 件**。
   - `UNKNOWN (0)`: 深さ上限到達、または `searched_node >= max_search_node` による未確定。
2. **反復深化の必須性**: 単一の深い `max_depth` 呼び出しでは `get_pv()` が最短手数より長い手順を返すケースを実測確認（例: `eval-m5-001` は 5 手詰だが `max_depth=9` 単独探索では 7 手 PV を返却）。したがって `d = 1, 3, ..., max_depth` の反復深化が必須。
3. **`get_pv()` の途中局面非最適性**: 反復深化で最短手数 `d` を特定した場合でも、`get_pv()` は手数 `d` でありながら途中の玉方応手が最長でない手順を返す場合がある。実際、全 611 問に対する新設の途中最適性検証（`bench:reverify`）により、**9〜15 手詰の 8 問**（`dev-m11-006..008`, `eval-m11-009..010`, `eval-m15-001`, `stress-m13-004`, `std-dev-m9-007`）でこの現象を機械検出した。
   - 対策: `engine_adapter.py` に各手番で攻め方最短・玉方最長を再選択する `reconstruct_optimal_pv()` を実装し、8 問すべての代表手順をミニマックス最適な手順へ差し替え、全 611 問の `bench:reverify` で **0 エラー**を確認（`mateIn` / `firstMoves` 自体は全 8 問とも正当であったことを確認済み）。
4. **全最短初手（`firstMovesVerified`）の厳密化**: 子局面 `search_andnode(d - 1)` がノード上限に到達した場合や、`firstMoves` 空から `pv[0]` へフォールバックした場合は必ず `firstMovesVerified: false` とするよう修正。

## 3. `cshogi.DfPn` と独立 `ExactAndOrVerifier` の比較結果（`npm run verify:dfpn`）

- **結果ファイル**: `benchmarks/results/dfpn-vs-andor.json`（実行時間 `1.19s`）
- **対象**: 全 10 カテゴリ **71 局面**（`mate-1`: 8, `mate-3`: 10, `mate-5`: 10, `mate-7`: 6, `multiple-first-moves`: 8, `no-mate`: 8, `depth-limit-probe`: 6, `node-limit-probe`: 6, `dual-king`: 6, `white-attacker`: 3）
- **結果**:
  - **矛盾・不一致（`disagreements`）**: **0 / 71**
  - 両者が確定解を得た全局面（`mate-1`, `mate-3`, `mate-5`, `mate-7` 4 問, `multiple-first-moves`, `no-mate` 3 問, `dual-king`, `white-attacker`）で、詰みの有無・最短手数・全最短初手集合・不詰証明が **100% 一致**。
  - `depth-limit-probe`（6/6）・`node-limit-probe`（6/6）はいずれも両者が上限到達として整合。
  - `DfPn` が解いた **51/51 局面**すべての PV が途中局面最適性検証（`optimalityStatus === "verified"`）に合格。
- **検証範囲の制約**: 両検証器は合法手生成に共通して `cshogi.Board.legal_moves` を使用しているため、完全に独立した将棋ルール実装同士の比較ではない（ルール実装の独立性は下記の `python-shogi` 照合で検証）。

## 4. ルール実装の厳密検証結果（`npm run verify:rules`）

- **検証ツール**: `benchmarks/reference/verify-rules.ts`（欠落・不正型抽出の黙殺禁止・`comparedPositions` / `skippedPositions` / `pythonShogiCheckedCount` 明示）
- **結果ファイル**: `benchmarks/results/verify-rules.json`

| 検証項目 | 比較件数 | スキップ | 不一致 | 一致率 |
|---|---:|---:|---:|---:|
| 対象局面（67 局面: 手作成 20＋ランダム 47） | 67 | 0 | **0** | **100.0%** |
| 全合法手集合（`GenerateLegalMoves` vs `cshogi`） | 2,722 手 | 0 | **0** | **100.0%** |
| 副エンジン独立照合（`cshogi` vs `python-shogi 1.1.1`） | 67 局面 | 0 | **0** | **100.0%** |
| 王手生成（`GenerateAttackMovesTuple`） | 122 手 | 0 | **0** | **100.0%** |
| 王手回避手生成（`GenerateDefenseMovesTuple`） | 91 手 | 0 | **0** | **100.0%** |
| 指し手適用後の盤面・両持ち駒・手番（`ApplyMoves`） | 116 手 | 0 | **0** | **100.0%** |

## 5. ソルバー比較検証結果（`npm run verify:solver`、共通 `evaluator.ts` 使用）

- `smoke.json`（`all-defenses` + `tsume` 両モード計 32 件、`maxDepth=7, maxNodes=500` → `benchmarks/results/verify-solver.json`）:
  - **完全一致 (`matched`): 30 / 32**
  - **不一致 (`mismatched`): 0 / 32**
  - **制限到達 (`limitedOrUnverified`): 2 / 32**（`smoke-m7-corridor-gold` が両モードで `node-limit`）
  - **エラー・比較不能 (`errorOrUncomparable`): 0 / 32**
  - 無駄合い差分 2 問（`smoke-interpose-useless`: `3手→1手`、`smoke-interpose-distant`: `5手→1手`）がいずれも両モードで完全一致。
- `smoke-variations`（`variations: true`, 6 問）: 全 6 問合格（うち詰み 5 問で `solutions`・`variations` の合法性・連続王手・終端詰み・残持ち駒・初手/玉方応手網羅性の検証を通過、不詰 1 問は `no-mate` 一致）。**未検証範囲**: 各変化手順途中のミニマックス最適性（強制詰み・攻め方最短・玉方最長）および 2 手目以降の下位変化は外部検証対象外（`variationsValidation.unverifiedParts` に明示記録）。
- `development.json` 先頭 25 問（`all-defenses` → `benchmarks/results/verify-solver-dev.json`）: **25/25 完全一致（不一致 0 件）**。
- `evaluation.json` 全 182 問および `standard-eval.json` 全 93 問の v2 ベースライン計測でも、確定解答の誤答（`incorrect`）およびスキーマ違反（`schemaErrors`）は **0 件**。

## 6. 全データセット再検証の保証範囲と実測結果（`npm run bench:reverify`）

`benchmarks/scripts/validate-dataset.ts --reverify-all`（結果保存先：`benchmarks/results/dataset-reverify.json`）では、データセット保存メタデータ（`DatasetMetadataBreakdown`）と今回実際に外部エンジンで再検証した結果（`ReverificationBreakdown`）を分離し、未検証項目を検証済みとして合算しません。

| 検証状態（`all-solutions` モード実測） | 件数 | 備考 |
|---|---:|---|
| 対象代表手順（`checkedSolutions`） | 701 | 全 611 問の `all-defenses` / `tsume` 期待詰み手順 |
| 代表手順の合法性（`representativeLineLegal`） | **701 / 701** | 連続王手含む全手合法 |
| 終端局面の詰み（`terminalCheckmate`） | **701 / 701** | 終端で玉方有効応手 0 |
| 途中局面の最適性：検証済み（`intermediateOptimalityVerified`） | **677 / 701** | 攻め方最短・玉方最長を確認 |
| 途中局面の最適性：未検証（`intermediateOptimalityUnverified`） | **24 / 701** | すべて 13〜19 手詰で `optimality_max_nodes=40,000` 上限到達（検証済みに含めず警告・一覧記録） |
| 途中局面の最適性：不一致（`intermediateOptimalityMismatch`） | **0 / 701** | — |
| 不詰証明の再検証（`noMateProven / noMateReverified`） | **39 / 39** | 全 39 問で `noMateProven: true` を再確認 |
| 強制詰み・最短手数・全最短初手の独立再計算（`groundTruthRecomputed`） | `false`（0 件） | `--reverify-all` では未実施。全問の独立再計算を行う場合は `--reverify-ground-truth` モードを使用 |
