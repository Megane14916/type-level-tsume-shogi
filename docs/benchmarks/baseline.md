# Phase 6-A ベースライン計測結果

本ドキュメントは、Phase 6-B（最適化）開始前の現状ソルバーについて、独立 `tsc` プロセス（`--jobs 1`）で実測したベースライン性能と限界点を記録します。記載する数値はすべて `benchmarks/results/baseline/` に保存された生データ（JSON / JSONL / CSV）の実測値です。

## 1. 計測環境と前提条件

| 項目 | 値 |
|---|---|
| TypeScript | `7.0.2`（`tsgo` ネイティブバイナリ） |
| Node.js | `v26.13.1` |
| OS | `win32 10.0.26200 (x64)` |
| CPU | `12th Gen Intel(R) Core(TM) i7-1255U` |
| 総メモリ | `15.69 GB` |
| 外部検証エンジン | `cshogi 1.3.3` / `python-shogi 1.1.1`（Python `3.13.1`） |
| 並列数 | `--jobs 1`（CPU 競合なしの単独逐次計測） |
| ベースライン対象データセット | `benchmarks/datasets/evaluation.json`（全 182 問、SHA-256: `aa98e16b7858`）ほか |

### コンパイラ起動・import オーバーヘッド基準値（`eval-default/meta.json` 実測値）

| 基準ファイル | `processTimeMs` | `totalTimeSec` | `checkTimeSec` | `Types` | `Instantiations` | `Memory used` |
|---|---:|---:|---:|---:|---:|---:|
| 空ファイル（`export type _Empty = true;`） | `129.08 ms` | `0.042 s` | `null`（未出力） | `340` | `0` | `24,564 KB` |
| `src/` を `import type` のみ（探索なし） | `1,327.85 ms` | `1.171 s` | `1.125 s` | `102,187` | `424,108` | `187,454 KB` |

> [!NOTE]
> `src/` の型定義ロードのみで約 `1.17 秒`（`102,187 Types`, `424,108 Instantiations`, `187 MB`）の固定コストが発生します。そのため 1 手詰の計測値（約 `1.3〜1.5 秒`）の大半はモジュール読込コストです。

## 2. `evaluation.json`（全 182 問）`default` プリセット計測結果

- **設定**: `preset=default`（`maxDepth: 7, maxNodes: 500`）, `rules="all-defenses"`, `variations: false`, `timeout: 20000ms`, `jobs: 1`
- **生データ**: `benchmarks/results/baseline/eval-default/`（`results.json`, `results.csv`, `report.md`, `meta.json`）

### 2.1 全体サマリー

| 分類（`category`） | 件数 | 割合 |
|---|---:|---:|
| `correct` | **82** | **45.1%** |
| `incorrect` | **0** | **0.0%** |
| `node-limit` | **60** | **33.0%** |
| `compiler-limit`（`TS2589`） | **39** | **21.4%** |
| `compiler-error`（`.d.ts` 抽出タイムアウト） | **1** | **0.5%** |
| `depth-limit` / `timeout` / `out-of-memory` / `internal-error` | **0** | **0.0%** |

- **正解のみ（82 問）**:
  - `processTimeMs` 中央値 `1,623 ms`（p90 `4,208 ms`）
  - `checkTimeSec` 中央値 `1.37 s`
  - `Instantiations` 中央値 `2,015,953`
  - `Memory used` 中央値 `221,378 KB`（約 `216 MB`）
- **特記**: `eval-nomate-015` の 1 件は性能計測（`--noEmit`）自体が `12,346 ms`（`13,194,453 instantiations`）で正常終了したものの、後段の `.d.ts` 型抽出ラッパー（`Expand<Answer>`）が抽出タイムアウトしたため `compiler-error` に分類されています。

### 2.2 手数別ブレークダウン

| 手数 | 問題数 | 正解 | 正解率 | 不正解 | Depth制限 | Node制限 | Comp制限 (`TS2589`) | Timeout | 正解 Check 中央値 (s) | 正解 Inst 中央値 | 正解 Mem 中央値 (KB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1 手詰** | 28 | 28 | **100.0%** | 0 | 0 | 0 | 0 | 0 | 1.17 | 623,190 | 198,345 |
| **3 手詰** | 37 | 35 | **94.6%** | 0 | 0 | 0 | 2 | 0 | 1.48 | 2,489,595 | 230,557 |
| **5 手詰** | 36 | 13 | **36.1%** | 0 | 0 | 11 | 12 | 0 | 4.01 | 9,474,007 | 322,430 |
| **7 手詰** | 28 | 0 | **0.0%** | 0 | 0 | 21 | 7 | 0 | - | - | - |
| **9 手詰** | 15 | 0 | **0.0%** | 0 | 0 | 11 | 4 | 0 | - | - | - |
| **11 手詰** | 12 | 0 | **0.0%** | 0 | 0 | 5 | 7 | 0 | - | - | - |
| **13 手詰** | 6 | 0 | **0.0%** | 0 | 0 | 4 | 2 | 0 | - | - | - |
| **15 手詰** | 1 | 0 | **0.0%** | 0 | 0 | 0 | 1 | 0 | - | - | - |
| **17+ (19 手詰)** | 3 | 0 | **0.0%** | 0 | 0 | 2 | 1 | 0 | - | - | - |
| **不詰 (`no-mate`)** | 16 | 6 | **37.5%** | 0 | 0 | 6 | 3 | 0 | 2.48 | 5,238,596 | 269,264 |

### 2.3 特徴タグ別の傾向

| タグ | 問題数 | 正解 | 正解率 | Node制限 | Comp制限 | 正解 Check 中央値 (s) | 正解 Inst 中央値 |
|---|---:|---:|---:|---:|---:|---:|---:|
| `drop-pawn-mate-avoidance` | 5 | 5 | 100.0% | 0 | 0 | 1.13 | 616,866 |
| `multiple-first-moves` | 69 | 43 | 62.3% | 14 | 12 | 1.23 | 806,671 |
| `high-attack-branching` | 39 | 24 | 61.5% | 7 | 8 | 1.47 | 2,619,352 |
| `single-line` | 59 | 33 | 55.9% | 16 | 10 | 1.70 | 3,109,104 |
| `extra-pieces` | 93 | 48 | 51.6% | 25 | 19 | 1.47 | 2,466,794 |
| `dual-king` | 12 | 5 | 41.7% | 7 | 0 | 1.10 | 609,646 |
| `distant-interposition` | 19 | 4 | 21.1% | 6 | 9 | 2.48 | 5,238,596 |
| `move-interposition` | 5 | 1 | 20.0% | 4 | 0 | 3.25 | 6,500,935 |
| `interposition` | 49 | 7 | 14.3% | 27 | 15 | 2.63 | 5,376,281 |
| `promotion-choice` | 23 | 1 | 4.3% | 13 | 9 | 1.93 | 3,385,896 |

## 3. `smoke.json`（16 問）ベースラインおよび `rules` / `variations` 比較

### 3.1 `smoke` デフォルト比較（`all-defenses` vs `tsume`）

| 実行 | 生データディレクトリ | `correct` | `unverified` | `node-limit` | `compiler-limit` | `incorrect` |
|---|---|---:|---:|---:|---:|---:|
| `smoke` / `all-defenses` | `benchmarks/results/baseline/smoke-default/` | **15** | 0 | 1 | 0 | **0** |
| `smoke` / `tsume` | `benchmarks/results/baseline/smoke-tsume/` | **15** | 0 | 1 | 0 | **0** |

特に遠距離連続無駄合い問題 `smoke-interpose-distant` では、`all-defenses`（5 手詰: `5,312,581 instantiations`, `5,747 ms`）に対し、`tsume`（1 手詰: `791,763 instantiations`, `1,517 ms`）では無駄合い除外によりインスタンス化回数が約 **1/6.7** に削減されることも確認できました。

### 3.2 `variations: false` vs `variations: true` 比較（`smoke` 6 問）

`npm run bench:compare -- benchmarks/results/baseline/smoke-default benchmarks/results/baseline/smoke-variations` による同一 6 問（1 手詰 3 問・3 手詰 1 問・5 手詰 1 問・不詰 1 問）の比較結果:

| 指標 | `variations: false` 中央値 | `variations: true` 中央値 | 変化率 |
|---|---:|---:|---:|
| `Instantiations` | `695,413` | `695,460` | **+0.01%** |
| `Types` | `114,633` | `114,679` | **+0.04%** |
| `Memory used (KB)` | `199,319.5` | `199,362` | **+0.02%** |
| `checkTimeSec` | `1.414 s` | `2.5535 s` | +80.59%（単発計測の実行揺らぎ含む） |

**所見**: `src/search/and-or.ts` の `RootDefendNode` は `[IncludeVariations] extends [false]` のとき `DefendNode` へ直接委譲して変化木構築を省略する設計になっています。上記 6 問で中央値差が `+0.01%` にとどまったのは、対象 6 問のうち 5 問が 1 手詰・一本道 3 手詰・不詰であり、実質的に複数変化分岐を持つ 5 手詰（`smoke-m5-example`）でも `2,692,574 → 2,697,269`（`+4,695 instantiations`, `+0.17%`）程度の増分にとどまるためです。

## 4. プリセット別スケーリング計測（`default` / `small` / `medium` / `large` / `stress`）

`default`（`7/500`）で `node-limit` に到達した代表 8 問（5 手詰×2、7 手詰×2、9 手詰×1、11 手詰×1、19 手詰×1、不詰×1）に対し、予算を段階的に引き上げた結果（タイムアウト `25000ms`）:

| プリセット | `maxDepth / maxNodes` | `correct` | `node-limit` | `compiler-limit` (`TS2589`) | `timeout` | 生データ |
|---|---|---:|---:|---:|---:|---|
| `default` | `7 / 500` | 0 | **8** | 0 | 0 | `baseline/eval-default/` |
| `small` | `9 / 1000` | 0 | 1 | **7** | 0 | `baseline/eval-small/` |
| `medium` | `15 / 5000` | 0 | 0 | **6** | **2** | `baseline/eval-medium/` |
| `large` | `25 / 10000` | 0 | 0 | **8** | 0 | `baseline/eval-large/` |

また `stress.json` 先頭 4 問に対する `stress` プリセット（`51 / 100000`、`baseline/stress-probe/`）では:
- `stress-m3-002`（3 手詰）: `correct`（`4,143 ms`, `6,407,626 instantiations`）
- `stress-m3-001`（3 手詰）, `stress-m5-001`（5 手詰）, `stress-m5-002`（5 手詰）: いずれも **`compiler-limit [TS2589]`**（`13.7M〜25.3M instantiations`）に到達。

## 5. 3 回繰り返し計測の安定性確認（`baseline/smoke-repeats3/`）

| 問題 ID | 手数 | `checkTimeSec`（3 回生値） | 中央値 (s) | `Instantiations` | `Memory used (KB)` |
|---|---:|---|---:|---:|---:|
| `smoke-m1-head-gold` | 1 | `[1.714, 1.793, 1.641]` | `1.714` | `592,006` | `196,902` |
| `smoke-m3-example` | 3 | `[1.621, 2.049, 1.908]` | `1.908` | `752,375` | `199,299` |
| `smoke-m5-example` | 5 | `[2.649, 2.588, 1.964]` | `2.588` | `2,692,574` | `224,443` |

`Instantiations` は完全に決定論的（再現性 100%）である一方、実時間（`checkTimeSec`）には ±15〜25% の実行環境揺らぎがあるため、Phase 6-B の最適化比較では **`correct` 件数・`TS2589` 件数・`Instantiations`・`Types`・`Memory used` を主指標**とし、`checkTimeSec` は複数回中央値で補助判定するのが適切です。

## 6. Phase 6-B（最適化）への引き継ぎ所見

今回のベースライン実測から、Phase 6-B で最優先に取り組むべきボトルネックが明確になりました。

1. **探索予算を増やすだけでは解ける問題が増えない**: `maxNodes` を `500 → 1000 → 5000 → 10000` に増やすと、`node-limit` のほぼ全件が **`TS2589`（Type instantiation depth limit）** に直結する。1 ノードあたりの型インスタンス化深さと生成コストの削減が最優先。
2. **現在の実用限界線は「3 手詰（94.6%）〜 5 手詰（36.1%）」**: 1 手詰は 100%（中央値 `0.62M inst`）、3 手詰は 94.6%（中央値 `2.49M inst`）、5 手詰は 36.1%（中央値 `9.47M inst`）で急速に `TS2589`（約 `10M〜15M inst` 帯）と `node-limit` に衝突し、7 手詰以上は現状 0%。
3. **合駒（`interposition`: 14.3%）・成り選択（`promotion-choice`: 4.3%）が最大の分岐乗数**: 遠距離王手の大量合駒候補では、`all-defenses` で `node-limit`、`tsume` モードの無駄合い判定でも持ち駒が多い局面（`fillDefenderHand: true`）で `TS2589` に到達しやすいため、合駒生成・無駄合い判定の計算量削減と事前枝刈りの効果が極めて大きい。
4. **盤面表現・利き判定・合法手生成の 1 ノードあたりコスト削減**: 1 手詰→3 手詰→5 手詰でインスタンス化数が `0.62M → 2.49M → 9.47M` と急増しており、盤面更新・利き計算・王手生成・応手生成の再帰深さとオブジェクト再生成コストの圧縮が不可欠。
5. **着手順序（Move Ordering）の高度化と反復深化・置換表・探索アルゴリズム改善**: 現状は `src/search/ordering.ts`（`OrderAttackMoves`: 玉隣接 → 捕獲 → その他）および `src/tsume/attack-moves.ts`（`AttackDropOrder`: 金銀飛角桂香歩）の簡易的な静的整列にとどまるため、即詰み・両王手・開き王手・詰み筋優先の精緻化、浅い深さからの重複展開の抑制、さらには軽量なキャッシュや詰み専用探索（PNS/df-pn 相当）の検討が有効。
