# df-pn（深さ優先証明数探索 / Depth-first Proof-number Search）設計・評価レポート（Phase 6-B-5）

本ドキュメントは、Phase 6-B-5 として `src/search/algorithms/df-pn/` 配下に独立実装した **df-pn（`"df-pn"`）** の設計、キャッシュ戦略 A/B/C の開発データセット比較実験、分離統計モード（`RunDfPnWithStats`）による実測、および既存 4 アルゴリズム（IDDFS / Bounded DFS / Memoized IDDFS / PN-search）との厳密ベンチマーク比較結果を記録します。

---

## 1. アルゴリズム概要と理論背景

**df-pn（Depth-first Proof-number Search）** は、長井歩（1999, 2002）によって提案された証明数探索（PN-search, Allis et al. 1994）の深さ優先版です。

- **PN-search との共通点**: 各ノードに証明数 `pn`（詰みを証明するために展開が必要な最小葉数）と反証数 `dn`（不詰を反証するために展開が必要な最小葉数）を割り当て、OR ノード（攻め方）では `pn = min(子.pn), dn = sum(子.dn)`、AND ノード（玉方）では `pn = sum(子.pn), dn = min(子.dn)` として最も証明／反証に近い有望枝を優先探索します。
- **PN-search との決定的な構造差**:
  - **PN-search（Phase 6-B-4）** は探索木全体を明示的な型木（Zipper）として保持し、毎回ルートから最有望葉（MPN）まで下降・展開・祖先更新を繰り返します。TypeScript の型システムでは木全体の再構築と走査が `Instantiations`・`timeout`（`eval-default` で 84/182 件）の主因となっていました。
  - **df-pn（Phase 6-B-5）** は探索木全体を保持せず、**現在の探索経路** と **各親フレームの直接の子要約** および **証明数・反証数の閾値（`thPN`, `thDN`）** のみを用いて深さ優先に探索を継続します。ノードの `(pn, dn)` が閾値を超過したとき（`pn >= thPN || dn >= thDN`）のみ親へ復帰して別枝へ切り替えるため、最小限のメモリ・型サイズで PN-search と同等の最良優先順序を実現できます。

---

## 2. 型レベル設計とモジュール構成

既存 4 アルゴリズムや共通詰将棋ルール（`src/tsume/`, `src/rules/`, `src/position/`）を一切改変せず、`src/search/algorithms/df-pn/` 配下の 10 ファイルとして独立実装しています（`src/puzzle/` や `src/notation/diagram.ts` への逆依存なし）。

| ファイル | 責務 |
| --- | --- |
| `src/search/algorithms/df-pn/types.ts` | `ProofNumber`・`DfPnStatus`・証明証（`DfPnTerminalMateWitness` / `DfPnORMateWitness` / `DfPnANDInternalMateWitness`）・子要約 `DfPnChildEntry`・置換表 `DfPnCache`・`DfPnCacheStrategy`・`DfPnStats`・人工木仕様型 `ArtificialDfPnSpec` |
| `src/search/algorithms/df-pn/proof-number.ts` | 有限値・無限大（`"infinity"`）の証明数演算（`../pn/proof-number` の純粋演算を再エクスポート）および閾値減算 `PNThresholdSub<Th, OtherSum>`（`∞ - ∞` や `Th < OtherSum` を `never` で厳格禁止） |
| `src/search/algorithms/df-pn/thresholds.ts` | 閾値超過判定 `IsThresholdExceeded`、子ノード閾値計算（OR: `thPN_c = min(thPN, secondMinPN + 1)`, `thDN_c = thDN - otherSumDN` / AND: `thPN_c = thPN - otherSumPN`, `thDN_c = min(thDN, secondMinDN + 1)`） |
| `src/search/algorithms/df-pn/selection.ts` | 1 パス末尾再帰・正格評価による子一覧走査 `InspectORChildren` / `InspectANDChildren`（`status`・`pn`・`dn`・最良子 `best`・`left`/`right`・2 番目最小値・他子合計を 1 回の走査で同時確定） |
| `src/search/algorithms/df-pn/cache.ts` | O(1) 単射経路キー `MovePathToken` / `ExtendPathKey`、`LookupDfPnCache`、`StoreDfPnCache` / `StoreDfPnCacheAtChildRem`、戦略判定 `ShouldCacheAtPly` / `ShouldCacheAtChildRem` |
| `src/search/algorithms/df-pn/search.ts` | `DfPnORNode` / `DfPnANDNode` / `DfPnORLoop` / `DfPnANDLoop` / `DfPnRootORLoop`、全最短初手検証 `VerifyDfPnRootFirstMoves`、内側最短性検証 `DfPnProveShorterSubtree`、独立した人工 AND/OR 木検証器 `RunArtificialDfPn` |
| `src/search/algorithms/df-pn/extract-result.ts` | 証明証からの攻め方最短・玉方最長手順／全最短初手／変化手順復元（`ExtractDfPnRootMateOutcome`、既存 IDDFS/PN へのフォールバックなし） |
| `src/search/algorithms/df-pn/iterative-deepening.ts` | 奇数深さ `1, 3, 5, ..., OddMaxDepth` の深さ制限付き反復深化ループ `DfPnIterativeDeepeningLoop`（各反復でキャッシュを `EmptyDfPnCache` から新規初期化） |
| `src/search/algorithms/df-pn/stats.ts` | 通常 `RunDfPn` と完全分離された統計計測モード `RunDfPnWithStats`（13 指標、結果は `RunDfPn` と完全一致） |
| `src/search/algorithms/df-pn/index.ts` | 公開エントリ `RunDfPn`、戦略指定エントリ `RunDfPnWithStrategy`、`DefaultDfPnCacheStrategy = "none"` |

### 2.1 正確性保証と型レベル最適化のポイント

1. **強制詰み証明と最短手数・全最短初手の厳密保証**:
   - 深さ制限付き反復深化（`1, 3, 5, ...`）により、最初に詰みが証明された奇数深さ `CurrentDepth` が最短詰み手数として確定します。
   - 最初の詰み証明が成立した直後に、`VerifyDfPnRootFirstMoves` が残りの未確定初手候補を同一深さ・同一共有 `NodeBudget` で全検証します。途中で予算が枯渇した場合は不完全な `firstMoves` を `solved` として返さず、厳密に `node-limit` を返します。
   - 玉方の最長抵抗手順・変化手順（`variations: true`）および 5 手詰以上の内側攻め方最短性は、`ExtractDfPnRootMateOutcome` + `DfPnProveShorterSubtree`（純粋 df-pn のみ）で確定します。
2. **確定不詰（`no-mate`）と深さ制限反証（`depth-limit`）の厳密分離**:
   - AND ノードで `depth-limit` の子と未確定（`open`）の子が混在する場合、中間深さ（`AllowOpenDL = false`）では即座に `open-dl`（`pn = ∞`）として打ち切り次の深い反復へ進みます。
   - 最大深さ（`AllowOpenDL = true`）では `open-dl` の未確定子を引き続き `dn` 優先で探索し、真の逃れ（`no-mate`）があれば `no-mate` を確定し、全未確定子が詰みまたは深さ制限なら `depth-limit` を返します。
3. **正格評価（Strict Evaluation）による `TS2589` 抑制**:
   - `InspectORChildren` / `InspectANDChildren` および `stats.ts` の数値累積では、`PNAdd`・`PNMin`・`Inc`・`Max` の結果を常に `extends infer Next extends ...` で即座に正規化してから再帰へ渡し、遅延サンク連鎖による `TS2589` を防止しています。
   - ループ内のキャッシュ格納条件判定では `Add<ChildRemPly, 1>` を排除した `StoreDfPnCacheAtChildRem` を用い、10 進文字列加算の呼び出し回数を削減しています。
4. **未確定・反証枝での証明証非保持**:
   - 詰み確定（`status: "mate"`）時のみ最小限の証明証（`witness`）を構築し、`open` / `open-dl` / `no-mate` / `depth-limit` では証明証・手順配列を一切保持しません。

---

## 3. キャッシュ戦略（Strategy A / B / C）の開発データセット比較実験

df-pn における置換表（キャッシュ）の最適設計を経験的に選定するため、評価セット（`evaluation.json` / `standard-eval.json`）には一切触れず、**`smoke.json`（16 問）** および **`development.json`＋`standard-dev.json` 層化サンプル（24 問：dev 1m×2, 3m×3, 5m×6, 7m×3, no-mate×4 ＋ std-dev 3m×2, 5m×4）** を用いて 3 戦略を同一条件（`maxDepth: 7, maxNodes: 500, timeout: 20000ms`）で比較しました。

- **Strategy A（`"none"`）**: 置換表なし（現在の探索経路と各親フレームの直接の子要約のみ保持）
- **Strategy B（`"all"`）**: 残深さ `RemPly >= 1` の全内部ノードを置換表へ保存（アソシエーションタプル表現）
- **Strategy C（`"selective"`）**: 残深さ `RemPly >= 2` の上位内部ノードのみ置換表へ保存（最大 24 エントリ FIFO 容量上限）

### 3.1 `smoke`（16 問、`all-defenses`）での比較

| 戦略 | 正解 | `node-limit` | `TS2589` | `timeout` | 誤答 | 共通中央値 `checkTime` | `smoke-interpose-distant` | `smoke-m7-corridor-gold` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| **A: `"none"`** | **15/16** | 1 | **0** | **0** | 0 | 1.150s | **2.108s / 3.50M inst** | `node-limit` (4.92s) |
| **B: `"all"`** | 15/16 | 0 | 1 | 0 | 0 | 1.144s | 10.380s / 11.99M inst | `TS2589` (15.81s) |
| **C: `"selective"`** | 15/16 | 0 | 0 | 1 | 0 | 1.144s | 4.957s / 7.00M inst | `timeout` (>20s) |

※ なお、置換表の O(1) 参照を狙って単層マップ型（`{ readonly [P in keyof M | Key]: ... }`）も `smoke` で試験実装しましたが、`smoke-interpose-distant` が `TS2589` へ悪化（Strategy B/C とも 14/16、`compLim: 2`）したため不採用としました。TypeScript 7.0.2 では更新ごとのマップ型展開が再帰深度を消費しやすく、アソシエーションタプルよりも `TS2589` 耐性が低いことが実測されました。

### 3.2 `development`＋`standard-dev` 層化サンプル（24 問）での比較

| 戦略 | 正解 | 詰み解決 | 不詰確定 | `node-limit` | `TS2589` | `timeout` | 誤答 | 正解中央値 `checkTime` | 正解中央値 `Instantiations` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **A: `"none"`（採用）** | **12/24** | **8** | **4** | 9 | **0** | **3** | **0** | **2.383s** | 3,639,673 |
| **C: `"selective"`** | 11/24 | 7 | 4 | 1 | 0 | 12 | 0 | 3.239s | 5,101,429 |
| **B: `"all"`** | 9/24 | 6 | 3 | 0 | 9 | 6 | 0 | 2.309s* | 2,701,380* |

\* Strategy B の中央値は難問（`dev-m5-006`, `dev-nomate-002`, `std-dev-m3-001` 等）が脱落した 9 問のみに対する値であり、共通 9 問ペアワイズ比較では Strategy A が全問最速です。

代表的な個別問題での比較（`RunDfPnWithStats` による実測を含む）：

- **`dev-m5-006`（5 手詰）**:
  - Strategy A (`"none"`): **8.532s / 11.86M inst で正答**（`budget=478, new=308, re=161, cut=159`）
  - Strategy C (`"selective"`): ノード消費は `478 -> 442`（-36 ノード、`reExpansions: 161 -> 125`、`cacheLookups=139, cacheHits=11`, ヒット率 7.9%）へ減少したものの、キャッシュ走査・更新の型評価コストにより 20 秒制限を超過し **`timeout`**（35 秒枠の統計計測では正答）
  - Strategy B (`"all"`): **`timeout`**
- **`dev-nomate-002`（不詰）**: Strategy A `2.572s (4.43M)` / Strategy C `6.791s (8.31M)` / Strategy B **`TS2589`**
- **`std-dev-m3-001`（標準 3 手詰）**: Strategy A `15.173s (16.62M)` / Strategy C `15.831s (17.34M)` / Strategy B **`TS2589`**

### 3.3 採用判断

`smoke` 16 問および開発層化サンプル 24 問の計 40 問において、**Strategy B / C が解けて Strategy A が解けなかった問題は 0 問** であった一方、Strategy A（`"none"`）は正答数・`TS2589` 0 件・タイムアウト最少・チェック時間最速のすべてで明確に優位でした。したがって **`DefaultDfPnCacheStrategy = "none"`** を正式採用しました（`RunDfPnWithStrategy` により `"all"` / `"selective"` も引き続き再現実験可能です）。

---

## 4. 分離計測モード（`RunDfPnWithStats`）の実測統計

通常探索 `RunDfPn` へ一切の統計オーバーヘッドを混入させないため、`src/search/algorithms/df-pn/stats.ts` に分離計測モード `RunDfPnWithStats` を実装し、以下の 13 指標を収集しました（全 50 ケースの実測データ：`benchmarks/results/phase6-b-5-df-pn/df-pn-stats-sample.json`）。

- `consumedBudget`（総消費予算）、`newExpansions`（初回展開数）、`reExpansions`（同一深さ反復内の再展開数）、`thresholdCutoffs`（閾値超過中断回数）、`pnUpdates`（子復帰後の証明数・反証数更新回数）
- `cacheLookups` / `cacheHits` / `cacheMisses` / `maxCacheEntries`（キャッシュ参照・ヒット・ミス・最大登録数）
- `maxPathLength`（最大到達経路長）、`iterations`（反復深さ実行回数）、`proofNodes`（初回証明までの消費ノード数）、`completionNodes`（全最短初手検証・手順復元フェーズの消費ノード数）

### 代表ケースの実測値（`maxDepth: 7, maxNodes: 500`）

| ケース | ルール / 戦略 | 結果 | `budget` | `new` | `re` | `cutoffs` | `pnUpd` | `proof` | `comp` | `iter` | `maxPath` |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `smoke-m1-head-gold` | `all-defenses` / `none` | `solved(1)` | 9 | 9 | 0 | 0 | 8 | 2 | 7 | 1 | 1 |
| `smoke-m3-example` | `all-defenses` / `none` | `solved(3)` | 14 | 14 | 0 | 0 | 12 | 9 | 5 | 2 | 3 |
| `smoke-m5-example` | `all-defenses` / `none` | `solved(5)` | 67 | 49 | 11 | 21 | 57 | 31 | 36 | 3 | 5 |
| `smoke-interpose-distant` | `all-defenses` / `none` | `solved(5)` | 226 | 115 | 106 | 89 | 218 | 199 | 27 | 3 | 5 |
| `smoke-m7-corridor-gold` | `all-defenses` / `none` | `node-limit` | 500 | 295 | 205 | 194 | 495 | 500 | 0 | 4 | 7 |
| `eval-m5-008` | `all-defenses` / `none` | `solved(5)` | 358 | 244 | 114 | 122 | 355 | 315 | 43 | 3 | 5 |
| `eval-m5-014`（単独解決） | `all-defenses` / `none` | `solved(5)` | 387 | 218 | 156 | 86 | 371 | 312 | 75 | 3 | 5 |
| `eval-m7-025`（7 手詰） | `all-defenses` / `none` | `solved(7)` | 150 | 116 | 24 | 40 | 136 | 84 | 66 | 4 | 7 |
| `eval-nomate-001` | `all-defenses` / `none` | `no-mate` | 241 | 218 | 23 | 164 | 236 | 241 | 0 | 4 | 7 |
| `std-eval-m3-006`（単独解決） | `tsume` / `none` | `solved(3)` | 205 | 198 | 7 | 89 | 203 | 196 | 9 | 2 | 3 |
| `std-eval-m3-023`（単独解決） | `tsume` / `none` | `solved(3)` | 275 | 267 | 8 | 90 | 273 | 222 | 53 | 2 | 3 |
| `std-eval-m5-005` | `tsume` / `none` | `solved(5)` | 128 | 108 | 20 | 40 | 122 | 82 | 46 | 3 | 5 |
| `std-eval-m5-011` | `tsume` / `none` | `solved(5)` | 296 | 215 | 77 | 79 | 288 | 216 | 80 | 3 | 5 |
| `std-eval-m5-019` | `tsume` / `none` | `solved(5)` | 417 | 251 | 160 | 161 | 405 | 335 | 82 | 3 | 5 |
| `dev-m5-006` | `all-defenses` / `none` | `solved(5)` | 478 | 308 | 161 | 159 | 463 | 234 | 244 | 3 | 5 |
| `dev-m5-006`（比較用） | `all-defenses` / `selective` | `solved(5)` | 442 | 308 | 125 | 144 | 427 | 225 | 217 | 3 | 5 |

※ `eval-m3-004` は通常 `RunDfPn` では 16.671s / 18.36M inst で正答した一方、統計追跡用の `Visited` Union 更新や追加再帰が載る `RunDfPnWithStats` では `TS2589` に到達しました。この事実は、統計計測を通常探索から完全分離した設計の重要性を裏付けています。

---

## 5. 公式 6 スイート・5 アルゴリズム厳密比較結果

計測条件は全アルゴリズム完全統一です（TypeScript `7.0.2`, `preset=default`, `maxDepth=7`, `maxNodes=500`, `timeout=20000ms`, `extractTimeout=30000ms`, `jobs=1`, `gitSrcDirty=false`）。4 責務ハッシュも全既存ベースラインと完全一致しています（`measurementHash=7e21b29e6731df38`, `evaluatorHash=76050e927f8b8bb8`, `verifierHash=89597f72ed0ddea7`, `reportingHash=df17c6d95a3fda7e`）。

外部エンジン検証（`npm run verify:solver -- --algorithm df-pn --dataset benchmarks/datasets/smoke.json`）は **`matched=30, mismatched=0, limited/unverified=2 (total=32)`** であり、全 6 スイート延べ 587 問において **誤答は 0 件（`incorrect: 0`）** でした。

### 5.1 評価スイート 1：`eval-default`（182 問、`all-defenses`, `fill=auto`）

| アルゴリズム | 正解 | `node-limit` | `TS2589` | `timeout` | 誤答 | 1m | 3m | 5m | 7m | 不詰 | 正解中央値 `checkTime` | 正解中央値 `Instantiations` | 正解中央値 `Memory` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| IDDFS | 79/182 | 57 | 45 | 1 | 0 | 28/28 | 34/37 | 11/36 | 0/28 | 6/16 | 2.129s | 1,891,992 | 229,201 KB |
| Bounded DFS | 63/182 | 62 | 57 | 0 | 0 | 26/28 | 22/37 | 8/36 | 1/28 | 6/16 | 1.467s | 1,753,720 | 220,186 KB |
| Memoized IDDFS | 79/182 | 30 | 70 | 3 | 0 | 28/28 | 34/37 | 10/36 | 1/28 | 6/16 | 2.414s | 1,903,840 | 230,601 KB |
| PN-search | 79/182 | 0 | 19 | 84 | 0 | 28/28 | 34/37 | 12/36 | 1/28 | 4/16 | 1.526s | 2,299,557 | 251,071 KB |
| **df-pn（本実装）** | **88/182** | 89 | **5** | **0** | **0** | **28/28** | **36/37** | **17/36** | **1/28** | **6/16** | **1.427s** | 1,982,620 | 264,923 KB |

- **共通正答ペアワイズ比較（df-pn 視点）**:
  - 対 IDDFS：**`+9 / -0`**（共通 79 問：`checkTime` `2.129s -> 1.383s` **-35.0%**, `Inst` `-2.1%`, `Memory` `+12.9%`）
  - 対 Bounded DFS：**`+28 / -3`**（共通 60 問：`checkTime` `-0.2%`, `Inst` **-16.8%**, `Memory` `+12.3%`；Bounded DFS のみ正答：`eval-m5-007`, `eval-m5-024`, `eval-m5-030`）
  - 対 Memoized IDDFS：**`+9 / -0`**（共通 79 問：`checkTime` `2.414s -> 1.383s` **-42.7%**, `Inst` `-2.7%`, `Memory` `+12.3%`）
  - 対 PN-search：**`+9 / -0`**（共通 79 問：`checkTime` `1.526s -> 1.383s` **-9.4%**, `Inst` **-19.4%**, `Memory` `+3.1%`）
- **5 アルゴリズム合計カバレッジ（Union）**: 既存 4 方式 `89/182` → **5 方式 `91/182`**（df-pn 単独解決 2 問：`eval-m3-004`, `eval-m5-014`）

### 5.2 評価スイート 2：`standard-eval-tsume`（93 問、`tsume`, `fill=true`）

| アルゴリズム | 正解 | `node-limit` | `TS2589` | `timeout` | 誤答 | 1m | 3m | 5m | 正解中央値 `checkTime` | 正解中央値 `Instantiations` | 正解中央値 `Memory` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| IDDFS | 25/93 | 41 | 25 | 1 | 0 | 15/15 | 9/25 | 1/11 | 1.706s | 809,614 | 212,471 KB |
| Bounded DFS | 24/93 | 35 | 33 | 0 | 0 | 13/15 | 10/25 | 1/11 | 1.373s | 1,929,954 | 215,299 KB |
| Memoized IDDFS | 25/93 | 21 | 45 | 1 | 0 | 15/15 | 9/25 | 1/11 | 2.148s | 804,170 | 213,255 KB |
| PN-search | 28/93 | 0 | 59 | 6 | 0 | 15/15 | 9/25 | 4/11 | 1.554s | 1,870,284 | 227,949 KB |
| **df-pn（本実装）** | **32/93** | 22 | 27 | 12 | **0** | **15/15** | **13/25** | **4/11** | **1.334s** | 2,062,101 | 266,054 KB |

- **共通正答ペアワイズ比較（df-pn 視点）**:
  - 対 IDDFS：**`+7 / -0`**（共通 25 問：`checkTime` `1.706s -> 1.255s` **-26.4%**, `Inst` `+3.9%`, `Memory` `+10.3%`）
  - 対 Bounded DFS：**`+11 / -3`**（共通 21 問：`checkTime` `-2.1%`, `Inst` `+5.2%`, `Memory` `+12.8%`；Bounded DFS のみ正答：`std-eval-m3-003`, `std-eval-m3-021`, `std-eval-m3-022`）
  - 対 Memoized IDDFS：**`+7 / -0`**（共通 25 問：`checkTime` `2.148s -> 1.255s` **-41.6%**, `Inst` `+4.6%`, `Memory` `+9.9%`）
  - 対 PN-search：**`+4 / -0`**（共通 28 問：`checkTime` `1.554s -> 1.312s` **-15.6%**, `Inst` **-9.4%**, `Memory` `+6.1%`）
- **5 アルゴリズム合計カバレッジ（Union）**: 既存 4 方式 `33/93` → **5 方式 `35/93`**（df-pn 単独解決 2 問：`std-eval-m3-006`, `std-eval-m3-023`）

### 5.3 その他 4 スイート（`smoke-default`, `smoke-tsume`, `dev-default`, `standard-dev-tsume`）

| スイート | IDDFS | Bounded DFS | Memoized IDDFS | PN-search | **df-pn（本実装）** | df-pn の失敗内訳（Node / TS2589 / TO / 誤答） |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `smoke-default` (16) | 15/16 | 12/16 | 15/16 | 15/16 | **15/16** | `1 / 0 / 0 / 0`（共通 15 問：対 IDDFS `checkTime -20.0%`） |
| `smoke-tsume` (16) | 15/16 | 14/16 | 15/16 | 15/16 | **15/16** | `1 / 0 / 0 / 0`（共通 15 問：対 IDDFS `checkTime -21.1%`） |
| `dev-default` (180) | — | 61/180 | 75/180 | 79/180 | **91/180** | `83 / 4 / 2 / 0`（5m: **23/36**、対 PN `+12/-0`、単独解決 6 問） |
| `standard-dev-tsume` (100) | — | 26/100 | 29/100 | 29/100 | **35/100** | `29 / 36 / 0 / 0`（3m: **19/25**、対 PN `+6/-0`、単独解決 4 問） |

### 5.4 個別ハイライト比較（代表難問）

| 問題 ID | IDDFS | Bounded DFS | Memoized IDDFS | PN-search | **df-pn** |
| --- | --- | --- | --- | --- | --- |
| `eval-m7-025` (7m) | `node-limit` (8.10s) | `correct` (5.11s, 8.92M) | `correct` (6.83s, 8.27M) | `correct` (5.16s, 6.90M) | **`correct` (1.81s, 2.15M)** |
| `eval-m5-008` (5m) | `node-limit` (10.90s) | `node-limit` (7.58s) | `node-limit` (15.86s) | `correct` (16.11s, 12.43M) | **`correct` (3.02s, 7.03M)** |
| `eval-m5-014` (5m) | `TS2589` (14.03s) | `TS2589` (5.57s) | `TS2589` (7.44s) | `timeout` (>20s) | **`correct` (4.18s, 8.01M)** |
| `eval-m3-004` (3m) | `node-limit` (13.48s) | `TS2589` (6.61s) | `TS2589` (13.54s) | `TS2589` (6.98s) | **`correct` (16.67s, 18.36M)** |
| `std-eval-m5-005` (5m) | `TS2589` (6.66s) | `node-limit` (7.11s) | `TS2589` (8.48s) | `correct` (4.90s, 10.16M) | **`correct` (2.79s, 6.26M)** |
| `std-eval-m5-011` (5m) | `node-limit` (10.21s) | `node-limit` (6.94s) | `TS2589` (9.27s) | `correct` (6.13s, 10.71M) | **`correct` (2.47s, 4.88M)** |
| `std-eval-m5-019` (5m) | `node-limit` (8.92s) | `node-limit` (6.53s) | `node-limit` (14.57s) | `correct` (8.91s, 18.89M) | **`correct` (4.52s, 8.33M)** |
| `std-eval-m3-006` (3m) | `node-limit` (10.32s) | `TS2589` (6.55s) | `TS2589` (7.12s) | `TS2589` (6.64s) | **`correct` (7.46s, 10.47M)** |

---

## 6. 実測事実と仮説の切り分け・残存課題

### 6.1 確認された実測事実（Facts）

1. **全 6 スイートで単体最高正答数・IDDFS/Memoized/PN に対し退行 0 件**:
   - `eval-default` 88/182（+9/-0）、`standard-eval-tsume` 32/93（対 IDDFS +7/-0, 対 PN +4/-0）、`dev-default` 91/180（対 PN +12/-0）、`standard-dev-tsume` 35/100（対 PN +6/-0）。
2. **PN-search の最大弱点であったタイムアウトと `TS2589` が劇的に減少**:
   - `eval-default`: `timeout` `84 -> 0`、`TS2589` `19 -> 5`（IDDFS 45 / Bounded DFS 57 / Memoized 70 に対しても最小）。
   - `eval-m7-025`・`eval-m5-008`・`std-eval-m5-005/011/019` などの 5〜7 手詰で、PN-search より `checkTime` が 2.0〜5.3 倍高速、`Instantiations` が 1.6〜3.2 倍削減。
3. **不詰証明力の回復**:
   - `eval-default` の不詰は PN-search 4/16 → df-pn 6/16 へ回復（IDDFS と同等）。
4. **副作用・限界も明確に実測された**:
   - `Memory used`（tsc 診断値）は共通正答中央値で IDDFS 比 +10.3%〜+12.9%、PN-search 比 +3.1%〜+6.1% 増加（`src/search/algorithms/df-pn/` 10 モジュールが公開エントリから型グラフに読み込まれる初期コスト等を含む）。
   - `eval-default` では 89/182 問が `node-limit`（うち多くは 7〜19 手詰および深探索の不詰）で終了。`smoke-m7-corridor-gold` では 500 予算のうち `reExpansions = 205`（41%）が閾値切替後の再展開に消費された。
   - `standard-eval-tsume` では `TS2589` が 27 件、`timeout` が 12 件（PN-search 6 件・IDDFS 1 件より増加）発生した。これは PN-search が `TS2589`（59 件）で早期終了していた問題の一部が df-pn ではより深く探索継続できた結果、一部は正答（+4 問）へ到達し、一部は 20 秒タイムアウトへ移行したためであり、`timeout` 増自体は単なる改善とみなさず残存課題として扱う。
   - Bounded DFS のみが解いた 3 問（`eval-default`: `eval-m5-007/024/030`, `standard-eval-tsume`: `std-eval-m3-003/021/022`）は df-pn では未解決（`node-limit` または `TS2589`）。

### 6.2 構造的仮説（Hypotheses）

- **なぜ置換表なし df-pn（Strategy A）が PN-search や置換表あり df-pn（Strategy B/C）を大きく上回ったか**:
  1. TypeScript 型システムでは O(1) ミュータブルハッシュ表が存在せず、置換表の走査・更新コストが 1 ノードあたり数十〜数百インスタンス化を消費する一方、`maxDepth=7, maxNodes=500` の探索規模では経路キャッシュのヒット率が約 0〜8% に留まったため、キャッシュ管理のコストがノード削減益を大きく上回ったと推測される。
  2. 一方で df-pn の親フレーム内ローカル子要約（`Children`）は、現在の探索経路上の全親ノードで直接の子の `(pn, dn)` を O(分岐数) で保持し続けるため、「置換表なし」でもルートおよび浅い階層の有望枝選択と閾値切替（`secondMin + 1`）が機能し、PN-search の Zipper 全体再構築コストを完全に払拭できたと考えられる。
- **`standard-eval-tsume` で `TS2589`（27 件）・`timeout`（12 件）が残る原因**:
  - `fillDefenderHand: true` かつ `rules: "tsume"` では玉方の合駒候補が極めて多く、無駄合判定（`EffectiveDefenseMovesForRulesUnchecked`）が 1 ノードあたり大量のインスタンス化と再帰深度を消費しているため、探索アルゴリズム単体の改善だけでは解消しきれない共通ルール側の計算コストが支配的になっている可能性が高い。

---

## 7. Phase 6-B-6 に向けた最適化候補

1. **共通ルール層（`src/tsume/` / `src/rules/`）のボトルネック最適化**:
   - `standard-eval-tsume` で全アルゴリズム共通の障壁となっている無駄合判定・合駒生成の軽量化は、IDDFS・PN・df-pn すべてに波及する最大レバレッジ候補です。
2. **df-pn の再展開コスト削減（軽量な親フレーム拡張・手数別予算最適化）**:
   - 汎用置換表ではなく、例えば「深さ 1〜2 階層の証明済み（`mate`）／確定不詰（`no-mate`）子のみを親フレーム近傍で軽量保持する」「初回証明後の `VerifyDfPnRootFirstMoves` での重複展開を減らす」といった超軽量最適化の検証価値があります。
3. **デフォルトアルゴリズム再評価およびハイブリッド／切替指針の策定**:
   - 5 アルゴリズム（IDDFS / Bounded DFS / Memoized IDDFS / PN-search / df-pn）の総合比較を踏まえ、`eval-default`・`standard-eval-tsume` 双方で大幅リードかつ退行ゼロの `df-pn` を含めた推奨構成とデフォルト方針を Phase 6-B-6 で総合判断します。

---

## 8. 参考文献

- 長井歩（1999）「df-pn アルゴリズムと詰将棋を解くプログラムへの応用」情報処理学会研究報告（ゲーム情報学）
- Ayumu Nagai (2002). *Df-pn Algorithm for Searching AND/OR Trees and Its Applications*. Ph.D. Thesis, Department of Information Science, University of Tokyo.
- L. Victor Allis, Maarten van der Meulen, and H. Jaap van den Herik (1994). *Proof-Number Search*. Artificial Intelligence, 66(1), 91–124.

---

## 9. 計測成果物一覧

- 公式 6 スイート計測結果・レポート：`benchmarks/results/phase6-b-5-df-pn/{smoke-default,smoke-tsume,eval-default,standard-eval-tsume,dev-default,standard-dev-tsume}/`
- 厳密比較レポート（22 本）：`benchmarks/results/phase6-b-5-df-pn/comparisons/`
- 分離計測統計サンプル（50 ケース）：`benchmarks/results/phase6-b-5-df-pn/df-pn-stats-sample.json`
