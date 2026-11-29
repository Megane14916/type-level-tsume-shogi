# ベンチマークデータセット（`benchmarks/datasets/`）

外部将棋エンジン（`cshogi 1.3.3` / `python-shogi 1.1.1`）によって機械検証済みの詰将棋および将棋ルール検証データセットです。

## ファイル一覧

| ファイル | 件数 | 用途 | ライセンス |
|---|---:|---|---|
| `smoke.json` | 16 | CI・スモーク検証用（1/3/5/7 手詰・不詰・無駄合い差・双玉・後手攻め・打ち歩詰め回避） | MIT（自作・リポジトリ内サンプル） |
| `development.json` | 180 | 開発・分析・Phase 6-B 最適化試行用（`evaluation.json` と完全非重複） | MIT（自作生成） |
| `evaluation.json` | 182 | 固定評価セット（Phase 6-A ベースラインおよび Phase 6-B 最適化前後比較の基準） | MIT（自作生成） |
| `stress.json` | 40 | 高難度・長手数（〜19 手詰）・広分岐・双玉・遠距離合駒ストレスセット | MIT（自作生成） |
| `rules.json` | 67 | 将棋ルール検証用（手作成エッジケース 20 局面＋固定シードランダム対局 47 局面） | MIT（自作生成） |
| `manifest.json` | - | 全ファイル件数・SHA-256 ハッシュ・手数分布・タグ分布・生成シード・エンジン版管理 | MIT |

## 検証・再生成

```bash
# スキーマ・SHA-256・ID 一意性・dev/eval 非重複・cshogi 妥当性チェック
npm run bench:validate

# 固定シード（seed=42）からの完全再生成
npm run bench:generate
```

詳細な設計方針・手数分布・タグ構成・重複排除ルールは [docs/benchmarks/dataset.md](../../docs/benchmarks/dataset.md) を参照してください。
