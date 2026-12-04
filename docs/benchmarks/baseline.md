# Phase 6-A ベースライン計測結果（v2 正式ベースライン＋v1 比較）

本ドキュメントは、Phase 6-A レビュー指摘対応後の厳密化された評価基盤を用い、**クリーンなコミット（`6c89841cec46`, `gitSrcDirty: false`）**から `--jobs 1` で実測した **v2 正式ベースライン**（`benchmarks/results/baseline-v2/`）および、無改変保全した **v1 旧ベースライン**（`benchmarks/results/baseline-v1/`）との比較を記録します。記載する数値はすべて保存済み生データ（JSON / JSONL / CSV）の実測値です。

## 1. 計測環境と再現条件（v2 正式ベースライン）

| 項目 | 値 |
|---|---|
| コミット / 責務別ハッシュ（`schemaVersion: 2.2.0`） | `gitCommit: 6c89841cec46`（`gitSrcDirty: false`） / `srcHash: dc15aa7352253a03` / `measurementHash@6c89841: df5d3924e90a49ed`（Phase 6-A 最終版 `289ace67ce04b8aa` と監査済み等価） / `evaluatorHash: 180983c717253cf1` / `verifierHash: 89597f72ed0ddea7` / `reportingHash@6c89841: 23ab0235861e67a1` |
| TypeScript | `7.0.2`（`tsgo` ネイティブバイナリ） |
| Node.js | `v26.13.1` |
| OS / CPU / RAM | `win32 10.0.26200 (x64)` / `12th Gen Intel(R) Core(TM) i7-1255U` / `15.69 GB` |
| 外部検証エンジン | `cshogi 1.3.3` / `python-shogi 1.1.1`（Python `3.13.1`） |
| 並列数 / タイムアウト | `--jobs 1`, `--timeout 20000`, `--extract-timeout 30000` |
| メモリ指標定義 | `memoryUsedKB` は TypeScript `--extendedDiagnostics` の `Memory used`（KB）。OS 実測ピーク RSS（`peakRssKB`）は未計測のため `null` |

> [!NOTE]
> **v2 ベースラインのメタデータ移行（`schemaVersion: 2.0.0 -> 2.2.0`）**:
> `benchmarks/scripts/migrate-baseline-meta.ts` により、各サブディレクトリの元 `meta.json` を `meta.original.json` として無改変保全（以後上書き禁止）したうえで、測定元コミット `6c89841cec46` から `git show 6c89841cec46:<path>` 経由で責務別ハッシュ（`run.ts` を含む `measurementHash` 等）および LF 正規化 `datasetSha256`（`utf8-lf`）を再計算し、現行データセットとの LF 正規化内容一致を検証して付与しました。元の測定レコード（`results.jsonl` / `results.csv` / `results.json` の `records`）・`overhead`・測定日時・`gitCommit` は一切変更していません。`evaluatorHash`・`verifierHash`・`datasetSha256` は現行と完全一致、`measurementHash` は `6c89841cec46`（`df5d3924e90a49ed`）→ Phase 6-A 最終版（`289ace67ce04b8aa`）の非機能差分のみを `compare.ts` の監査済み等価定義で明示許可しており、`bench:compare --strict` で厳密比較可能です（以後 `run.ts` 等を変更すると別ハッシュとなり確実に拒否されます）。

### オーバーヘッド基準値（`baseline-v2/eval-default/meta.json` 実測値）

| 基準ファイル | `processTimeMs` | `totalTimeSec` | `checkTimeSec` | `Types` | `Instantiations` | `TS Memory used` |
|---|---:|---:|---:|---:|---:|---:|
| 空ファイル（`export type _Empty = true;`） | `143.25 ms` | `0.048 s` | `null` | `340` | `0` | `24,576 KB` |
| `src/` を `import type` のみ（探索なし） | `1,328.45 ms` | `1.179 s` | `1.123 s` | `102,191` | `424,100` | `187,333 KB` |

## 2. 既存強制詰み `evaluation.json`（全 182 問）v2 ベースライン

- **設定**: `preset=default`（`maxDepth: 7, maxNodes: 500`）, `rules: "all-defenses"`, `fillDefenderHandMode: "auto"`（`false`: 169 問 / `true`: 13 問）, `variations: false`, `jobs: 1`
- **生データ**: `benchmarks/results/baseline-v2/eval-default/`

### 2.1 分母・分子つき全体指標

| 指標 | 分子/分母 (割合) |
|---|---:|
| 全評価対象に対する求解成功率 (`correct / total`) | **82/182 (45.1%)** |
| 正解検証済み問題に対する求解成功率 (`correct / verifiedExpected`) | **82/182 (45.1%)** |
| 設定探索深さ到達可能問題に対する求解成功率 (`mateIn <= 7` または不詰) | **82/145 (56.6%)** |
| 確定解答の正答率 (`correct / (correct + incorrect)`) | **82/82 (100.0%)** |
| 誤答率 (`incorrect / total`) | **0/182 (0.0%)** |
| 未検証率 (`unverified / total`) | **0/182 (0.0%)** |
| 深さ上限到達率 (`depth-limit / total`) | **0/182 (0.0%)** |
| ノード上限到達率 (`node-limit / total`) | **58/182 (31.9%)** |
| コンパイラ制限到達率 (`compiler-limit / total`, perf=39 / extract=0) | **39/182 (21.4%)** |
| 性能測定時タイムアウト率 | **3/182 (1.6%)** |
| 解答抽出時タイムアウト率 | **0/182 (0.0%)** |
| 内部エラー発生率 (`internal-error / total`) | **0/182 (0.0%)** |
| 最短性の検証率 / 全最短初手の検証率（期待詰み 166 問中） | **166/166 (100.0%)** / **166/166 (100.0%)** |

> [!NOTE]
> 全 182 問のうち **37 問**（9〜19 手詰）は期待手数が `maxDepth: 7` を超過しているため、設定上の探索深さでは原理的に解答不可能です。したがって 9 手詰以上が 0% であることは、この計測単体では「ソルバーが本質的に 9 手詰を解けない」根拠ではなく、まず設定探索深さの制約下での観測結果として区別します。

- **正解のみ（82 問）**: `processTimeMs` 中央値 `1,918 ms`（p90 `6,250 ms`）、`checkTimeSec` 中央値 `1.65 s`、`Instantiations` 中央値 `2,016,047`、`TS Memory used` 中央値 `221,284 KB`。

### 2.2 手数別ブレークダウン（`evaluation.json` v2）

| 手数 | 問題数 | 正解 | 正解率 | 不正解 | Node制限 | Comp制限 (`TS2589`) | PerfTO | ExtTO | 正解Check中央値(s) | 正解Inst中央値 | 正解TSMem中央値(KB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1 手詰** | 28 | 28 | **100.0%** | 0 | 0 | 0 | 0 | 0 | 1.29 | 623,203 | 198,274 |
| **3 手詰** | 37 | 35 | **94.6%** | 0 | 0 | 2 | 0 | 0 | 1.81 | 2,489,737 | 230,661 |
| **5 手詰** | 36 | 13 | **36.1%** | 0 | 9 | 12 | 2 | 0 | 6.95 | 9,474,579 | 322,041 |
| **7 手詰** | 28 | 0 | **0.0%** | 0 | 20 | 7 | 1 | 0 | - | - | - |
| **9〜19 手詰**（`> maxDepth`） | 37 | 0 | **0.0%** | 0 | 22 | 15 | 0 | 0 | - | - | - |
| **不詰 (`no-mate`)** | 16 | 6 | **37.5%** | 0 | 7 | 3 | 0 | 0 | 2.35 | 5,238,926 | 269,483 |

### 2.3 旧ベースライン（v1）と新ベースライン（v2）の比較

| 項目 | v1（`baseline-v1/eval-default`） | v2（`baseline-v2/eval-default`） | 差分要因の切り分け |
|---|---:|---:|---|
| `correct` | 82/182 (45.1%) | **82/182 (45.1%)** | 完全一致（同一 82 問、全件 v2 の厳密スキーマ＋途中最適性検証を通過） |
| `incorrect` | 0 | **0** | 変化なし |
| `compiler-limit` (`TS2589`) | 39 | **39** | 完全一致（全 39 件 `failureStage: "performance"`） |
| `node-limit` | 60 | **58** | +1（`eval-nomate-015` の抽出完走） / -3（下記実行揺らぎによる PerfTO） |
| `timeout` | 0 | **3** | **実行環境による処理時間変動**: `eval-m5-003`, `eval-m5-004`, `eval-m7-007` が v1 では `9.1〜9.5s` で `node-limit`、v2 では `20.7s` で `timeout (stage=performance)` に到達 |
| `compiler-error` | 1 | **0** | **エラー分類・抽出タイムアウト管理の改善**: `eval-nomate-015` は v1 で抽出失敗し `compiler-error` となっていたが、v2 では `9,623 ms` で本来の `node-limit` として正常記録 |

※ ソルバー本体の性能改善による変化は一切ありません（性能最適化は未着手）。

## 3. 標準詰将棋 `standard-eval.json`（全 93 問）v2 ベースライン

- **設定**: `preset=default`（`maxDepth: 7, maxNodes: 500`）, **`rules: "tsume"`**, **`fillDefenderHand: true`**（全問・玉方残り駒補完あり）, `variations: false`, `jobs: 1`
- **生データ**: `benchmarks/results/baseline-v2/standard-eval-tsume/`

### 3.1 分母・分子つき全体指標（標準詰将棋）

| 指標 | 分子/分母 (割合) |
|---|---:|
| 全評価対象に対する求解成功率 (`correct / total`) | **25/93 (26.9%)** |
| `tsume` 正解検証済み問題に対する求解成功率 (`correct / verifiedExpected`) | **25/51 (49.0%)** |
| 確定解答の正答率 (`correct / (correct + incorrect)`) | **25/25 (100.0%)** |
| 誤答率 (`incorrect / total`) / 未検証率 (`unverified / total`) | **0/93 (0.0%)** / **0/93 (0.0%)** |
| 深さ上限到達率 (`depth-limit / total`) | **1/93 (1.1%)** |
| ノード上限到達率 (`node-limit / total`) | **35/93 (37.6%)** |
| コンパイラ制限到達率 (`compiler-limit / total`, perf=27 / extract=0) | **27/93 (29.0%)** |
| 性能測定時タイムアウト率 / 解答抽出時タイムアウト率 | **5/93 (5.4%)** / **0/93 (0.0%)** |

### 3.2 手数別ブレークダウン（標準詰将棋 `standard-eval`）

| 手数（`tsume` 期待値） | 問題数 | 正解 | 正解率 | 不正解 | Depth制限 | Node制限 | Comp制限 (`TS2589`) | PerfTO | 正解Check中央値(s) | 正解Inst中央値 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1 手詰** | 15 | 15 | **100.0%** | 0 | 0 | 0 | 0 | 0 | 1.18 | 720,477 |
| **3 手詰** | 25 | 9 | **36.0%** | 0 | 0 | 7 | 7 | 2 | 2.51 | 4,035,559 |
| **5 手詰（`tsume` 検証済）** | 11 | 1 | **9.1%** | 0 | 0 | 6 | 4 | 0 | 2.35 | 4,577,065 |
| **`tsume` 未検証（5〜13 手詰）** | 42 | 0 | **0.0%** | 0 | 1 | 22 | 16 | 3 | - | - |

**重要な観測**: 持ち駒明示中心の `evaluation.json`（`all-defenses`）では 3 手詰 **94.6%**・5 手詰 **36.1%** であったのに対し、**標準詰将棋（`fillDefenderHand: true`, `rules: "tsume"`）では 3 手詰 36.0%・5 手詰 9.1%** へと大幅に低下します。玉方の残り駒による合駒分岐と無駄合い判定コストが、標準詰将棋における最大の課題であることが定量的に明らかになりました。

## 4. `smoke` 厳格 CI ゲート・プリセット比較・`variations`・3 回繰り返し（v2）

- **`smoke` 厳格ゲート（`--strict`）**:
  - `baseline-v2/smoke-default`（`all-defenses`）: **15/16 正解 / 1 `node-limit` / 0 不正解 → `STRICT PASS`**
  - `baseline-v2/smoke-tsume`（`tsume`）: **15/16 正解 / 1 `node-limit` / 0 不正解 → `STRICT PASS`**
- **`variations: false` vs `true` 設定比較（`smoke` 共通 6 問、`--allow-config-difference`）**:
  - ペアワイズ中央値（有効ペア 6/6）: `Instantiations` `695,413 → 695,452.5`（`+0.01%`）、`Types` `114,633 → 114,679`（`+0.04%`）、全 6 問合格（うち詰み 5 問で `solutions`/`variations` の合法性・連続王手・終端詰み・残持ち駒・初手/応手網羅性の外部検証を通過、不詰 1 問は `no-mate` 一致。なお各変化手順途中のミニマックス最適性および 2 手目以降の下位変化は未検証）。
- **プリセット別比較（代表 6 問: `eval-m5-003,004`, `eval-m7-001`, `eval-m9-001`, `eval-m11-001`, `eval-nomate-005`、`timeout=20000ms`）**:
  - `small (9/1000)`: `TS2589` 3 / `timeout` 2 / `node-limit` 1
  - `medium (15/5000)`: `TS2589` 2 / `timeout` 4
  - `large (25/10000)`: `TS2589` 2 / `timeout` 4
  - 予算を上げるだけでは 1 問も新たに解けず、`TS2589` または `timeout`（性能測定段階）へ移行する傾向が再現されました。
- **3 回繰り返し計測（`baseline-v2/smoke-repeats3/`, 全 3 問×3 回 `allSucceeded: true`）**:
  - `smoke-m1-head-gold`: `checkTimesSec: [1.169, 1.352, 1.251]`（中央値 `1.251s`）, `inst: 592,010`, `mem: 196,850 KB`
  - `smoke-m3-example`: `checkTimesSec: [1.446, 1.248, 1.271]`（中央値 `1.271s`）, `inst: 752,375`, `mem: 199,725 KB`
  - `smoke-m5-example`: `checkTimesSec: [1.832, 1.693, 1.688]`（中央値 `1.693s`）, `inst: 2,692,574`, `mem: 224,343 KB`

## 5. Phase 6-B（ボトルネック分析・最適化）への引き継ぎ事項

1. **標準詰将棋（`fillDefenderHand: true`, `rules: "tsume"`）での 3〜5 手詰の突破**: 強制詰み（3 手 94.6%）と標準詰将棋（3 手 36.0%）の大きなギャップを埋めるため、玉方合駒生成・無駄合い判定・飛び駒王手処理のコスト分析を最優先とする。
2. **`TS2589` および 1 ノードあたりインスタンス化数の詳細プロファイリング**: 現状 `TS2589` が 3 手詰の一部（標準詰将棋では 28%）や 5 手詰で多発しているが、エラーコード単体からは再帰深さ・型展開量・遅延評価構造のいずれが直接要因か断定せず、Phase 6-B でモジュール別に切り分けて計測する。
3. **厳密比較の運用**: Phase 6-A 時点の参照基準は `benchmarks/results/baseline-v2/` として保全しつつ、Phase 6-B-1 以降の比較基準は下記 Section 6 の `benchmarks/results/baseline-v3-iddfs/` を使用する。

---

## 6. Phase 6-B-1 正式 IDDFS ベースライン（`baseline-v3-iddfs`）

Phase 6-B-1 で複数探索アルゴリズム切り替え基盤（`SearchAlgorithm = "iddfs"`, `DispatchSearchAlgorithm`, ベンチマーク CLI の `--algorithm` および `compare.ts` の `--allow-algorithm-difference`）を導入したため、以後の Phase 6-B（Bounded DFS / Memoized IDDFS / PN-search / df-pn 等の追加・比較）の正式な基準点として **クリーンなコミット（`c65814e374fc`, `gitSrcDirty: false`）** から `benchmarks/results/baseline-v3-iddfs/` を `--jobs 1` で新規計測・保存しました。

> [!IMPORTANT]
> **`baseline-v2` の保全と新ベースラインの分離**:
> `benchmarks/results/baseline-v2/` および `benchmarks/datasets/` は一切変更していません。Phase 6-B-1 では `--algorithm` 対応により `run.ts`・`tsc-runner.ts`・`schemaVersion`（`2.2.0 → 2.3.0`）が更新されたため `measurementHash` と `evaluatorHash` が変化しており、ハッシュ偽装による強制互換は行わず、`baseline-v3-iddfs` を Phase 6-B 以降の新しい正式ベースラインとして運用します。

### 6.1 計測環境と再現条件（`baseline-v3-iddfs`）

| 項目 | 値 |
|---|---|
| アルゴリズム / スキーマ | `algorithm: "iddfs"` / `schemaVersion: "2.3.0"` / `hashSchemaVersion: "2.2.0"` |
| コミット / 責務別ハッシュ | `gitCommit: c65814e374fc`（`gitSrcDirty: false`） / `srcHash: ab39a718ab730f45` / `measurementHash: 7e21b29e6731df38` / `evaluatorHash: 76050e927f8b8bb8` / `verifierHash: 89597f72ed0ddea7` / `reportingHash: df17c6d95a3fda7e` |
| TypeScript / Node.js | `7.0.2`（`tsgo`） / `v26.13.1` |
| OS / CPU / RAM | `win32 10.0.26200 (x64)` / `12th Gen Intel(R) Core(TM) i7-1255U` / `15.69 GB` |
| 外部検証エンジン | `cshogi 1.3.3` / `python-shogi 1.1.1`（Python `3.13.1`） |
| 並列数 / タイムアウト | `--jobs 1`, `--timeout 20000`, `--extract-timeout 30000` |

### 6.2 オーバーヘッド基準値および `main`（`a9d2052`）との差分切り分け

- **通常ベンチマーク実行（`baseline-v3-iddfs/eval-default/meta.json`）**:
  - 空ファイル: `processTimeMs: 100.47 ms`, `totalTimeSec: 0.043 s`, `Types: 340`, `Instantiations: 0`, `TS Memory used: 24,614 KB`
  - `src/` を `import type` のみ: `processTimeMs: 1,578.37 ms`, `totalTimeSec: 1.439 s`, `checkTimeSec: 1.383 s`, `Types: 116,300`, `Instantiations: 424,716`, `TS Memory used: 190,063 KB`
- **`--singleThreaded` による `main`（`a9d2052`）対 Phase 6-B-1（`c65814e`）の純粋オーバーヘッド計測**:
  - `import-only`: `Files: 97 → 99`（+2 ファイル）、`Types: 80,123 → 80,293`（**+170 / +0.21%**）、`Instantiations: 389,081 → 389,594`（**+513 / +0.13%**）
  - 境界問題（`eval-m5-014`, `eval-m5-029`）の `--singleThreaded` 比較: いずれも `main`（`a9d2052`）時点で既に `TS2589` に到達しており、Phase 6-B-1 によるインスタンス化数増加は `+908 (+0.009%)`・`+797 (+0.012%)` に留まります。
  - なお通常マルチスレッド実行で `baseline-v2`（`6c89841`・97 ファイル）と `baseline-v3-iddfs`（`c65814e`・99 ファイル）を比較すると、`eval-default` で 3 問（`eval-m3-005`, `eval-m5-014`, `eval-m5-029`）が `correct → compiler-limit (TS2589)` へ移動した一方、PR #12 の `src/tsume/mate.ts` 共通化および `tsgo 7.0.2` のマルチチェッカー分割変化に伴い、`eval-default` で 1 問および `standard-eval-tsume` で 5 問が `compiler-limit → node-limit` へ改善しています。

### 6.3 各スイート実測サマリー（`baseline-v3-iddfs`）

| スイート | 保存先 | 正解 (`correct`) | 誤答 (`incorrect`) | Depth制限 | Node制限 | Comp制限 (`TS2589`) | PerfTO | ExtTO | 正解Check中央値 | 正解Inst中央値 | 備考 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `smoke-default` (`all-defenses`) | `benchmarks/results/baseline-v3-iddfs/smoke-default/` | **15/16 (93.8%)** | 0 | 0 | 1 | 0 | 0 | 0 | `1.50 s` | `700,981` | **STRICT PASS** |
| `smoke-tsume` (`tsume`) | `benchmarks/results/baseline-v3-iddfs/smoke-tsume/` | **15/16 (93.8%)** | 0 | 0 | 1 | 0 | 0 | 0 | `1.56 s` | `690,968` | **STRICT PASS** |
| `standard-eval-tsume` (`tsume`, `fill=true`) | `benchmarks/results/baseline-v3-iddfs/standard-eval-tsume/` | **25/93 (26.9%)**（検証済 25/51 = 49.0%） | 0 | 1 | 41 | 25 | 1 | 0 | `1.71 s` | `809,614` | `baseline-v2` と同一 25 問正解 |
| `eval-default` (`all-defenses`, `fill=auto`) | `benchmarks/results/baseline-v3-iddfs/eval-default/` | **79/182 (43.4%)**（到達可能 79/145 = 54.5%） | 0 | 0 | 57 | 45 | 1 | 0 | `2.13 s` | `1,891,992` | `internal-error: 0`, `unverified: 0` |

- **外部エンジン直接照合（`npm run verify:solver -- --algorithm iddfs --dataset benchmarks/datasets/smoke.json`）**: `matched=30, mismatched=0, limited/unverified=2 (error/uncomparable=0, total=32)`。

### 6.4 手数別ブレークダウン（`baseline-v3-iddfs`）

#### `eval-default`（全 182 問・`algorithm: "iddfs"`, `rules: "all-defenses"`, `maxDepth: 7, maxNodes: 500`）

| 手数 | 問題数 | 正解 | 正解率 | 不正解 | Node制限 | Comp制限 (`TS2589`) | PerfTO | 正解Check中央値(s) | 正解Inst中央値 | 正解TSMem中央値(KB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1 手詰** | 28 | 28 | **100.0%** | 0 | 0 | 0 | 0 | 1.62 | 634,794 | 205,270 |
| **3 手詰** | 37 | 34 | **91.9%** | 0 | 1 | 2 | 0 | 2.16 | 2,462,566 | 239,683 |
| **5 手詰** | 36 | 11 | **30.6%** | 0 | 11 | 14 | 0 | 6.86 | 9,508,446 | 334,836 |
| **7 手詰** | 28 | 0 | **0.0%** | 0 | 19 | 8 | 1 | - | - | - |
| **9〜19 手詰**（`> maxDepth`） | 37 | 0 | **0.0%** | 0 | 20 | 17 | 0 | - | - | - |
| **不詰 (`no-mate`)** | 16 | 6 | **37.5%** | 0 | 6 | 4 | 0 | 3.20 | 5,259,023 | 280,256 |

#### `standard-eval-tsume`（全 93 問・`algorithm: "iddfs"`, `rules: "tsume"`, `fillDefenderHand: true`, `maxDepth: 7, maxNodes: 500`）

| 手数（`tsume` 期待値） | 問題数 | 正解 | 正解率 | 不正解 | Depth制限 | Node制限 | Comp制限 (`TS2589`) | PerfTO | 正解Check中央値(s) | 正解Inst中央値 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **1 手詰** | 15 | 15 | **100.0%** | 0 | 0 | 0 | 0 | 0 | 1.54 | 734,652 |
| **3 手詰** | 25 | 9 | **36.0%** | 0 | 0 | 9 | 6 | 1 | 2.73 | 4,084,305 |
| **5 手詰（`tsume` 検証済）** | 11 | 1 | **9.1%** | 0 | 0 | 7 | 3 | 0 | 3.74 | 4,659,304 |
| **`tsume` 未検証（5〜13 手詰）** | 42 | 0 | **0.0%** | 0 | 1 | 25 | 16 | 0 | - | - |

### 6.5 Phase 6-B-2 以降の比較コマンド運用

- **同一アルゴリズム（`iddfs`）の最適化比較**:
  ```bash
  npm run bench:compare -- benchmarks/results/baseline-v3-iddfs/eval-default <after-dir> --strict
  ```
- **異なるアルゴリズム間の比較（例: `iddfs` vs `bounded-dfs`）**:
  ```bash
  npm run bench:compare -- benchmarks/results/baseline-v3-iddfs/eval-default <other-alg-dir> --allow-algorithm-difference
  ```
  `--allow-algorithm-difference` はアルゴリズム識別子（`config.algorithm`）の差分のみを許可し、データセット・ルール・深さ/ノード上限・持ち駒補完・計測/評価/検証ハッシュ・環境・`gitSrcDirty` の不一致は引き続き厳格に拒否します。
