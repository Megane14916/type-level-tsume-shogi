# ベンチマークデータセット仕様（Phase 6-A 改訂版 / `manifest v1.1.0`）

## 1. 用途別分類と標準詰将棋・強制詰み問題の違い

本リポジトリでは、用途と局面解釈の違いを明確にするためデータセットを以下の 4 系統に分離しています（100% 自作生成およびリポジトリ内サンプル、ライセンス: MIT、無断転載・再配布なし）。

| 系統 | ファイル | 局面解釈の主軸 | 目的 |
|---|---|---|---|
| **将棋ルール検証** | `rules.json`（67 局面） | SFEN 記載どおり | 合法手・王手・応手・詰み・指し手適用の正確性検証 |
| **厳格 CI スモーク** | `smoke.json`（16 問） | 両モード検証済み（`all-defenses` & `tsume`、`ciExpectation` 付き） | CI 退行検出・無駄合い差分確認 |
| **強制詰み問題群** | `development.json`（180 問）, `evaluation.json`（182 問）, `stress.json`（40 問） | 主に持ち駒明示（`evaluation`: `fillDefenderHand: false` 169 問 / `true` 13 問）、`all-defenses` 検証済み | 探索性能・長手数（〜19 手詰）・広分岐・不詰証明の評価 |
| **標準詰将棋問題群** | `standard-dev.json`（100 問）, `standard-eval.json`（93 問） | **全問 `fillDefenderHand: true`**（玉方残り駒補完あり）、**`rules: "tsume"`**（無駄合い除外）基準＋`all-defenses` 併記 | 実戦的な詰将棋仕様下での求解性能・合駒負荷の評価 |

## 2. 全スプリットの手数分布と SHA-256

| スプリット | 合計 | 1手 | 3手 | 5手 | 7手 | 9手 | 11手 | 13手 | 15手 | 19手 | 不詰 | `tsume`検証済 / 未検証 | SHA-256（先頭 12 桁） |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `smoke.json` | 16 | 7 | 3 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 3 | 16 / 0 | `975d239a7ace` |
| `development.json` | 180 | 27 | 36 | 36 | 28 | 15 | 12 | 6 | 1 | 3 | 16 | （`all-defenses` 180 / 0） | `669e5a27880d` |
| `evaluation.json` | 182 | 28 | 37 | 36 | 28 | 15 | 12 | 6 | 1 | 3 | 16 | （`all-defenses` 182 / 0） | `cbb386687cb7` |
| `stress.json` | 40 | 0 | 2 | 3 | 5 | 6 | 6 | 4 | 4 | 6 | 4 | （`all-defenses` 40 / 0） | `a1d9243a193f` |
| `standard-dev.json` | 100 | 15 | 25 | 25 | 15 | 10 | 6 | 3 | 1 | 0 | 0 | **58 / 42**（※） | `787cdec46d29` |
| `standard-eval.json` | 93 | 15 | 25 | 25 | 15 | 10 | 2 | 1 | 0 | 0 | 0 | **51 / 42**（※） | `e8ebafc2e31e` |
| **詰将棋合計** | **611** | **92** | **128** | **127** | **92** | **56** | **38** | **20** | **7** | **12** | **39** | - | - |
| `rules.json` | 67 | - | - | - | - | - | - | - | - | - | - | - | `565f1dac1da9` |

（※）標準詰将棋（`standard-dev` / `standard-eval`）では、全 193 問について `expected["all-defenses"]` を `cshogi.DfPn` で厳密検証済みです。一方 `expected.tsume` は `ExactAndOrVerifier(rules="tsume")` が予算内で厳密証明できた **109 問**（`dev 58 + eval 51`）のみ検証済みとし、長手数・玉方大量持ち駒のため予算超過した **84 問**（`dev 42 + eval 42`）は無理に検証済みとせず、正直に `status: "unverified"` を記録しています。

## 3. 多様性と `dev` / `eval` の分離方針

- **既存強制詰み（`development` vs `evaluation`）**: 左右反転・先後反転（180度回転＋駒色反転）不変の正規化キー（`canonicalPositionKey`）による完全非重複を `npm run bench:validate` で機械検証。なお既存セットでは同一生成テンプレート由来の別局面が双方に含まれるため、その制約を明記した上でバージョン互換性を維持しています。
- **新規標準詰将棋（`standard-dev` vs `standard-eval`）**:
  - **生成テンプレート単位で完全分離**（`validate-dataset.ts` でテンプレート重複も機械禁止）:
    - `standard-dev` 専用（4 テンプレート）: `std-dev-corner-cage`, `std-dev-mid-fortress`, `std-dev-corridor-chase`, `std-dev-white-and-dual`
    - `standard-eval` 専用（4 テンプレート）: `std-eval-edge-ladder`, `std-eval-back-rank-net`, `std-eval-elevator-long`, `std-eval-interpose-motif`
  - 既存の `smoke` / `development` / `evaluation` / `stress` とも正規化キーで完全非重複です。
  - なお現状の標準詰将棋はすべて自作の人工生成問題であり、人間創作の古典詰将棋集（作意手順付き）は未収録です（将来拡張対象）。

## 4. 正解データが保証する範囲と検証状態の区分

`npm run bench:validate` および `npm run bench:reverify` は以下の検証状態を区別して集計します（全 611 問の最新集計: `benchmarks/results/dataset-reverify.json`）:

- **SFEN 構文・外部エンジン妥当性確認済み**: `611 / 611`
- **主評価モードにおける期待詰み問題（`expectedSolvedTotal`）**: `488`（うち `forcedMateProven: 488`, `shortestVerified: 488`, `firstMovesVerified: 488`）
- **期待不詰問題（`expectedNoMateTotal`）**: `39`（うち `noMateProven: 39`）
- **主評価モード未検証（`unverified`）**: `84`（`standard-dev` 42 問＋`standard-eval` 42 問の `tsume` モード）
- **全件再検証（`bench:reverify`）実測**: 代表手順 **701 本**（合法性・連続王手・最終詰み・途中局面最適性チェック含む）および全不詰 **39 問**の再証明が **0 エラー**で通過。
- **無駄合いに関する注意**: 本プロジェクトの `rules: "tsume"` は `docs/tsume-rules.md` 4.2 節の「限定的な無駄合い判定（玉逃げ・移動合・王手駒取りが存在しない局面で、攻め方が直後に取って即詰みとなる打ち合のみ除外）」であり、人間創作詰将棋における高度な無駄合い判断（複数手先の同形反復的無駄合い等）とは厳密に区別されます。
