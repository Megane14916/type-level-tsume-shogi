# Phase 6-B 計画書：複数探索アルゴリズムの実装・比較・性能最適化

本ドキュメントは、Phase 6-A で構築したベンチマーク・外部エンジン検証基盤を前提として、TypeScript の型システム上で動作する詰将棋ソルバーの探索アルゴリズムを比較・改善するための **Phase 6-B 全体計画** を定義します。

---

## 1. Phase 6-B の目的

Phase 6-A の正式ベースライン（`baseline-v2`）により、現在の反復深化 AND/OR 探索（`iddfs`）の定量的課題が明らかになりました。

- 持ち駒明示中心の `evaluation.json`（`all-defenses`, `maxDepth: 7, maxNodes: 500`）では 1 手詰 100%・3 手詰 94.6% である一方、5 手詰は 36.1%、7 手詰は 0%（主に `node-limit` および `TS2589` 型再帰深度上限）。
- 標準詰将棋 `standard-eval.json`（`tsume`, `fillDefenderHand: true`）では 3 手詰 36.0%・5 手詰 9.1% まで低下し、玉方残り駒による合駒分岐と無駄合判定の計算量がボトルネック。

Phase 6-B では、既存実装をいきなり破壊的に置き換えるのではなく、**複数の探索アルゴリズムを独立したモジュールとして実装し、同一条件のベンチマークで客観比較したうえで最適な方式・最適化手法を選定する** ことを目的とします。

---

## 2. 候補アルゴリズムの概要

| アルゴリズム | 識別子（予定） | 概要 | 型レベル TS での着目点 |
| --- | --- | --- | --- |
| **IDDFS**（実装済み） | `"iddfs"` | 現在の反復深化 AND/OR 探索（1, 3, 5, ... と奇数深さを段階的に探索） | 浅い詰み発見は速いが、深い手数では前段の探索結果を再計算する |
| **Bounded DFS**（実装済み） | `"bounded-dfs"` | 反復深化を行わず指定 `maxDepth` まで一括探索し、最短詰みを直接求める方式 | 再探索の重複を削減し不詰・深い一部問題で優位だが、誤分岐への潜り込みで 1〜3 手詰の求解率低下と `TS2589` 増（詳細：[docs/algorithms/bounded-dfs.md](algorithms/bounded-dfs.md)） |
| **Memoized IDDFS**（実装済み） | `"memoized-iddfs"` | 探索済み局面の確定評価結果（置換表・キャッシュ）を型マップで再利用する反復深化 AND/OR 探索 | `node-limit` を半減させ 7 手詰解決や IDDFS/Bounded DFS 単独未解決の 5 手詰突破を実現する一方、型レベル置換表の交差型・キー計算コストにより `TS2589` と `checkTime` が増加（詳細：[docs/algorithms/memoized-iddfs.md](algorithms/memoized-iddfs.md)） |
| **PN-search**（実装済み） | `"pn"` | 証明数（Proof Number）・反証数（Disproof Number）に基づく最良優先探索（深さ制限付き反復深化＋Zipper 探索木管理） | `standard-eval-tsume` で **28/93**（標準 5 手詰 1/11 → 4/11、既存 3 方式未解決 3 問突破）、`eval-default` 5 手詰 12/36・7 手詰 `eval-m7-025`（最小 Inst）・`TS2589` 大幅減を実現する一方、明示的探索木管理コストによりタイムアウト増・不詰証明はやや不利（詳細：[docs/algorithms/pn.md](algorithms/pn.md)） |
| **df-pn**（実装済み） | `"df-pn"` | 証明数・反証数の閾値（`thPN`, `thDN`）を用いる深さ優先証明数探索（深さ制限付き反復深化＋経路限定ローカル要約） | `eval-default` **88/182**（既存 4 方式すべてを +9 問上回り、`TS2589` 5 件・`timeout` 0 件）、`standard-eval-tsume` **32/93**（+7 対 IDDFS / +4 対 PN）、`dev-default` **91/180**、`standard-dev-tsume` **35/100** を誤答 0・IDDFS/Memoized/PN への退行 0 件で達成（詳細：[docs/algorithms/df-pn.md](algorithms/df-pn.md)） |

※ 上記の選定および実装順序は暫定であり、各フェーズの実測結果（求解率・`Instantiations`・`TS2589` 発生数・コンパイル時間）に応じて柔軟に見直します。

---

## 3. 実装フェーズ

| フェーズ | 内容 | 状態 |
| --- | --- | --- |
| **6-B-1** | 複数探索アルゴリズム対応基盤の整備（`SearchAlgorithm`・ディスパッチャ・既存 IDDFS 独立モジュール化・ベンチマーク基盤拡張・`baseline-v3-iddfs` 作成） | **完了** |
| **6-B-2** | Bounded DFS の実装・`baseline-v3-iddfs` との厳密比較評価（[docs/algorithms/bounded-dfs.md](algorithms/bounded-dfs.md)） | **完了** |
| **6-B-3** | Memoized IDDFS の実装・IDDFS および Bounded DFS との厳密比較評価（[docs/algorithms/memoized-iddfs.md](algorithms/memoized-iddfs.md)） | **完了** |
| **6-B-4** | PN-search の実装・既存 3 アルゴリズムとの厳密比較評価（[docs/algorithms/pn.md](algorithms/pn.md)） | **完了** |
| **6-B-5** | df-pn の実装・キャッシュ戦略比較・既存 4 アルゴリズムとの厳密比較評価（[docs/algorithms/df-pn.md](algorithms/df-pn.md)） | **完了（本フェーズ）** |
| **6-B-6** | 全アルゴリズム総合比較・ボトルネック分析・型レベル処理および探索最適化 | 未着手 |

---

## 4. 共通インターフェースと依存関係

### 4.1 ディレクトリ構成（Phase 6-B-5 時点）

```text
src/search/
├── types.ts                # SearchAlgorithm / DefaultSearchAlgorithm / SearchOptions / AlgorithmSearchInput / AlgorithmSearchResult / ForcedMateProofResult
├── dispatcher.ts           # DispatchSearchAlgorithmUnchecked / DispatchSearchAlgorithm（選択アルゴリズムのみを遅延評価・暗黙フォールバック禁止）
├── solve.ts                # IsValidSearchOptions / SolvePosition / Solve（局面解決・オプション検証・USI 変換）
├── budget.ts               # 共通ノード予算（CreateBudget / ConsumeNode / IsBudgetExhausted）
├── ordering.ts             # 共通の指し手順序付けヘルパー
├── and-or.ts               # 既存 IDDFS の AND/OR 探索本体
├── iterative-deepening.ts  # 既存 IDDFS の反復深化ループ
└── algorithms/
    ├── iddfs/
    │   └── index.ts        # RunIDDFS（独立アルゴリズムエントリポイント）
    ├── bounded-dfs/
    │   ├── and-or.ts       # Bounded DFS 専用 AND/OR 探索本体
    │   └── index.ts        # RunBoundedDFS（独立アルゴリズムエントリポイント）
    ├── memoized-iddfs/
    │   ├── types.ts                # キャッシュエントリ・置換表・統計型定義
    │   ├── position-key.ts         # 非分配・単射な局面キー（BoardKey / HandsKey / PositionKey / Global・Scoped キー）
    │   ├── cache.ts                # 置換表参照・追加専用更新（LookupCache / StoreCache）
    │   ├── and-or.ts               # キャッシュ連携 AND/OR 探索本体
    │   ├── iterative-deepening.ts  # 反復深化ループ（深さ横断キャッシュ引き継ぎ）
    │   ├── stats.ts                # 分離計測モード（RunMemoizedIDDFSWithStats）
    │   └── index.ts                # RunMemoizedIDDFS（独立アルゴリズムエントリポイント）
    ├── pn/
    │   ├── types.ts          # ProofNumber / PNNode / PNNodeHeader / PNZipperFrame / PNStats / 人工木仕様型
    │   ├── proof-number.ts   # 有限値・無限大対応の証明数演算（0〜20 O(1) テーブル＋10進桁演算フォールバック）
    │   ├── tree.ts           # 子ノード生成・OR/AND 集約・Zipper 祖先更新（AscendZipper）
    │   ├── selection.ts      # Most Proving Node の決定的選択（DescendToMPN / SplitBestORChildByPN / SplitBestChildByDN）
    │   ├── expansion.ts      # 遅延指し手適用による葉ノード展開（千日手・詰み・有効応手は共通ルールを利用）
    │   ├── search.ts         # 末尾再帰探索ループ・全最短初手検証・内側最短性検証・人工 AND/OR 木検証器
    │   ├── extract-result.ts # 証明木からの攻め方最短・玉方最長手順／変化手順復元・公開結果整形
    │   ├── stats.ts          # 分離計測モード（RunPNWithStats、PN 固有 9 指標）
    │   └── index.ts          # RunPN（深さ制限付き反復深化 PN-search エントリポイント）
    └── df-pn/
        ├── types.ts                # ProofNumber / DfPnStatus / 証明証 / 子要約 / 置換表 / DfPnStats / 人工木仕様型
        ├── proof-number.ts         # 証明数演算・厳格閾値減算（PNThresholdSub）
        ├── thresholds.ts           # 閾値超過判定（IsThresholdExceeded）・OR/AND 子ノード閾値計算
        ├── selection.ts            # 1 パス末尾再帰・正格評価による子一覧走査（InspectORChildren / InspectANDChildren）
        ├── cache.ts                # O(1) 単射経路キー（ExtendPathKey）・置換表参照／更新・戦略 A/B/C 制御
        ├── search.ts               # df-pn OR/AND 探索ループ・全最短初手検証・内側最短性検証・人工木検証器（RunArtificialDfPn）
        ├── extract-result.ts       # 証明証からの攻め方最短・玉方最長手順／変化手順復元・公開結果整形
        ├── iterative-deepening.ts  # 奇数深さ反復深化ループ（反復ごとのキャッシュ分離）
        ├── stats.ts                # 分離計測モード（RunDfPnWithStats、df-pn 固有 13 指標）
        └── index.ts                # RunDfPn / RunDfPnWithStrategy（DefaultDfPnCacheStrategy = "none"）
```

※ 未実装アルゴリズム用の空ディレクトリやダミー実装は作成していません。各アルゴリズムは担当フェーズで `src/search/algorithms/<name>/` 配下に独立して追加します。

### 4.2 責務の分離と一方向依存

```text
src/puzzle/ (対話型詰将棋・任意最適性検証時のみ)
     │
     ▼
src/search/solve.ts ──▶ src/search/dispatcher.ts ──▶ src/search/algorithms/<algo>/
     │                                                        │
     ▼                                                        ▼
src/notation/sfen.ts, usi.ts                     src/tsume/ (共通詰将棋ルール)
                                                              │
                                                              ▼
                                                 src/rules/ ─▶ src/position/ ─▶ src/core/
```

- **共通層（`solve.ts` / `types.ts` / `dispatcher.ts` / `budget.ts` / `tsume/`）**: 局面解析・妥当性検証・残り駒補完・オプション検証・アルゴリズム選択・共通探索予算・共通結果型・USI 変換・将棋／詰将棋ルール（有効応手生成・詰み判定・無駄合判定）。
- **各アルゴリズム層（`src/search/algorithms/<algo>/`）**: 探索木の展開方法、アルゴリズム固有の探索順序・再帰構造・枝刈り・キャッシュ／置換表・固有状態。
- **禁止依存**: 探索エンジンから `src/puzzle/` や `src/notation/diagram.ts` への依存を追加しません。また、あるアルゴリズム実装が他のアルゴリズム内部実装へ不必要に依存しない構成を維持します。

### 4.3 共通契約と「証明のみ」結果の分離

1. **公開 `Solve` / `SolvePosition` 接続契約（`AlgorithmSearchResult` = `SolvePositionResult`）**:
   - `status: "solved"` を返す場合は、攻め方最短・玉方最長・全最短初手（`firstMoves`）・代表手順（`solution`）・残持ち駒（`remainingAttackerHand`）・駒余り判定・要求時の変化手順（`solutions` / `variations`）をすべて確定していることを必須とします。
2. **強制詰み証明専用契約（`ForcedMateProofResult`）**:
   - PN-search や df-pn のように「強制詰みの存在証明」と「最短手数・全最短初手の確定」が別フェーズになる方式では、強制詰みを証明しただけの結果を `status: "solved"` として扱いません。
   - 証明のみの段階では `ForcedMateProofResult`（`status: "proved-mate"; shortestVerified: false; firstMovesVerified: false` 等）を用いる独立した実験用 API を分離し、最短性・全最短初手の確定処理が揃った段階で `SearchAlgorithm` へ正式統合します。

---

## 5. 新しいアルゴリズムの追加手順

1. **アルゴリズム実装の追加**: `src/search/algorithms/<name>/index.ts` に独立したエントリ型（例：`RunBoundedDFS<Pos, MaxDepth, Budget, Rules, IncludeVariations>`）を実装する（入力は `ValidPos`・`MaxDepth`・`Budget`・`Rules`・`IncludeVariations`、出力は `AlgorithmSearchResult`）。
2. **識別子とディスパッチの登録**:
   - `src/search/types.ts` の `SearchAlgorithm` Union に `"<name>"` を追加する。
   - `src/search/dispatcher.ts` の `DispatchSearchAlgorithmUnchecked`（`DispatchSearchAlgorithm` の内部ディスパッチ先）に `[Algorithm] extends ["<name>"]` 分岐を追加する（選択された分岐のみ評価される遅延評価を維持）。
3. **ベンチマーク基盤への登録**:
   - `benchmarks/scripts/types.ts` の `SUPPORTED_ALGORITHMS` に `"<name>"` を追加する。
4. **正確性・回帰テストの追加**:
   - `tests/search/` に新アルゴリズムの型レベルテスト（`iddfs` との結果一致・`tsume` / `all-defenses`・双玉・後手攻め・予算・内部エラー）を追加する。
   - `npm run verify:solver -- --algorithm <name>` および両ルールモードの `npm run bench:smoke -- --algorithm <name> --strict` で外部将棋エンジンとの一致を検証する。
5. **ベンチマーク比較**:
   - `baseline-v3-iddfs` と同一条件で計測し、`npm run bench:compare -- --allow-algorithm-difference` で定量比較する。

---

## 6. 正確性の要件

公開 `SearchAlgorithm` として登録されるすべてのアルゴリズムは、以下の仕様を厳密に満たす必要があります。

- **最短性・最長性**: 攻め方最短手数・玉方最長抵抗手数に基づく `mateIn` と `solution`。
- **全最短初手**: `firstMoves` に最短手数で詰む初手を漏れなく重複なく収録（`hasMultipleShortestFirstMoves` / `hasMultipleSolutions` の整合）。
- **変化手順**: `variations: true` 時に `solutions` と `variations` を正しく生成。
- **両ルールモード**: `rules: "tsume"`（無駄合除外）と `rules: "all-defenses"`（全合法応手）の両方に対応し、`src/tsume/mate.ts` の共通詰み判定を利用。
- **特殊局面**: 双玉詰将棋・後手攻め・玉方残り駒補完（`fillDefenderHand`）・打ち歩詰め回避・二歩・連続王手の千日手。
- **ステータス区別**: `solved` / `no-mate` / `depth-limit` / `node-limit` / `invalid-position` / `internal-error` を混同しない（予算枯渇を `no-mate` にしない、内部エラーを `no-mate` や `node-limit` にしない）。
- **誤答ゼロ**: 外部将棋エンジン（`cshogi` / `python-shogi`）検証において `incorrect: 0` を必須条件とする。

---

## 7. ベンチマークによる比較方法

Phase 6-B では、Phase 6-B-1 で構築した **`benchmarks/results/baseline-v3-iddfs/`** を正式基準として使用します（Phase 6-A の `baseline-v2` は改変せず保存します）。

### 7.1 計測コマンド

```bash
# アルゴリズムを指定して計測（省略時はデフォルト iddfs）
npm run bench -- --algorithm iddfs --dataset evaluation --preset default --rules all-defenses --timeout 20000 --extract-timeout 30000

# 標準詰将棋（rules=tsume, fillDefenderHand=true）
npm run bench -- --algorithm iddfs --dataset standard-eval --preset default --rules tsume --fill-defender-hand true --timeout 20000 --extract-timeout 30000

# 外部将棋エンジンとの一致検証
npm run verify:solver -- --algorithm iddfs --dataset benchmarks/datasets/smoke.json
```

### 7.2 アルゴリズム間の厳密比較（`--allow-algorithm-difference`）

通常の同一アルゴリズム最適化比較（`--strict`）と、アルゴリズム間比較（`--allow-algorithm-difference`）を明確に区別します。

```bash
# アルゴリズム間の厳密比較（アルゴリズム以外の全条件が完全一致していることを強制）
npm run bench:compare -- benchmarks/results/baseline-v3-iddfs/eval-default <candidate-dir> --allow-algorithm-difference
```

`--allow-algorithm-difference` では **アルゴリズム名の差分のみ** を許容し、以下の条件が 1 つでも異なる場合は比較を拒否します。

- データセット（`datasetSha256`）および問題ごとの SFEN・期待値検証状態
- ルールモード（`rules`）、`maxDepth`、`maxNodes`、`fillDefenderHand`、`variations`
- TypeScript / Node.js / Python バージョン、コンパイラフラグ、OS / CPU、並列数（`jobs`）
- タイムアウト（`timeoutMs`, `extractTimeoutMs`）、繰り返し回数（`repeats`）
- 計測・正誤判定・外部検証ハッシュ（`measurementHash`, `evaluatorHash`, `verifierHash`）

---

## 8. 型レベル TypeScript 特有の性能上の注意点

型レベル TypeScript（TypeScript 7 / `tsgo`）では、通常の命令型プログラムにおける探索理論がそのまま当てはまりません。各アルゴリズムの設計・評価では以下を重視します。

1. **型インスタンス化回数（`Instantiations`）と型生成数（`Types`）**: 探索ノード数が少なくても、1 ノードあたりに巨大な中間型や構造コピー（置換表マップの再構築など）を行うと `Instantiations` とメモリ消費が爆発する可能性があります。
2. **型再帰深度上限（`TS2589`）**: 末尾再帰最適化（tail-recursion elimination on conditional types）が効く形式を維持することが重要です。再帰呼び出しを別の型エイリアスやタプル・オブジェクト構築で包むと、わずか数十段の探索で `TS2589` に到達します。
3. **Union 型の意図しない分配展開**: 盤面や手順タプルが Union に広がると直積爆発（`TS2590` 等）を起こすため、タプルラップ（`[T] extends [...]`）や単一局面不変条件を徹底します。
4. **探索ノード数の意味の違い**: IDDFS のノード予算消費回数と、Bounded DFS・置換表付き探索・PN/df-pn の展開ノード数はアルゴリズムごとに意味が異なります。将来的にアルゴリズム固有指標（`algorithmMetrics`）を計測する場合も、単純な同一軸比較は避け、最終的な **求解成功率・`Instantiations`・`Types`・コンパイル時間・メモリ使用量・`TS2589` 件数** を主評価指標とします。
