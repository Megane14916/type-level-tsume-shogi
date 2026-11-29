# ベンチマークデータセット（`benchmarks/datasets/`）

用途別に分離し、外部将棋エンジン（`cshogi 1.3.3` / `python-shogi 1.1.1`）で機械検証したデータセット群です（`manifest.json` version `1.1.0`）。

## 用途別ファイル一覧

| ファイル | 件数 | 用途・局面解釈 | ライセンス |
|---|---:|---|---|
| `rules.json` | 67 | **将棋ルール検証用**（手作成エッジケース 20 局面＋固定シードランダム対局 47 局面） | MIT（自作） |
| `smoke.json` | 16 | **CI・厳格退行ゲート用**（1/3/5/7 手詰・不詰・無駄合い差分 2 問、`all-defenses`/`tsume` 両検証済み＋`ciExpectation` 定義済み） | MIT（自作・リポジトリ内サンプル） |
| `development.json` | 180 | **強制詰み・探索開発用**（主に持ち駒明示・`all-defenses`、`evaluation.json` と正規化非重複） | MIT（自作生成） |
| `evaluation.json` | 182 | **強制詰み固定評価用**（1〜19 手詰＋不詰、`fillDefenderHand: false` 169 問 / `true` 13 問） | MIT（自作生成） |
| `stress.json` | 40 | **高難度・長手数・広分岐ストレス用**（3〜19 手詰＋不詰） | MIT（自作生成） |
| `standard-dev.json` | 100 | **標準詰将棋開発用**（全問 `fillDefenderHand: true`, `rules: "tsume"` 基準＋`all-defenses` 併記、テンプレート単位で `standard-eval` と完全分離） | MIT（自作生成） |
| `standard-eval.json` | 93 | **標準詰将棋固定評価用**（全問 `fillDefenderHand: true`, `rules: "tsume"` 基準＋`all-defenses` 併記） | MIT（自作生成） |
| `manifest.json` | - | 全スプリットの件数・SHA-256 ハッシュ・手数分布・検証件数・シード管理 | MIT |

## 検証コマンド（軽量検証と全件再検証の分離）

```bash
# 軽量検証: スキーマ・SHA-256・ID一意性・分割非重複・検証フラグ内訳・SFEN/smoke手順検証
npm run bench:validate

# 外部エンジンなし検証（CI Job 1 用）
node benchmarks/scripts/validate-dataset.ts --skip-engine

# 全件再検証: 全 611 問の代表手順（701 本）・途中最適性・全不詰 39 問を外部エンジンで再検証
npm run bench:reverify
```

詳細は [docs/benchmarks/dataset.md](../../docs/benchmarks/dataset.md) を参照してください。
