# 外部将棋エンジン連携（`benchmarks/reference/`）

TypeScript 型レベル詰将棋ソルバー（`src/`）とは独立した外部将棋エンジンを用い、ルール・探索結果・代表手順・変化手順・データセット正解を機械検証するためのモジュール群です。

## 選定エンジンとバージョン

| エンジン | バージョン | ライセンス | 役割 |
|---|---|---|---|
| **cshogi**（`cshogi.Board`, `cshogi.DfPn`） | `1.3.3`（Python `3.13.1`） | GPL-3.0（検証ツールとしてサブプロセス実行・`src/` 非組込） | 主検証エンジン。片玉・双玉・後手攻め・打ち歩詰め・反復深化 `DfPn` 探索 |
| **python-shogi**（`shogi.Board`） | `1.1.1` | GPL-3.0（同上） | 副検証エンジン。合法手集合の独立クロスチェック |

## `cshogi 1.3.3` `DfPn` の仕様と結果解釈

実機検証で確認した `cshogi.DfPn` の挙動は以下の通りです:

- `MATE (1)`: 指定 `max_depth` 以内の強制詰みを証明。ただし単一の深い `max_depth` 呼び出しでは `get_pv()` が最短手数より長い手順を返す場合がある（実測確認済み）ため、`d = 1, 3, 5, ...` の反復深化が必須。
- `NO_MATE (2)`: 深さ上限・ノード上限に一度も到達せず反証木が閉じた完全な不詰証明。
- `UNKNOWN (0)`: 深さ上限到達またはノード上限（`searched_node >= max_search_node`）による未確定。
- **`get_pv()` の最適性限界**: 反復深化で `d` 手詰を見つけた場合でも、`get_pv()` は手数 `d` でありながら途中の玉方応手が最長でない手順を返す場合がある（全 611 問再検証で 9〜15 手詰の 8 問で実測検出）。そのため `engine_adapter.py` に各手番で攻め方最短・玉方最長を再選択する `reconstruct_optimal_pv()` を実装しています。
- **全最短初手検証**: `d == 1` は完全判定、`d <= 5` は `ExactAndOrVerifier` で完全判定、`d >= 7` は各王手子局面への `search_andnode(d - 1)` により検証し、ノード上限到達や PV フォールバック発生時は `firstMovesVerified: false` として厳密に区別します。

## ファイル構成

- `engine_adapter.py`: `cshogi` / `python-shogi` ラッパー、`ExactAndOrVerifier`（`docs/tsume-rules.md` 4.2 節の無駄合い判定実装）、`reconstruct_optimal_pv`、途中局面最適性および `solutions`/`variations` 検証機能を備えた Python CLI。
- `adapter.ts`: Node.js ラッパー。タイムアウト（`EngineTimeoutError`）と実行失敗（`EngineExecutionError`）を明確に分離。
- `verify-rules.ts`: 67 局面のルール検証 CLI（欠落・不正型抽出の黙殺禁止、`comparedCount` / `skippedCount` / `pythonShogiCheckedCount` 明示）。
- `verify-solver.ts`: `run.ts` と同一の `evaluator.ts` 共通正誤判定を使用するソルバー比較検証 CLI（初期状態は常に `limit-or-unverified`）。
- `cross-check-dfpn.py`: `cshogi.DfPn` と `ExactAndOrVerifier` の比較検証 CLI（`npm run verify:dfpn`）。

> [!NOTE]
> `ExactAndOrVerifier` と `cshogi.DfPn` はいずれも合法手生成に `cshogi.Board.legal_moves` を共有しているため、両者の比較は「完全に独立したルール実装同士の比較」ではなく「探索アルゴリズム・上限解釈・最短性/最長性の整合性検証」です。ルール自体の独立性は `python-shogi 1.1.1` とのクロスチェックで担保しています。
