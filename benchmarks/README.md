# ベンチマーク・外部検証基盤（`benchmarks/`）

TypeScript の型システムのみで動作する詰将棋ソルバー（`src/`）について、以下を客観的・再現可能に評価するための独立ハーネスです。

- **外部将棋エンジン（`cshogi 1.3.3` / `python-shogi 1.1.1`）によるルール・ソルバー正確性検証**
- **外部検証済みの詰将棋・ルール検証データセット管理**
- **1問題ごとの独立 `tsc` プロセスによる性能・コンパイラ制限計測**
- **レポート生成および Phase 6-B 最適化前後の定量比較**

> [!IMPORTANT]
> `src/` は 100% 純粋な型レベル TypeScript を維持します。Node.js / Python の実行時コードは `benchmarks/` 配下の検証・データセット生成・計測ツールに限定し、ソルバー本体には一切組み込みません。

## ディレクトリ構成

```text
benchmarks/
├── datasets/                  # 外部エンジン検証済みデータセット（smoke/development/evaluation/stress/rules/manifest）
├── reference/                 # 外部将棋エンジン連携（engine_adapter.py, adapter.ts, verify-rules.ts, verify-solver.ts）
├── scripts/                   # 計測・検証・集計 CLI（run.ts, report.ts, compare.ts, validate-dataset.ts, generate_datasets.py 等）
├── tests/                     # ベンチマーク基盤のユニットテスト（bench.test.ts）
├── results/                   # 計測結果・ベースライン生データ（baseline/ 等）
└── generated/                 # 1問題ごとの一時生成 TS ファイル（.gitignore 対象）
```

## 主なコマンド

| コマンド | 用途 |
|---|---|
| `npm run verify:rules` | 67 局面で `GenerateLegalMoves` / 王手 / 応手 / `IsInCheck` / `IsCheckmate` / `ApplyMoves` を `cshogi`・`python-shogi` と比較検証 |
| `npm run verify:solver` | `Solve` の結果（詰み・不詰・最短手数・最短初手・解答手順合法性）を `cshogi` と比較検証 |
| `npm run bench:validate` | 全データセットのスキーマ・SHA-256 ハッシュ・重複・`development`/`evaluation` 非重複・外部エンジン妥当性を検証 |
| `npm run bench:smoke` | `smoke` データセット（16 問）のデフォルトプリセット計測（CI / スモーク確認用） |
| `npm run bench:quick` | `evaluation` の先頭 20 問を素早く計測 |
| `npm run bench -- <opts>` | 任意のデータセット・プリセット・オプションでベンチマーク実行 |
| `npm run bench:report -- <dir>` | 保存済み結果から Markdown / JSON 集計レポートを生成 |
| `npm run bench:compare -- <before> <after>` | 2 回の計測結果を同一問題・同一設定で比較（Phase 6-B 最適化評価用） |
| `npm run test:bench` | ベンチマーク基盤のユニットテスト（`node --test`）を実行 |

## `npm run bench` の主なオプション

```bash
node benchmarks/scripts/run.ts \
  --dataset evaluation \
  --preset default \          # default(7/500) | small(9/1000) | medium(15/5000) | large(25/10000) | stress(51/100000)
  --rules all-defenses \      # all-defenses | tsume
  --timeout 30000 \           # 1問題あたりのタイムアウト(ms)
  --jobs 1 \                  # 並列数（正確な時間計測は 1 を推奨）
  --repeats 1 \               # 繰り返し回数（>1 で中央値を採用）
  --out benchmarks/results/my-run \
  --resume                    # 同一 fingerprint の中断結果を安全に再開
```

詳細は以下のドキュメントを参照してください。

- [評価方法論](../docs/benchmarks/methodology.md)
- [データセット仕様](../docs/benchmarks/dataset.md)
- [外部エンジン検証結果](../docs/benchmarks/correctness.md)
- [Phase 6-A ベースライン計測結果](../docs/benchmarks/baseline.md)
