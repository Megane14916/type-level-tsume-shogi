# ベンチマーク・外部検証基盤（`benchmarks/`）

TypeScript の型システムのみで動作する詰将棋ソルバー（`src/`）について、正確性検証・検証済みデータセット管理・独立 `tsc` プロセス計測・厳格 CI 退行検出・Phase 6-B 最適化前後比較を行う独立ハーネスです。

> [!IMPORTANT]
> `src/` は 100% 純粋な型レベル TypeScript を維持します。Node.js / Python の実行時コードは `benchmarks/` 配下の検証・データセット生成・計測ツールに限定し、ソルバー本体には一切組み込みません。

## ディレクトリ構成

```text
benchmarks/
├── datasets/                  # 検証済みデータセット（smoke / development / evaluation / stress / standard-dev / standard-eval / rules / manifest）
├── reference/                 # 外部将棋エンジン連携（engine_adapter.py, adapter.ts, verify-rules.ts, verify-solver.ts, cross-check-dfpn.py）
├── scripts/                   # 計測・検証・集計 CLI（run.ts, hashes.ts, dataset_io.py, evaluator.ts, report.ts, compare.ts, validate-dataset.ts, migrate-baseline-meta.ts, diagnostics.ts, tsc-runner.ts 等）
├── tests/                     # ベンチマーク基盤・正誤判定・比較・CI 厳格モードの回帰テスト（bench.test.ts）
├── results/                   # 計測結果・アーカイブ（baseline-v1/, baseline-v2/, verify-*.json, dfpn-vs-andor.json, dataset-reverify.json）
└── generated/                 # 1問題ごとの一時生成 TS ファイル（.gitignore 対象）
```

## 主なコマンド

| コマンド | 用途 |
|---|---|
| `npm run verify:rules` | 67 局面で `GenerateLegalMoves`・王手・応手・`IsInCheck`・`IsCheckmate`・`ApplyMoves` を `cshogi` / `python-shogi` と厳密照合 |
| `npm run verify:solver` | `Solve` の抽出結果を `evaluator.ts` 共通判定＋`cshogi` で比較検証（`all-defenses` / `tsume`） |
| `npm run verify:dfpn` | `cshogi.DfPn` と独立 Python `ExactAndOrVerifier` のクロスチェック（10 カテゴリ 71 局面） |
| `npm run bench:validate` | 軽量データセット検証（manifest SHA-256、スキーマ、ID 一意性、分割非重複、検証フラグ内訳、SFEN・smoke 手順チェック） |
| `npm run bench:reverify` | 全問題（611 問）の代表手順合法性・終端詰み・途中最適性・不詰証明を再検証し、未検証項目を分離記録（`--reverify-ground-truth` で最短手数・全最短初手の独立再計算にも対応） |
| `npm run bench:smoke -- --strict` | `smoke` 16 問の厳格 CI 退行ゲート（既知正常系の退行・抽出失敗・`internal-error`・0 問評価を非ゼロ終了で検出） |
| `npm run bench:standard` | 標準詰将棋評価セット `standard-eval`（93 問、`fillDefenderHand: true`, `rules: "tsume"`）を計測 |
| `npm run bench -- <opts>` | 任意データセット・プリセット・オプションでベンチマーク実行 |
| `npm run bench:report -- <dir>` | 分母分子つき 14 指標・手数/補完/ルール/テンプレート/タグ別レポートを生成 |
| `npm run bench:compare -- <before> <after> --strict` | 同一問題・同一条件での厳密最適化比較（責務別ハッシュ管理；`--allow-config-difference` / `--allow-env-difference` / `--allow-legacy-format` を明示分離） |
| `npm run test:bench` | 評価基盤の回帰テスト（`node --test`, 20 テスト：LF/CRLF ハッシュ統一・実ファイル変更ハッシュ検出含む）を実行 |

## `npm run bench` の主なオプション

```bash
node benchmarks/scripts/run.ts \
  --dataset evaluation \
  --preset default \             # default(7/500) | small(9/1000) | medium(15/5000) | large(25/10000) | stress(51/100000)
  --rules all-defenses \         # all-defenses | tsume
  --fill-defender-hand auto \    # auto（各問題固有） | true | false
  --timeout 20000 \              # 性能測定プロセスのタイムアウト(ms)
  --extract-timeout 30000 \      # 解答抽出プロセスのタイムアウト(ms)（省略時は --timeout と同値）
  --jobs 1 \                     # 並列数（正確な計測は 1 を推奨）
  --repeats 1 \                  # 繰り返し回数（途中失敗時は失敗を隠蔽せず記録）
  --strict \                     # CI 退行検出用の厳格検証モード
  --out benchmarks/results/my-run
```

詳細ドキュメント:
- [評価方法論・正誤判定・エラー分類・比較規約](../docs/benchmarks/methodology.md)
- [データセット仕様（強制詰み＋標準詰将棋）](../docs/benchmarks/dataset.md)
- [外部エンジン仕様調査・検証結果](../docs/benchmarks/correctness.md)
- [ベースライン計測結果（v1 保全・v2 最新・標準詰将棋）](../docs/benchmarks/baseline.md)
