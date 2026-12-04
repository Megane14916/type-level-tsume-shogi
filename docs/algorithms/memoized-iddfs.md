# Memoized IDDFS（キャッシュ・置換表付き反復深化 AND/OR 探索）設計・評価ドキュメント

本ドキュメントは、Phase 6-B-3 として独立モジュール（`src/search/algorithms/memoized-iddfs/`）に実装した **Memoized IDDFS（`algorithm: "memoized-iddfs"`）** の探索・キャッシュ設計、履歴依存性（連続王手の千日手）と正確性の扱い、戦略比較（Strategy A/B/C）、実測キャッシュ統計、および IDDFS（`baseline-v3-iddfs`）・Bounded DFS（`phase6-b-2-bounded-dfs`）との 3 アルゴリズム定量比較結果をまとめたものです。

---

## 1. 探索方式と IDDFS・Bounded DFS との違い

| 観点 | IDDFS（`"iddfs"`） | Bounded DFS（`"bounded-dfs"`） | Memoized IDDFS（`"memoized-iddfs"`） |
|---|---|---|---|
| 探索構造 | 深さ `1 → 3 → 5 → ... → maxDepth` の反復深化 | 反復深化なし（最大奇数深さへの一括探索） | 深さ `1 → 3 → 5 → ... → maxDepth` の反復深化＋型レベル置換表 |
| 深さ横断再利用 | なし（浅い深さの結果を毎回再探索） | 反復自体がない | 確定済み局面結果（`mate` / `no-mate`）を置換表で次深さへ引き継ぎ |
| 合流局面再利用 | なし | なし | 同一深さ内でも手順前後で合流した同一攻め方局面を再利用 |
| 1〜3 手詰の安定性 | 高い（浅い深さから順に確定） | 誤分岐潜り込みで低下しやすい | IDDFS と同等の 1〜3 手詰求解率を維持 |
| ルート最適化 | 深さごとに初手生成 | 1 回のみ生成 | ルート初手リストとルート局面キーを反復前に 1 回のみ生成 |

### 1.1 基本フロー（`MemoIterativeDeepening`）
1. ルート局面に対して、反復開始前に 1 回だけ `OrderAttackMoves<GenerateCheckMovesUnchecked<Pos>>` と `RootKey = PositionKey<Pos, Rules>` を計算する。
2. 探索深さ `CurrentDepth = 1, 3, 5, ...`（`maxDepth` 以下）に対し、`MemoSearchAtDepth` を順に実行する。
3. 置換表 `Cache`（初期値 `EmptyCache = {}`）と残りノード予算 `Budget` は、すべての兄弟手・すべての子孫ノード・すべての反復深化ステップを通して単一に引き継ぐ。
4. いずれかの深さで `solved` / `no-mate` / `node-limit` / `internal-error` が確定した時点で終了し、`depth-limit` の場合のみ次の奇数深さ `Add<CurrentDepth, 2>` へ進む。

---

## 2. キャッシュのデータ構造とキャッシュキー設計

### 2.1 型レベル置換表のデータ構造（`types.ts` / `cache.ts`）

```ts
export type TranspositionTable = Record<string, CacheEntry>;
export type EmptyCache = {};

// 採用戦略（Strategy C）の追加専用更新（Omit なし）
export type PutCacheEntry<
  Cache extends TranspositionTable,
  Key extends string,
  Entry extends CacheEntry,
> = Cache & { readonly [P in Key]: Entry };
```

- **追加専用（Append-only）交差型マップ**: TypeScript の型レベルでは `Omit<Cache, K>` による上書きがエントリ数 N に対して全キー走査 O(N) の再構築を誘発する。採用戦略（Strategy C）では **一度確定した `mate` / `no-mate` のみを格納する** ため同一キーの上書きが不要となり、`Omit` を完全に排除した `Cache & { readonly [P in Key]: Entry }` で更新できる。
- **キー空間の 2 層分離**:
  - **履歴非依存キー（グローバル）**: `` `G:${PosKey}` ``（任意の到達経路から安全に再利用可能）
  - **履歴依存キー（スコープ付き）**: `` `H:${HistoryKey}@${PosKey}` ``（同一履歴集合からのみ再利用可能）

### 2.2 単射・非分配の局面キー（`position-key.ts`）

局面キー `PositionKey<P, Rules>` は **「手番・盤面 81 マス・先手持ち駒 7 種・後手持ち駒 7 種・ルールモード（`tsume` / `all-defenses`）」** をすべて含む単射なテンプレートリテラル型です。

```text
<turn>|<rules>|<boardKey>|<blackHandKey>/<whiteHandKey>
```

型レベル計算量と `TS2590`（Union 複雑度上限）を回避するため、以下の工夫を導入しています。

1. **9 段末尾再帰＋空段 O(1) スキップ（`RankSquaresMap`）**:
   - 盤面 81 マスを一括テンプレートリテラルに展開するとジェネリック文脈で `TS2590` を誘発するため、段単位の末尾再帰 `AppendBoardRanks` とマス単位の末尾再帰 `AppendRankCells` に分離。
   - 各段で `[B[RankSquaresMap[R]]] extends [null]` が真（その段に駒が 1 枚もない）なら即座に `"."` を出力して 9 マスの走査をスキップ。詰将棋では空き段が多いため、キー生成コストを大幅に削減できる。
2. **持ち駒 7 種の単射エンコード（`HandKey`）**:
   - `R, B, G, S, N, L, P` の枚数を固定順の区切り文字列 `${R},${B},${G},${S},${N},${L},${P}` で表現し、異なる持ち駒構成の衝突を完全に防止する。
3. **非分配保証**:
   - `[P] extends [Position]` 形式でチェックし、盤面・手番・持ち駒の Union 展開を防止。`tests/search/memoized-iddfs.test.ts` で盤面 1 マス違い・手番違い・攻め方/玉方持ち駒違い・ルールモード違いのすべてが互いに異なるキーになることを型レベルテストで検証済み。
4. **O(1) 履歴キー延伸（`ExtendHistoryKey`）**:
   - 探索経路の履歴キー `HistoryKey` は、既存の `HistoryKey` 文字列と新しい攻め方局面キー `PosKey` を連結する `` `${HistoryKey};${PosKey}` `` で O(1) 更新し、履歴タプル全体の再シリアライズを回避。

---

## 3. 履歴依存性（連続王手の千日手）と健全性保証

詰将棋では **連続王手の千日手は攻め方の反則（不詰 `no-mate`）** です。同一の盤面・持ち駒・手番であっても、到達経路（`History`）が異なれば「千日手で不詰」になる経路と「千日手にならず詰み」になる経路が分岐するため、単純な盤面キーのみでキャッシュすると **誤答（健全性違反）** を起こします。

Memoized IDDFS では以下の 4 原則で履歴依存性を厳密に制御しています。

1. **千日手チェックをキャッシュ参照より必ず先に実行**:
   - `MemoAttackNode` の入口で、キャッシュ参照（`LookupCache`）の前に `IsPerpetualCheckRepetitionUnchecked<Pos, History>` を判定する。これにより、現在の到達経路で千日手が成立している局面に対して、別経路で格納されたグローバル `mate` エントリを誤適用する事故を構造的に防ぐ。
2. **`hitRepetition: boolean` フラグの厳密な伝播**:
   - すべての探索結果（`MemoNodeResult`）に「部分木のいずれかで連続王手の千日手判定に依存したか」を示す `hitRepetition` フラグを持たせ、OR ノード・AND ノード双方で論理和（`Or`）伝播する。
   - ただし、詰み（`mate`）が確定した時点で「その詰み手順自身（および玉方の全有効応手に対する詰み部分木）が千日手回避によって選択された可能性があるか」を区別する。
3. **グローバル格納（`G:`）vs 履歴スコープ格納（`H:`）の使い分け**:
   - **`no-mate`（確定不詰）**:
     - `hitRepetition: false`（千日手に一度も依存せず純粋に不詰が証明された） → 任意の履歴からでも詰まないため **`G:${PosKey}`** に格納。
     - `hitRepetition: true`（千日手による不詰が関与した） → 他経路では詰む可能性があるため **`H:${HistoryKey}@${PosKey}`** にのみ格納。
   - **`mate`（確定詰み）**:
     - `length` が `0` または `1`（即詰み：後続の攻め方手が存在せず千日手が起き得ない） → 入口で現経路の千日手チェックを通過した局面なら常に有効なため **`G:${PosKey}`** に格納。
     - `length >= 3` → 長い手順の途中で経路依存の千日手回避が起き得るため、安全側に倒して **`H:${HistoryKey}@${PosKey}`** に格納。
4. **参照順序（`LookupCache`）**:
   - まずグローバルキー `G:${PosKey}` を確認し、存在しなければ履歴スコープキー `H:${HistoryKey}@${PosKey}` を確認する。

---

## 4. キャッシュの再利用条件と未確定結果の扱い

### 4.1 再利用条件（`AttackNode` において `RemainingPly` を指定して参照）

| 格納エントリ | 参照条件 | 返却結果 | 備考 |
|---|---|---|---|
| `kind: "mate"`（手数 `L`, `moves`） | `L <= RemainingPly` | **`mate`**（`moves`, `length: L`）を即座に返却 | 浅い深さで確定した最短詰みをそのまま再利用（深さ横断・同一深さ合流の両方） |
| `kind: "mate"`（手数 `L`, `moves`） | `L > RemainingPly` | **`depth-limit`** を即座に返却 | 最短詰み手数が `L` であることが証明済みなので、`RemainingPly < L` で詰みは存在しない |
| `kind: "no-mate"` | 任意の `RemainingPly` | **`no-mate`** を即座に返却 | 残深さに依存せず確定不詰（深さ 1/3/5 で証明された不詰を深さ 3/5/7 で即枝刈り） |
| 未格納（ミス） | - | 通常展開へ進む | 確定結果（`mate` / `no-mate`）が得られた場合のみ格納 |

### 4.2 キャッシュしない結果（誤用防止）
- **`node-limit`**: 予算枯渇による中断であり、局面の真の評価ではないため **絶対にキャッシュしない**。
- **`internal-error`**: 計算不能エラーであり、`no-mate` や `depth-limit` に変換せず即座に伝播し **絶対にキャッシュしない**。
- **`depth-limit`（採用戦略 C）**: 後述の実験結果に基づき、`depth-limit` はキャッシュに格納しない（格納しても次の反復深さでは常にミスし、置換表肥大化と `Omit` コストだけが増大するため）。
- **葉ノード（`RemainingPly = 0`）および `DefendNode`**: 採用戦略 C ではキャッシュ対象外とする（理由：第 6 節）。

---

## 5. ノード予算の管理仕様

共通の 10 進逆順桁タプル `NodeBudget` を 1 回の求解全体で共有します。

- **キャッシュヒット時**: 局面展開を行わず即座に結果を返すため **ノード予算を消費しない（0 ノード）**。ただし、キャッシュに保存された過去の `remainingBudget` を復元することは決して行わず、**常に呼び出し元から渡された現在の `Budget` をそのまま引き継ぐ**。
- **キャッシュミス時**: 既存 IDDFS と同様に予算枯渇チェック後に **1 ノード消費** して展開する。
- **比較時の注意**: 上記のとおり「キャッシュヒット＝0 消費、ミス＝1 消費」であるため、Memoized IDDFS の消費ノード数（`expandedNodes`）は IDDFS のノード予算消費数と完全には同一の尺度ではありません（ヒット分だけ実質的な探索木展開が節約されます）。性能評価では消費ノード数だけでなく、**求解成功率・`Instantiations`・`Types`・コンパイル時間（`checkTime` / `processTime`）・メモリ使用量・`TS2589` 件数** を主指標とします。

---

## 6. 型評価コストの分析とキャッシュ戦略の比較（Strategy A / B / C）

TypeScript の型システムでは置換表の読み書き自体が型インスタンス化と再帰深度を消費します。開発用データセット（`development` の 5 手詰 20 問＋不詰 16 問）および `smoke` 上で、3 つのキャッシュ戦略を実測比較しました。

| 戦略 | キャッシュ対象ノード | 保存する結果種別 | 上書き方式 | 開発用 5 手詰 (20 問) 正解 / TO | 共通 5 手詰 vs IDDFS (`checkTime` / `Inst`) | 採否と根拠 |
|---|---|---|---|---:|---|---|
| **Strategy A** | `AttackNode` + `DefendNode` | `mate` + `no-mate` + `depth-limit` | `Omit<Cache, K> & ...` | 6 / 20（TO 2 問） | `checkTime +91.59%`, `Inst +7.96%` | **却下**: `depth-limit` が次深さで必ずミスする上に `Omit` による O(N) 型マップ再構築が致命的 |
| **Strategy B** | `AttackNode` + `DefendNode` | 確定済み `mate` + `no-mate` のみ | 追加専用交差型（`Omit` なし） | 6 / 20（TO 0 問） | `checkTime +41.30%`, `Inst +5.07%`（不詰は `checkTime -21.59%`） | **却下**: `Omit` 排除で大幅改善したが、`DefendNode` のキー構築＋参照コストが上回る |
| **Strategy C（採用）** | **`AttackNode` のみ**（`RemainingPly > 0`） | **確定済み `mate` + `no-mate` のみ** | **追加専用交差型（`Omit` なし）** | **6 / 20（TO 0 問）** | **`checkTime +32.35%`, `Inst +4.41%`**（20/20 問で A・B より少 `Inst`） | **採用**: 3 戦略中で最小 `Instantiations`・最速 `checkTime`・`smoke-nomate-uchifuzume` で vs IDDFS `-17.1%` Inst |

さらに、Strategy C では `IncludeVariations = false`（通常ベンチマーク条件）のとき `SolutionEntry` / `DefenseVariation` の構築を省略し、ルート初手生成を反復深化ループ外へ括り出すことで 1 手詰の固定コストも削減しています。

---

## 7. 実測キャッシュ統計（分離計測モード `RunMemoizedIDDFSWithStats`）

通常求解（`RunMemoizedIDDFS`）の性能に統計カウンタ更新のオーバーヘッドを持ち込まないよう、統計計測は **`RunMemoizedIDDFSWithStats`**（`src/search/algorithms/memoized-iddfs/stats.ts`）に完全分離しています。

以下は、`smoke.json` 全 16 問（`all-defenses` / `tsume` の 32 ケース）および代表的な評価問題 4 問（計 **36 ケース**、`maxDepth: 7, maxNodes: 500`）に対して `RunMemoizedIDDFSWithStats` を TypeScript 7.0.2 で実測抽出した結果（`benchmarks/results/phase6-b-3-memoized-iddfs/cache-stats-smoke.json`、全 36 件エラー 0 件）の抜粋です。

> [!NOTE]
> 以下の数値はすべて `RunMemoizedIDDFSWithStats` による実測値です。全 587 問のベンチマーク全体に対する統計計測は通常求解とは別処理になるため実施しておらず、実測済みの 36 ケースのみを記載しています。

| 問題 ID | ルール | 結果 | `cacheLookups` | `cacheHits` | `cacheMisses` | `cacheStores` | `crossDepthHits` | `maxCacheEntries` | `expandedNodes` |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `smoke-m1-*`（1手詰 7 問） | 両ルール | `solved` | 0 | 0 | 0 | 0 | 0 | 0 | 8〜15 |
| `smoke-m3-example` | 両ルール | `solved` | 2 | 0 | 2 | 1 | 0 | 1 | 14 |
| `smoke-m3-white-attacker` | 両ルール | `solved` | 2 | 0 | 2 | 1 | 0 | 1 | 11 |
| `smoke-m5-example` | 両ルール | `solved` | 19 | **2** | 17 | 7 | **2** | 7 | 76 |
| `smoke-m7-corridor-gold` | 両ルール | `node-limit` | 76 | **2** | 74 | 8 | **2** | 8 | 500 |
| `smoke-interpose-useless` | `all-defenses` / `tsume` | `solved` | 7 / 0 | 0 / 0 | 7 / 0 | 4 / 0 | 0 / 0 | 4 / 0 | 34 / 5 |
| `smoke-interpose-distant` | `all-defenses` / `tsume` | `solved` | 63 / 0 | **2** / 0 | 61 / 0 | 17 / 0 | **2** / 0 | 17 / 0 | 222 / 5 |
| `smoke-nomate-uchifuzume` | 両ルール | `no-mate` | 25 | **1** | 24 | 6 | **1** | 6 | 64 |
| `smoke-nomate-escape` | 両ルール | `no-mate` | 9 | 0 | 9 | 5 | 0 | 5 | 27 |
| **`eval-m7-025`**（7手詰・新規解決） | `all-defenses` | **`solved`** | **122** | **12** | 110 | 12 | **9** | 12 | **454** |
| **`eval-m5-029`**（5手詰・単独解決） | `all-defenses` | **`solved`** | 55 | 0 | 55 | 13 | 0 | 13 | 259 |
| `eval-nomate-001`（不詰） | `all-defenses` | `no-mate` | 107 | **2** | 105 | 5 | **2** | 5 | 345 |
| `eval-m3-001`（3手詰） | `all-defenses` | `solved` | 22 | 0 | 22 | 4 | 0 | 4 | 244 |

### キャッシュ統計から判明した事実
1. **`eval-m7-025`（7 手詰）での明確なキャッシュ効果**: `122` 回の参照中 **`12` 回のヒット（ヒット率 9.8%）** が発生（うち **9 回が深さ横断ヒット、3 回が同一深さ合流ヒット**）。これにより IDDFS では `maxNodes: 500` を超過していた探索が **`expandedNodes: 454`** に収まり、初の IDDFS 系 7 手詰解決を達成した。
2. **1 手詰および無駄合除外後の 1 手詰ではキャッシュ参照 0 回**: 葉ノードを除外しているため、`smoke-m1-*` や `smoke-interpose-*`（`tsume`）では `cacheLookups = 0, cacheStores = 0` となり、浅い問題での余分な置換表肥大化を防いでいる。
3. **`eval-m5-029` はキャッシュヒット 0 回で単独解決**: IDDFS では `TS2589`、Bounded DFS では `node-limit` だった `eval-m5-029` を解決できた主因は、キャッシュヒットではなく Memoized IDDFS のルート初手 1 回事前計算・`variations: false` 中間構築省略・独立した再帰構成による型再帰深度の軽減であることが実測から確認できた。
4. **全体としてのヒット率の限界**: Strategy C（確定結果のみ保存）では、3〜5 手詰の多くでキャッシュヒットが 0〜2 回（ヒット率 0〜10% 程度）に留まる一方、ミスした全 `AttackNode` で `PositionKey` 構築と交差型参照のコストが発生する。

---

## 8. ベンチマーク評価結果（3 アルゴリズム厳密比較）

### 8.1 計測条件と厳密比較の成立確認
- **コミット / 環境**: `gitCommit: 27ca8c722a38`（`gitSrcDirty: false`）、TS `7.0.2`、Node `v26.13.1`、`cshogi 1.3.3` / `python-shogi 1.1.1`、`--jobs 1`、`--timeout 20000`、`--extract-timeout 30000`、`preset=default`（`maxDepth: 7, maxNodes: 500`）
- **ハッシュ整合性**: `measurementHash` (`7e21b29e6731df38`), `evaluatorHash` (`76050e927f8b8bb8`), `verifierHash` (`89597f72ed0ddea7`), `reportingHash` (`df17c6d95a3fda7e`) の **4 項目すべてが `baseline-v3-iddfs` および `phase6-b-2-bounded-dfs` と完全一致**。
- **比較レポート保存先**: `benchmarks/results/phase6-b-3-memoized-iddfs/comparisons/`（対 IDDFS 4 件・対 Bounded DFS 6 件の計 10 件すべてで `--allow-algorithm-difference` **比較可能判定 OK**）。
- **正確性**: 全 6 スイート延べ **587 問**（および `verify:solver --algorithm memoized-iddfs` 32 件）を通じて **誤答 `incorrect: 0`・内部エラー `internal-error: 0`**。両スモークスイートは `--strict` ゲートを **STRICT PASS**。

### 8.2 3 アルゴリズム全体比較（全 6 スイート）

| スイート | 問題数 | IDDFS 正解 (`Node`/`Comp`/`TO`) | Bounded DFS 正解 (`Node`/`Comp`/`TO`) | **Memoized IDDFS 正解 (`Node`/`Comp`/`TO`)** | 誤答 (Memo) |
|---|---:|---|---|---|---:|
| `smoke-default` (`all-defenses`) | 16 | 15 (93.8%) (`1`/`0`/`0`) | 12 (75.0%) (`4`/`0`/`0`) | **15 (93.8%) (`1`/`0`/`0`)** | 0 |
| `smoke-tsume` (`tsume`) | 16 | 15 (93.8%) (`1`/`0`/`0`) | 14 (87.5%) (`2`/`0`/`0`) | **15 (93.8%) (`1`/`0`/`0`)** | 0 |
| `eval-default` (`all-defenses`) | 182 | 79 (43.4%) (`57`/`45`/`1`) | 63 (34.6%) (`62`/`57`/`0`) | **79 (43.4%) (`30`/`70`/`3`)** | 0 |
| `standard-eval-tsume` (`tsume`, `fill=true`) | 93 | 25 (26.9%) (`41`/`25`/`1`) | 24 (25.8%) (`35`/`33`/`0`) | **25 (26.9%) (`21`/`45`/`1`)** | 0 |
| `dev-default` (`all-defenses`) | 180 | - | 61 (33.9%) (`62`/`57`/`0`) | **75 (41.7%) (`29`/`70`/`6`)** | 0 |
| `standard-dev-tsume` (`tsume`, `fill=true`) | 100 | - | 26 (26.0%) (`31`/`43`/`0`) | **29 (29.0%) (`32`/`39`/`0`)** | 0 |

### 8.3 共通正解問題でのペアワイズ中央値比較（`--allow-algorithm-difference`）

#### 対 IDDFS（`baseline-v3-iddfs` → `memoized-iddfs`）

| スイート | 共通正解 | `processTime` 中央値 | `checkTime` 中央値 | `Instantiations` 中央値 | `Types` 中央値 | `TS Memory used` 中央値 |
|---|---:|---:|---:|---:|---:|---:|
| `eval-default` | 77 問 | `2,332 → 2,658 ms` (+13.98%) | `2.041 → 2.387 s` (+16.95%) | `1,868,662 → 1,877,348` (+0.46%) | `159,658 → 149,520` (**-6.35%**) | `228,651 → 229,336 KB` (+0.30%) |
| `standard-eval-tsume` | 25 問 | `1,965 → 2,345 ms` (+19.34%) | `1.706 → 2.148 s` (+25.91%) | `809,614 → 804,170` (**-0.67%**) | `148,746 → 137,866` (**-7.31%**) | `212,471 → 213,255 KB` (+0.37%) |
| `smoke-default` | 15 問 | `1,705 → 1,786 ms` (+4.75%) | `1.501 → 1.563 s` (+4.13%) | `700,981 → 693,928` (**-1.01%**) | `143,914 → 132,986` (**-7.59%**) | `205,720 → 207,261 KB` (+0.75%) |
| `smoke-tsume` | 15 問 | `1,770 → 1,766 ms` (-0.23%) | `1.561 → 1.546 s` (-0.96%) | `690,968 → 689,204` (**-0.26%**) | `144,128 → 133,122` (**-7.64%**) | `206,181 → 207,304 KB` (+0.54%) |

#### 対 Bounded DFS（`bounded-dfs` → `memoized-iddfs`）

| スイート | 共通正解 | 正解数差分 | `processTime` 中央値 | `checkTime` 中央値 | `Instantiations` 中央値 | `Types` 中央値 |
|---|---:|---:|---:|---:|---:|---:|
| `eval-default` | 56 問 | **63 → 79 (+16)**（+23/-7） | `1,500 → 2,267.5 ms` (+51.17%) | `1.304 → 2.023 s` (+55.20%) | `1,164,783 → 1,369,968` (+17.62%) | `123,426 → 141,769` (+14.86%) |
| `standard-eval-tsume` | 19 問 | **24 → 25 (+1)**（+6/-5） | `1,445 → 2,025 ms` (+40.14%) | `1.234 → 1.837 s` (+48.87%) | `767,047 → 770,115` (+0.40%) | `120,293 → 136,892` (+13.80%) |
| `dev-default` | 52 問 | **61 → 75 (+14)**（+23/-9） | `1,980 → 2,156 ms` (+8.89%) | `1.729 → 1.930 s` (+11.60%) | `882,569 → 763,010` (**-13.55%**) | `119,014 → 133,573` (+12.23%) |
| `standard-dev-tsume` | 22 問 | **26 → 29 (+3)**（+7/-4） | `2,086 → 1,605.5 ms` (**-23.03%**) | `1.820 → 1.387 s` (**-23.77%**) | `1,045,233 → 716,732` (**-31.43%**) | `124,003 → 133,744` (+7.86%) |

### 8.4 手数別の求解率比較（`eval-default` 全 182 問）

| 手数 | 問題数 | IDDFS 正解 | Bounded DFS 正解 | **Memoized IDDFS 正解** | 対 IDDFS 共通正解 `Instantiations` 中央値（減少数） |
|---|---:|---:|---:|---:|---|
| **1 手詰** | 28 | 28 (100.0%) | 26 (92.9%) | **28 (100.0%)** | `634,794 → 629,108` (-0.9% / **28/28 問で減少**) |
| **3 手詰** | 37 | 34 (91.9%) | 22 (59.5%) | **34 (91.9%)** | `2,462,566 → 2,513,607` (+2.1% / 0/34 問で減少) |
| **5 手詰** | 36 | 11 (30.6%) | 8 (22.2%) | **10 (27.8%)**（+1/-2） | `8,151,449 → 8,414,855` (+3.2% / 0/9 問で減少) |
| **7 手詰** | 28 | 0 (0.0%) | 1 (3.6%) | **1 (3.6%)**（`eval-m7-025`） | `8,273,770 inst`（Bounded DFS の `8,921,513` より少） |
| **9〜19 手詰** | 37 | 0 (0.0%) | 0 (0.0%) | 0 (0.0%) | - |
| **不詰 (`no-mate`)** | 16 | 6 (37.5%) | 6 (37.5%) | **6 (37.5%)** | `5,259,023 → 5,273,213` (+0.3% / **5/6 問で減少**) |
| **合計** | **182** | **79 (43.4%)** | **63 (34.6%)** | **79 (43.4%)** | **3 方式和集合: 88/182**（IDDFS+BDFS: 87, Memo単独: `eval-m5-029`） |

### 8.5 失敗要因遷移の詳細（なぜ `node-limit` が半減し `TS2589` が増えたか）

IDDFS → Memoized IDDFS における結果カテゴリの遷移行列を集計すると、Memoized IDDFS の本質的なトレードオフが鮮明に現れます。

- **`eval-default`（182 問）**:
  - `node-limit` → `compiler-limit (TS2589)`: **23 問**
  - `node-limit` → `timeout`: **3 問**
  - `node-limit` → `correct`: **1 問**（`eval-m7-025`）
  - `compiler-limit` → `correct`: **1 問**（`eval-m5-029` — 3 アルゴリズム中で Memoized IDDFS のみ解決）
  - `correct` → `compiler-limit (TS2589)`: **2 問**（`eval-m5-011`, `eval-m5-017`）
  - 結果：`node-limit` が **`57 → 30`（-47.4%）** にほぼ半減した一方、`compiler-limit` が **`45 → 70`（+55.6%）** に増加。
- **`standard-eval-tsume`（93 問）**:
  - `node-limit` → `compiler-limit (TS2589)`: **20 問**
  - `node-limit` → `timeout`: **1 問**
  - `correct` → `correct`: **25/25 問**（退行 0 件）
  - 結果：`node-limit` が **`41 → 21`（-48.8%）** に半減した一方、`compiler-limit` が **`25 → 45`（+80.0%）** に増加。

**メカニズムの解説**:
1. 置換表 `Cache & { [K]: Entry }` を探索全体でスレッド渡しし、各 `AttackNode` で `PositionKey` 構築＋`LookupCache` を行うことで、型評価スタックと交差型の構造深度が増える。
2. そのため、キャッシュヒットによって展開ノード数は確実に削減されるものの、IDDFS では 500 ノードに到達して `node-limit` で停止していた難しい局面（23 問 / 20 問）の多くが、500 ノードに達するより先に TypeScript コンパイラの型再帰深度上限 **`TS2589`**（または 20 秒タイムアウト）に到達した。
3. 同様に、共通正解問題でも `Types` は `-6.35%`〜`-7.64%` 減少し、`Instantiations` も横ばい〜微減（`-1.01%`〜`+0.46%`）であるにもかかわらず、交差型マップのプロパティ探索に伴う型チェッカの定数係数増により `checkTime` 中央値は `+16.95%`（`eval-default`）/`+25.91%`（`standard-eval-tsume`）増加した。

---

## 9. 客観的評価と今後の課題

### 確認された強み
1. **IDDFS の 1〜3 手詰安定性を 100% 維持しつつ 7 手詰を解決**: Bounded DFS が 1〜3 手詰で大きく求解率を落とした（`eval-default` `79 → 63`）のに対し、Memoized IDDFS は 1 手詰 28/28・3 手詰 34/37 を完全維持し、さらに 7 手詰 `eval-m7-025`（`8.27M` inst、`expandedNodes: 454`）と 3 方式中単独解決となる 5 手詰 `eval-m5-029` を突破した。
2. **`node-limit` の大幅削減と高い厳密正確性**: `eval-default`・`standard-eval-tsume` の両方で `node-limit` を約半減させ、全 587 問・外部検証 32 件で誤答 0・内部エラー 0 を達成。
3. **ポートフォリオ補完性**: 3 アルゴリズムの和集合では `eval-default` **88/182**（IDDFS 単独比 +9 問）を達成。

### 型レベル TypeScript における限界・課題
1. **置換表の型構造コストによる `TS2589` 増加と `checkTime` 増**: TypeScript の型システムにはハッシュテーブルが存在せず、`Cache & { [K]: Entry }` の交差型が成長するほどプロパティ検索コストと再帰深度負担が増大する。結果として、`node-limit` 削減の恩恵の大半が `TS2589` 増加に相殺され、全体求解率は IDDFS と同点（`79/182`, `25/93`）に留まった。
2. **確定結果のみ保存（Strategy C）での低ヒット率**: 詰将棋探索木では反復深化の浅い段で `depth-limit` に終わる局面が大半であり、`mate` / `no-mate` 確定局面のみを保存する戦略ではヒット率が 0〜10% 程度に留まる一方、全非葉 `AttackNode` でキー生成コストを支払っている。

### 今後の改善候補（Phase 6-B-4 以降への知見）
- **Phase 6-B-4 / 6-B-5（PN-search / df-pn）**: 型レベルでの巨大な置換表維持に依存すると `TS2589` と交差型検索コストが支配的になることが実証された。PN-search / df-pn の設計では、「探索木・置換表の型サイズ上限」と「1 ノードあたりの型操作コスト最小化（ハッシュバケット分割や軽量表現、証明数計算の末尾再帰化）」を最初から最優先課題として設計する必要がある。
- **Phase 6-B-6（最適化フェーズ）**:
  - `TS2589` 発生箇所の特定（共通ルール `GenerateCheckMoves` / `EffectiveDefenseMoves` やキー生成の段数削減）。
  - キャッシュキーの軽量化（例：玉周辺や変化駒差分ベースの短縮キー、あるいは `RemainingPly >= 3` の上位ノードのみキャッシュ対象に限定する選択的メモ化）。
  - 2 階層バケット型マップ（先頭 2 文字で分割）による交差型プロパティ検索の定数係数削減。
