# Bounded DFS（深さ制限付き AND/OR 探索）設計・評価ドキュメント

本ドキュメントは、Phase 6-B-2 として独立モジュール（`src/search/algorithms/bounded-dfs/`）に実装した **Bounded DFS（`algorithm: "bounded-dfs"`）** の探索設計、正確性保証、および既存 IDDFS（`benchmarks/results/baseline-v3-iddfs/`）との定量比較結果をまとめたものです。

---

## 1. 探索アルゴリズムの概要と IDDFS との違い

### 1.1 基本動作
- **IDDFS（`"iddfs"`）**: 深さ `1 → 3 → 5 → ... → maxDepth` と奇数手数を段階的に増やしながら `SearchAtDepth` を繰り返し呼び出す。浅い詰みを迅速に発見できる一方、深い手数の問題や不詰局面では、前段の浅い深さで調べた局面を繰り返し再展開する。
- **Bounded DFS（`"bounded-dfs"`）**: 反復深化を行わず、指定された `maxDepth` 以下の最大奇数手数（`NormalizeBoundedMaxDepth<MaxDepth>`）を上限とする **1 回の AND/OR 探索** で、攻め方最短・玉方最長の強制詰みと全最短初手を直接確定する。

### 1.2 偶数 `maxDepth` の正規化
将棋の詰みは攻め方が着手して終端となるため、強制詰みの手数は常に奇数（`1, 3, 5, ...`）です。
- `maxDepth = 0`: 即座に `{ status: "depth-limit" }` を返す（IDDFS と同一）。
- 正の偶数 `maxDepth = 2k`（例: `2, 4, 6`）: 末尾桁判定のテンプレートリテラル型により O(1) で `2k - 1` へ正規化する。
- 正の奇数 `maxDepth = 2k + 1`: そのまま上限として使用する。

これにより、非ルート・ルートを問わず **攻め方ノードの残深さは常に奇数、玉方ノードの残深さは常に偶数** という不変条件が保たれます。

---

## 2. 攻め方最短・玉方最長・全最短初手と枝刈り

### 2.1 攻め方（OR ノード）の探索と動的バウンド更新
- **非ルート OR ノード（`BoundedAttackLoop`）**:
  - 候補手 `M_1, M_2, ...` を単一の共有予算で順に評価する。
  - 長さ `L = 1` の詰みを発見した瞬間、それより短い詰みは原理的に存在しないため **無損失早期終了** して即座に返す。
  - 長さ `L >= 3` の詰みを発見した場合、最善詰み `BestMate` を更新し、後続兄弟手の探索上限を **`Sub<L, 2>`**（奇数）へ狭め、さらに後述の `CutoffOnDepthLimit = true` を有効化する。
- **ルート OR ノード（`BoundedRootAttackLoop`）**:
  - 公開 API 仕様として **全最短初手（`firstMoves`）** の完全収集が必須であるため、最短手数 `L` の詰みを発見しても即終了せず、後続初手の探索上限を `Sub<L, 2>` ではなく **`L`（同手数まで許容）** へ更新する。
  - より短い詰み（`Cand.length < BestMate.length`）を発見した場合は `BestMate`・`FirstMoves`・`Solutions`・`BestVariations` を新最短手で置き換え、上限をさらに新最短手数へ引き締める。
  - 同手数の詰み（`Cand.length === BestMate.length`）を発見した場合は `FirstMoves`（および `variations: true` 時のみ `Solutions`）へ追記する。
  - `L = 1` を発見した後は、残りの初手候補はすべて残深さ `1`（玉方の葉詰み判定 `RemainingPly = 0` のみ）で軽量検証される。

### 2.2 玉方（AND ノード）の探索と fail-low cutoff
- **玉方最長抵抗（`BoundedDefendLoop` / `BoundedRootDefendLoop`）**:
  - 指定されたルールモード（`rules: "tsume"` / `"all-defenses"`）における共通有効応手生成 `EffectiveDefenseMovesForRulesUnchecked` の全応手を考慮し、最も手数の長い応手（`PickLongerMate`）を採用する。
  - 1 つでも確定逃れ（`no-mate`）が見つかった場合は、残り応手を探索せず即座に `no-mate` で早期終了する。
- **`CutoffOnDepthLimit` による fail-low cutoff**:
  - いずれかの祖先 OR ノードが既に強制詰み `BestMate` を確定済みである場合（`CutoffOnDepthLimit = true`）、子孫の玉方 AND ノードで **1 つでも `depth-limit` を返す応手が見つかった時点で即座に `depth-limit` で早期終了** する。
  - **健全性の根拠**: ある応手が上限 `B - 1` 内で `depth-limit` となったことは、その応手に対して長さ `<= B - 1` の強制詰みが存在しないことを意味する（帰納法により、長さ `<= B - 1` の強制詰みがあれば必ず発見される）。したがって当該攻め筋は祖先の `BestMate` を更新も同率達成もできない。一方、祖先に `BestMate` が存在しない状態（`CutoffOnDepthLimit = false`）では、後続応手で確定逃れ `no-mate` を証明できる可能性があるため、`depth-limit` が出ても残り応手を継続検証する。

### 2.3 `variations: false` での不要データ構築省略
- `variations: false` の場合、ルート直下の玉方評価は `BoundedRootDefendLoop` ではなく `BoundedDefendNode` を直接呼び出し、`DefenseVariation` タプルを一切構築しない。
- 同様に `BoundedRootAttackLoop` でも `IncludeVariations` が `false` のときは `BuildSolutionEntry`（および `TotalHandCount` 計算）を実行しない。

---

## 3. 探索上限・不詰・内部エラー・ノード予算の扱い

### 3.1 ノード予算の消費定義（IDDFS と共通）
共通の 10 進逆順桁タプル `NodeBudget` を 1 回の求解全体で引き継ぎ、部分探索や兄弟手ごとにリセットしません。
- `BoundedSearchRoot`: `IsBudgetExhausted` 確認後に 1 ノード消費。
- `BoundedAttackNode`: 連続王手の千日手判定（`IsPerpetualCheckRepetitionUnchecked`）で `no-mate` なら消費なし。そうでなければ予算確認後に 1 ノード消費。
- `BoundedDefendNode` / `BoundedRootDefendNode`: 王手がかかっていなければ消費せず `no-mate`。王手状態なら予算確認後に 1 ノード消費。

### 3.2 未確定候補の厳格な扱い
- **`depth-limit` vs `BestMate`**: OR ノードで `BestMate`（長さ `L`）が確定している場合、先行兄弟手は `>= L`、後続兄弟手は非ルートで `L - 2`・ルートで `L` の上限で探索されているため、`depth-limit` を返した兄弟手がより短い詰み（ルートでは同手数詰み）を持つことはあり得ない。したがって全兄弟手終了時に `BestMate` を確定解として返せる。
- **`node-limit` vs `BestMate`**: 既に `BestMate` を発見済みであっても、残りの兄弟手検証で `node-limit` が発生した場合は「より短い詰み」または「別の最短初手」を見落としている可能性があるため、`solved` とせず即座に `{ status: "node-limit" }` を返す。
- **`internal-error` の伝播**: 指し手生成・適用・探索結果が `never` になった場合は、`BestMate` や `no-mate` や `node-limit` へ変換せず、`remainingBudget` を保持したまま `{ status: "internal-error", reason: ... }` を即座に伝播させる。

---

## 4. ディレクトリ構成と依存関係

```text
src/search/
├── algorithms/
│   ├── iddfs/
│   │   └── index.ts          # 既存 IDDFS（無改変）
│   └── bounded-dfs/
│       ├── and-or.ts         # Bounded DFS 専用 AND/OR 探索本体
│       └── index.ts          # RunBoundedDFS / NormalizeBoundedMaxDepth / HandleBoundedRootOutcome
├── dispatcher.ts             # DispatchSearchAlgorithmUnchecked（選択アルゴリズムのみ遅延評価）
├── solve.ts                  # 共通入力検証・局面解決・USI 変換
└── types.ts                  # SearchAlgorithm = "iddfs" | "bounded-dfs"
```

将棋・詰将棋ルール（`src/tsume/`, `src/rules/`, `src/position/`）および共通予算・順序付け（`src/search/budget.ts`, `src/search/ordering.ts`）は共通利用しつつ、探索制御は `src/search/algorithms/bounded-dfs/` に完全に独立させています。既存 IDDFS（`src/search/and-or.ts`, `src/search/iterative-deepening.ts`）や共通ルールは一切変更しておらず、対話型詰将棋（`src/puzzle/`, `src/notation/diagram.ts`）への逆依存も 0 件です。

---

## 5. ベンチマーク評価結果（IDDFS との客観比較）

### 5.1 計測条件と厳密比較の成立確認
- **コミット / 環境**: `gitCommit: 39e0ce12d22a`（`gitSrcDirty: false`）、TS `7.0.2`（`tsgo`）、Node `v26.13.1`、`cshogi 1.3.3` / `python-shogi 1.1.1`、`--jobs 1`、`--timeout 20000`、`--extract-timeout 30000`、`preset=default`（`maxDepth: 7, maxNodes: 500`）
- **ハッシュ整合性**: `measurementHash` (`7e21b29e6731df38`), `evaluatorHash` (`76050e927f8b8bb8`), `verifierHash` (`89597f72ed0ddea7`), `reportingHash` (`df17c6d95a3fda7e`) の **4 項目すべてが `baseline-v3-iddfs` と完全一致**。
- **比較結果保存先**: `benchmarks/results/phase6-b-2-bounded-dfs/`（`comparisons/*.md` を含む）。4 つの基準スイートすべてで `npm run bench:compare -- --allow-algorithm-difference` の **比較可能判定 OK** を確認。
- **正確性**: 全 6 スイート延べ **587 問**（および `verify:solver --algorithm bounded-dfs` 32 件）を通じて **誤答 `incorrect: 0`・内部エラー `internal-error: 0`・タイムアウト `timeout: 0`**。

### 5.2 全体サマリー（6 スイート）

| スイート | 問題数 | IDDFS (`baseline-v3-iddfs`) 正解 | Bounded DFS 正解 | 差分 | 新規解決 / 退行 | 誤答 | Node制限 (BDFS) | Comp制限 `TS2589` (BDFS) | PerfTO (BDFS) |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|
| `smoke-default` (`all-defenses`) | 16 | 15 (93.8%) | **12 (75.0%)** | -3 | 0 / 3 | 0 | 4 | 0 | 0 |
| `smoke-tsume` (`tsume`) | 16 | 15 (93.8%) | **14 (87.5%)** | -1 | 0 / 1 | 0 | 2 | 0 | 0 |
| `eval-default` (`all-defenses`) | 182 | 79 (43.4%) | **63 (34.6%)** | -16 | **+8** / -24 | 0 | 62 | 57 | 0 |
| `standard-eval-tsume` (`tsume`, `fill=true`) | 93 | 25 (26.9%) | **24 (25.8%)** | -1 | **+5** / -6 | 0 | 35 | 33 | 0 |
| `dev-default` (`all-defenses`) | 180 | - | **61 (33.9%)** | - | - | 0 | 62 | 57 | 0 |
| `standard-dev-tsume` (`tsume`, `fill=true`) | 100 | - | **26 (26.0%)** | - | - | 0 | 31 | 43 | 0 |

### 5.3 共通正解問題でのペアワイズ中央値比較（`--allow-algorithm-difference`）

| スイート | 共通正解数 | `processTime` 中央値 | `checkTime` 中央値 | `Instantiations` 中央値 | `Types` 中央値 | `TS Memory used` 中央値 |
|---|---:|---:|---:|---:|---:|---:|
| `eval-default` | 55 問 | `2,223 → 1,499 ms` (**-32.57%**) | `1.966 → 1.300 s` (**-33.88%**) | `1,340,336 → 929,841` (**-30.63%**) | `151,611 → 120,726` (**-20.37%**) | `217,020 → 206,125 KB` (**-5.02%**) |
| `standard-eval-tsume` | 19 問 | `1,960 → 1,445 ms` (**-26.28%**) | `1.680 → 1.234 s` (**-26.55%**) | `775,600 → 767,047` (**-1.10%**) | `147,938 → 120,293` (**-18.69%**) | `211,914 → 206,991 KB` (**-2.32%**) |
| `smoke-default` | 12 問 | `1,722 → 1,381 ms` (**-19.78%**) | `1.509 → 1.190 s` (**-21.17%**) | `693,581 → 707,975` (+2.08%) | `143,876 → 118,221` (**-17.83%**) | `205,688 → 203,273 KB` (-1.17%) |
| `smoke-tsume` | 14 問 | `1,779 → 1,521 ms` (**-14.48%**) | `1.568 → 1.332 s` (**-15.05%**) | `697,521 → 837,990` (+20.14%) | `144,135 → 121,221` (**-15.90%**) | `206,292 → 207,903 KB` (+0.78%) |

### 5.4 手数別の求解率比較

#### `eval-default`（全 182 問・`all-defenses`）

| 手数 | 問題数 | IDDFS 正解 (率) | Bounded DFS 正解 (率) | 共通正解の `Instantiations` 中央値変化 |
|---|---:|---:|---:|---:|
| **1 手詰** | 28 | 28 (100.0%) | 26 (92.9%) | `634,034 → 648,653` (+2.3% / 22/26 問で減少) |
| **3 手詰** | 37 | 34 (91.9%) | 22 (59.5%) | `2,505,693 → 2,923,237` (+16.7% / 8/21 問で減少) |
| **5 手詰** | 36 | 11 (30.6%) | 8 (22.2%) | `4,347,541 → 7,041,266` (+62.0% / 1/2 問で減少) |
| **7 手詰** | 28 | 0 (0.0%) | **1 (3.6%)** | `eval-m7-025` を初解決（`8,921,513 inst`, `5.41s`） |
| **9〜19 手詰**（`> maxDepth`） | 37 | 0 (0.0%) | 0 (0.0%) | - |
| **不詰 (`no-mate`)** | 16 | 6 (37.5%) | 6 (37.5%) | **`5,259,023 → 881,088` (-83.2% / 6/6 問すべて大幅削減)** |

#### `standard-eval-tsume`（全 93 問・`tsume`, `fillDefenderHand: true`）

| 手数 | 問題数 | IDDFS 正解 (率) | Bounded DFS 正解 (率) |
|---|---:|---:|---:|
| **1 手詰** | 15 | 15 (100.0%) | 13 (86.7%) |
| **3 手詰** | 25 | 9 (36.0%) | **10 (40.0%)**（+5 新規解決 / -4 退行） |
| **5 手詰（検証済）** | 11 | 1 (9.1%) | 1 (9.1%) |
| **`tsume` 未検証** | 42 | 0 (0.0%) | 0 (0.0%) |

### 5.5 新規解決問題・退行問題の分析

- **Bounded DFS のみで解決した問題（`eval-default` 8 問 + `standard-eval-tsume` 5 問 = 計 13 問）**:
  - `eval-default`: `eval-m3-005`（3手）, `eval-m5-007`・`021`・`024`・`030`・`031`・`033`（5手 6 問）, **`eval-m7-025`（7手・IDDFS では `node-limit`）**
  - `standard-eval-tsume`: `std-eval-m3-003`・`013`・`017`・`021`・`022`（すべて 3手詰・IDDFS では `node-limit` 3 問 / `TS2589` 2 問）
  - **要因**: 反復深化の前段（深さ 1・3・5）の再探索を省略できたことでノード予算を節約でき、さらに初手順序が正解筋に噛み合った局面では `BestMate` 発見後の動的バウンド更新＋`CutoffOnDepthLimit` が強力に効いた。
- **IDDFS のみで解決した問題（`eval-default` 24 問 + `standard-eval-tsume` 6 問）**:
  - `eval-default`: 1手詰 2 問（`eval-m1-020`, `022`）、3手詰 13 問、5手詰 9 問（`node-limit` 9 問 / `TS2589` 15 問）
  - `standard-eval-tsume`: 1手詰 2 問（`std-eval-m1-014`, `015`）、3手詰 4 問（`node-limit` 3 問 / `TS2589` 3 問）
  - **要因**: `OrderAttackMoves` が「詰まない近接王手（例: 飛び駒での王手より先に並ぶ距離 1 の王手）」を正解初手より前に並べた場合、IDDFS は深さ 1 で即座に棄却して正解手へ到達できるのに対し、Bounded DFS は **最初から深さ 7 まで誤分岐へ潜り込み**、`maxNodes: 500` 枯渇または `TS2589` に到達してから先に進めなくなる。

---

## 6. 客観的評価：メリット・デメリットと今後の課題

### メリット
1. **不詰証明（`no-mate`）の圧倒的な高速化**: 共通不詰 6 問すべてで `Instantiations` 中央値 **-83.2%**（`5.26M → 0.88M`）、コンパイル時間 **-48.3%**。反復深化による浅い深さの無駄な `depth-limit` 反復を完全に排除できる。
2. **深い手数（5〜7 手詰）と標準 3 手詰での突破力**: IDDFS が `node-limit` / `TS2589` で解けなかった 5 手詰 6 問・7 手詰 1 問（`eval-m7-025`）・標準 3 手詰 5 問を新たに解決。両アルゴリズムの和集合（ポートフォリオ）では `eval-default` **87/182 (+8)**、`standard-eval-tsume` **30/93 (+5)** となる相補性を確認。
3. **タイムアウト 0 件・共通正解の高速化**: 全 587 問でタイムアウト 0 件。共通正解の中央値で `checkTime` が **-26〜34%** 短縮。

### デメリットと型レベル TypeScript 特有の課題
1. **全体求解率の低下（特に 1〜3 手詰）**: 正解初手が `OrderAttackMoves` の先頭付近にない問題では、深さ `maxDepth` への無防備な潜り込みにより 1 手詰ですら `node-limit` / `TS2589` に陥る（`eval-default` 全体求解率 `43.4% → 34.6%`）。
2. **`TS2589` 発生件数の増加**: `eval-default` で `45 → 57` 件（`+12`）、`standard-eval-tsume` で `25 → 33` 件（`+8`）。反復深化を省くことで最初から最大深さ 7 の再帰スタックを踏み込む頻度が増えるため、型レベル TypeScript の再帰深度・インスタンス化上限に当たりやすい。
3. **指し手順序付け（Move Ordering）への強い依存性**: Bounded DFS は IDDFS 以上に初手・応手の順序に敏感であり、最初の 1 手で短い詰みを見つけられるかどうかで計算量が数倍〜数十倍変動する。

### 今後の改善候補（Phase 6-B-3 以降への知見）
- **Phase 6-B-3（Memoized IDDFS）**: IDDFS の「浅い詰みの確実な発見＋再帰深度の安定性」を保ちつつ、置換表により IDDFS 最大の弱点（前段の再探索重複）を削減できるか検証する。
- **Phase 6-B-4 / 6-B-5（PN-search / df-pn）**: 探索木全体で証明数・反証数が最小の枝を優先展開することで、「誤った初手で深さ 7 まで潜り込む」問題と「反復深化の重複」の双方を構造的に解消できるか検証する。
- **Phase 6-B-6（最適化フェーズ）**: `TS2589` の主要因である型再帰深さの削減と、`OrderAttackMoves` の改善（即詰み候補・両王手・駒損回避等の軽量優先度付け）。
