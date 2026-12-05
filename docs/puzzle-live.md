# 単一テキスト盤面による対話型詰将棋（`src/puzzle-live`）

本ドキュメントは、1枚の日本語テキスト盤面を書き換えるだけで遊べる型レベル対話型詰将棋機能（`src/puzzle-live/`）の仕様・探索設計・公開 API・性能評価結果および制約事項をまとめたものです。

---

## 1. 新機能の目的

従来の対話型詰将棋（`src/puzzle/`）では、初期盤面と「1手目・2手目・3手目…」の盤面タプルを順番に記述して手順を検証していました。
これに対し `src/puzzle-live/` は、**現在編集中の盤面を表す 1 枚のテンプレートリテラル型 `Board` のみを書き換えるだけで、その盤面が初期局面から導かれる正しい詰み筋上に存在するかを TypeScript の型評価のみで判定**します。

以下の編集操作をすべて許容します（編集履歴や指し手の入力は不要です）。

- 初期盤面から 1 手進めた盤面に編集する
- 途中の盤面を飛ばして、いきなり最終的な詰み盤面に編集する
- 詰み盤面や途中盤面から初期盤面に戻す
- ある変化手順の途中局面から別の変化手順の途中局面へ直接編集する
- 駒を複数枚同時に書き換える

---

## 2. 既存の複数盤面方式（`src/puzzle`）との違い

| 観点 | 複数盤面方式（`src/puzzle`） | 単一盤面方式（`src/puzzle-live`） |
|---|---|---|
| 編集対象 | 盤面タプル `Answer = [盤面1, 盤面2, ...]` | 単一テキスト盤面 `Board = \`...\`` |
| 検証対象 | 直前盤面との 1 手差分の合法性・連続王手 | 初期局面から導かれる**最適解答木上**に存在するか |
| 途中の飛越し | 不可（1 手ずつ追記が必要） | **可能**（いきなり詰み盤面や別変化へ編集可） |
| 強制詰み・最短性 | オプション（`verifyOptimality`） | **標準で常に保証**（攻め方最短・玉方全有効応手） |
| エラー検証 | `AssertPuzzle<AssertionOf<Result>>` | `ExpectBoard<BoardAssertionOf<Result>>`（推奨・`AssertBoard<Result>` も互換維持） |
| 依存関係 | `src/puzzle/` 内で完結 | `src/puzzle-live/` 内で完結（既存機能へ逆依存なし） |

既存の `src/puzzle/` および自動ソルバー（`src/index.ts`・`src/search/` の 5 アルゴリズム）には一切変更を加えていません。

---

## 3. 正解局面の定義

単なる「初期局面から合法手で到達可能な盤面」や「詰み形の盤面」ではなく、**初期局面に対する正しい詰将棋の最適解答木に含まれる局面**のみを正解とします。

### 攻め方（OR ノード）

- 各攻め方局面（初期局面およびすべての途中局面）において、**最短手数で強制詰みを成立させられる王手**のみを許可します。
- 同じ最短手数で詰む候補手が複数存在する場合は、**そのすべて**を正解の枝として保持します。
- 非王手、玉方に逃れが存在する王手、連続王手の千日手になる手、強制詰みでも最短手数より長い手はすべて除外します。

### 玉方（AND ノード）

- 選択されたルールモードにおける**すべての有効応手**を考慮します。
  - `rules: "tsume"`（デフォルト）：共通無駄合判定（`EffectiveDefenseMovesForRulesUnchecked`）で無駄合を除外した全応手を考慮します。
  - `rules: "all-defenses"`：無駄合を含めた全合法応手を考慮します。
- 玉方が最長抵抗となる応手だけでなく、**より早く詰む応手（早詰み変化）を選択した場合も正解**として扱い、その後の攻め方についてもその局面からの最短詰みを要求します。

---

## 4. 利用方法

`Problem`（SFEN 文字列・日本語テキスト盤面・`Position` 型）を固定し、ユーザーは `Board` のみを編集します。

```ts
import type {
  BoardAssertionOf,
  CheckBoard,
  ExpectBoard,
} from "./src/puzzle-live";

type Problem = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";

type Board = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;

type Result = CheckBoard<
  Problem,
  Board,
  {
    maxDepth: 5;
    maxNodes: 500;
    rules: "tsume";
  }
>;

type Check = ExpectBoard<BoardAssertionOf<Result>>;

// 不正解時に余計な TS2339 エラーが出ない安全な補助情報参照例
type GetField<R, K extends PropertyKey> = [R] extends [never]
  ? "未確定"
  : K extends keyof R
    ? R[K]
    : "未確定";
type Status = GetField<Result, "status">;
type Ply = GetField<Result, "ply">;
type RemainingMateIn = GetField<Result, "remainingMateIn">;
```

- 正解の詰み筋上の盤面なら `Check` はエラーになりません。
- 不正解や探索上限・不正局面・`never`・`any` の場合は `Check` に `TS2344` の型エラーが表示され、エラーメッセージ文字列や `Result` へのホバーで詳細理由を確認できます。
- 補助情報（`ply`・`remainingMateIn`・`turn`・`line` 等）をファイル内で参照する場合は、上記のように `GetField` を用いることで、不正解時や探索上限時にも余計なプロパティ参照エラー（`TS2339`）を発生させずに `"未確定"` として扱えます。

すぐ試せるサンプル・練習用ファイル：

- 解答済みサンプル：`examples/live/mate-in-1.ts` / `mate-in-3.ts` / `mate-in-5.ts`
- 練習用ファイル：`examples/live/practice/mate-in-1.ts` / `mate-in-3.ts` / `mate-in-5.ts`

---

## 5. 公開 API

エントリーポイント：`src/puzzle-live/index.ts`

### `CheckBoard<Problem, Board, Options = {}>`

- **`Problem`**: SFEN 文字列、日本語テキスト盤面、または `Position` 型。
- **`Board`**: ユーザーが編集する日本語テキスト盤面文字列リテラル型。
- **`Options`**（省略可能）：
  - `maxDepth?: number`（デフォルト: `7`）
  - `maxNodes?: number`（デフォルト: `500`）
  - `rules?: "tsume" | "all-defenses"`（デフォルト: `"tsume"`）
  - `fillDefenderHand?: boolean`（省略時は SFEN・`持駒：`／持ち駒省略盤面で `true`、玉方持ち駒明示盤面・`Position` で `false`）
  - `skipInitialSolve?: boolean`（デフォルト: `false`。`true` の場合、入力盤面が初期局面と一致すると求解を省略して `valid: true, optimalityVerified: false, remainingMateIn: "unverified"` を返す）

### 返却される主なステータス（全 8 状態）

| `status` | `valid` | 意味 |
|---|---|---|
| `"valid"` | `true` | 正解の詰み筋上にある途中局面（または初期局面） |
| `"checkmate"` | `true` | 正解の詰み筋上にある詰み局面 |
| `"invalid"` | `false` | 正解局面ではないことが確定（`reason`: `"not-on-solution-path"` / `"hand-mismatch"` / `"turn-mismatch"`） |
| `"invalid-position"` | `false` | `Problem`・`Board`・`Options` の形式または局面内容が不正（`target`: `"problem" | "board" | "options"`） |
| `"no-mate"` | `false` | 初期局面の不詰が確定 |
| `"depth-limit"` | `false` | 深さ制限内で判定が完了しなかった |
| `"node-limit"` | `false` | ノード予算内で判定が完了しなかった |
| `"internal-error"` | `false` | 探索・照合の内部計算が失敗 |

### 補助情報フィールド（`valid: true` 時）

- `ply`: 初期局面からの手数（`0`, `1`, `2`, ...）
- `turn`: 現在の手番（`"b"` または `"w"`）
- `remainingMateIn`: 残りの最短詰み手数（詰み時は `0`、求解省略時は `"unverified"`）
- `estimatedHands`: 推定された先後双方の持ち駒（`Hands`）
- `line`: その局面に至る正しい USI 指し手列
- `nextMoves`: その局面から詰み筋を維持できる次の USI 指し手候補一覧
- `optimalityVerified`: 強制詰み・最短性を探索で検証済みか（`boolean`）
- `ambiguous` / `matchCount`: 複数の正解局面状態に一致したかの識別子

### 診断ヘルパー

- **`ExpectBoard<BoardAssertionOf<Result>>`（推奨）**: `BoardAssertionOf<Result>` は正常時（`valid` が厳密な `true`）のみ `true` を返し、不正解・探索上限・不正局面・内部エラーではエラーメッセージ文字列リテラル型を、`never`・`any`・曖昧なトップレベル Union では専用のエラー文字列型を返します。`ExpectBoard<T extends true>` と組み合わせることで、`never` や `any` のすり抜けを完全に防ぐ厳密な型検証が行えます。
- **`AssertBoard<Result>`（互換用）**: `Result` が `{ valid: true; status: "valid" | "checkmate" }` を満たさない場合に TypeScript の型エラーを発生させる簡易エイリアスです。ただし型制約単体では `never` や `any` が制約を通過するため、厳密な検証には `ExpectBoard<BoardAssertionOf<Result>>` の使用を推奨します。

---

## 6. テキスト盤面の仕様

既存の `ParseDiagramRaw`（`src/notation/diagram.ts`）をそのまま再利用しています。

- 駒表記：先手は漢字 1 文字（`玉`・`飛`・`角`・`金`・`銀`・`桂`・`香`・`歩`・`と`・`杏`・`圭`・`全`・`馬`・`龍`）、後手は先頭に `v`（例：`v玉`）、空きマスは `・`
- 座標表記：筋ヘッダ（`９`〜`１` / `9`〜`1`）および段ラベル（`一`〜`九`）は記述しても省略しても可
- 空白・インデント・空行・改行コード（LF / CRLF）の差異は無視し、盤面内容のみで比較します
- `Board` に対して二歩・行き所のない駒・玉の過不足・駒枚数上限超過がある場合は `status: "invalid-position"` として検出します

---

## 7. 持ち駒・手番の推定方法

ユーザーは盤上の駒だけを編集して、`持駒：` や `手番：` の行を省略できます。

- **手番の扱い**：
  - `手番：先手` / `手番：後手` が明記されている場合は、解答木上の局面の手番との一致を要求し、不一致なら `status: "invalid", reason: "turn-mismatch"` とします。
  - 省略時は解答木上の局面から手番を推定します。
- **持ち駒の扱い**：
  - `持駒：...`（攻め方持ち駒のみ明示）、`先手持駒：...`、`後手持駒：...` が明記されている場合は、明示された側の持ち駒と厳密一致を要求し、不一致なら `status: "invalid", reason: "hand-mismatch"` とします。
  - 省略時は解答木上の局面から双方の持ち駒を推定します（`Board` に対して `fillDefenderHand` を再補完することはありません）。
- **複数候補一致（曖昧性）への対応**：
  - 持ち駒・手番の省略や合流（同一盤面へ異なる持ち駒・手数で到達）により複数の正解局面に一致した場合でも、盤面自体は正解（`valid: true`）として扱います。
  - 一意に確定できない情報（`ply`、`turn`、`remainingMateIn`、`estimatedHands`）は、適当な 1 つに決め打ちせず **プロパティ内の Union 型** として保持し、`ambiguous: true` を設定します（外側の `Result` オブジェクト自体は Union にしないため、`ExpectBoard<BoardAssertionOf<Result>>` やプロパティアクセスは壊れません）。

---

## 8. 探索アルゴリズムの設計と採用理由

本機能では、**方式 A（反復深化 AND/OR 探索による最適解答木の構築＋盤面照合）** を採用しました。

### 方式 A を採用した理由

1. **不正盤面の高速・正確な拒否**：エディタ上での誤答入力（盤面が正解筋にないケース）では、方式 B（目的局面探索）でも結局最適解答木全体を展開して反証する必要があります。
2. **最短性・強制詰み・全変化の統一的保証**：既存の `Solve` が返す代表手順と初手集合だけでは「途中局面の複数最短手」や「早詰みを含む玉方全応手」を網羅できないため、専用の `BuildOptimalSolutionTree` を `src/puzzle-live/solution-tree.ts` に実装しました。
3. **TypeScript 7.0.2（`tsgo`）での型評価コスト**：既存アルゴリズムの評価実験（`docs/algorithms/df-pn.md`・`docs/algorithms/bounded-dfs.md`）で示された通り、重いマップ型置換表を持たない反復深化（IDDFS）は 1〜5 手詰で高速かつ `TS2589` 耐性が高い特性があります。

### 実装の工夫

- **非敗北枝のゼロアロケーション**：`no-mate` / `depth-limit` で失敗する探索枝では解答木ノードを一切構築せず、詰みが確定した枝でのみ `SolutionTreeNode` を返します。
- **ルート王手生成のループ外化**：初手王手生成を反復深化ループ外で 1 回のみ実行し、1〜3 手詰の固定コストを削減しています。
- **一致ノード限定の USI 変換**：`MovesToUSI` による文字列変換は、探索木走査でターゲット盤面と一致したノードに対してのみ実行します。

---

## 9. 最短性・強制詰みの保証方法

- **反復深化（`1 → 3 → 5 → ...`）**：浅い深さから順に探索するため、初期局面における最短詰み手数 $L^*$ で確実に停止します。
- **全最短枝の収集（`TreeAttackLoop`）**：ある攻め方ノードで最短詰み長 `BestLen` を発見した際、探索上限を `Sub<BestLen, 2>` ではなく **`BestLen`** に引き締めることで、より長い手数を枝刈りしつつ **同じ最短手数を達成するすべての別解** を収集します。さらに短い詰みを発見した場合は従来の候補を破棄して新最短手で置き換えます。
- **玉方の全有効応手と fail-low cutoff（`TreeDefendLoop`）**：`EffectiveDefenseMovesForRulesUnchecked` による全有効応手を評価し、1 つでも `no-mate` があれば即座に不詰とします。祖先ノードに既存の `BestLen` が存在する場合のみ `CutoffOnDepthLimit = true` を有効化し、同率にも届かない枝を早期終了します。
- **連続王手の千日手**：`AttackNode` 入口で `IsPerpetualCheckRepetitionUnchecked<Pos, History>` を確認し、同一経路上の再出現を `no-mate` として除外します。

---

## 10. 探索上限・内部エラーと不正盤面の区別

- **探索上限（`depth-limit` / `node-limit`）**：兄弟手のいずれかが `node-limit` を返した場合、見落としによる誤った「正解」「不正解」の断定を避けるため、即座に `status: "node-limit"` を返します。`maxDepth` 内で詰み木を構築できなければ `status: "depth-limit"` を返します。これらは `ExpectBoard<BoardAssertionOf<Result>>`（および `AssertBoard`）上でもエラーとなり、不正解（`status: "invalid"`）と明確に区別されます。
- **初期局面一致時の求解省略（`skipInitialSolve: true`）**：デフォルト（`false`）では初期盤面一致時でも求解を実行して不詰検出や残手数算出を行いますが、`skipInitialSolve: true` を指定した場合は求解を省略し、`optimalityVerified: false`・`remainingMateIn: "unverified"`・`note` を明示して正常扱いとします。
- **内部エラー（`internal-error`）**：指し手生成・適用・照合が `never` 等になった場合は、誤答や探索上限へ変換せず `status: "internal-error"` を伝播させます。

---

## 11. 性能評価結果

`benchmarks/scripts/bench-puzzle-live.ts` を用い、TypeScript `7.0.2`（`tsgo`）・Node.js `v26.13.1`・`{ maxDepth: 5; maxNodes: 500; rules: "tsume" }` 条件で代表的な 1手詰・3手詰・5手詰の各盤面種別を個別計測しました（保存先：`benchmarks/results/puzzle-live/eval-results.json` / `benchmarks/results/puzzle-live/report.md`）。

| ケース ID | 手数 | 盤面種別 | 結果 | Check時間 (s) | Instantiations | Types | メモリ (KB) | TS2589 | 探索上限 |
|---|---|---|---|---:|---:|---:|---:|---|---|
| `m1-initial` | 1手詰 | 初期盤面 | `valid` | 1.040 | 630,961 | 143,899 | 200,350 | なし | なし |
| `m1-initial-skip` | 1手詰 | 初期盤面 (`skipInitialSolve`) | `valid` | 1.094 | 520,429 | 125,279 | 191,759 | なし | なし |
| `m1-checkmate` | 1手詰 | 正解最終盤面 | `checkmate` | 1.127 | 630,686 | 143,791 | 200,566 | なし | なし |
| `m1-invalid-intermediate` | 1手詰 | 不正途中盤面 | `invalid` | 1.184 | 627,485 | 129,652 | 197,429 | なし | なし |
| `m1-invalid-off-path` | 1手詰 | 合法・詰み筋外れ | `invalid` | 1.207 | 628,108 | 129,744 | 197,580 | なし | なし |
| `m3-initial` | 3手詰 | 初期盤面 | `valid` | 1.092 | 827,801 | 147,558 | 204,861 | なし | なし |
| `m3-initial-skip` | 3手詰 | 初期盤面 (`skipInitialSolve`) | `valid` | 1.255 | 543,451 | 126,315 | 192,857 | なし | なし |
| `m3-valid-intermediate` | 3手詰 | 正解途中盤面 | `valid` | 1.076 | 829,090 | 147,608 | 205,054 | なし | なし |
| `m3-checkmate` | 3手詰 | 正解最終盤面 | `checkmate` | 1.208 | 827,103 | 147,582 | 205,074 | なし | なし |
| `m3-invalid-intermediate` | 3手詰 | 不正途中盤面 | `invalid` | 1.133 | 822,686 | 133,387 | 201,979 | なし | なし |
| `m3-invalid-off-path` | 3手詰 | 合法・詰み筋外れ | `invalid` | 1.189 | 821,501 | 133,342 | 202,038 | なし | なし |
| `m5-initial` | 5手詰 | 初期盤面 | `valid` | 2.753 | 4,450,102 | 188,420 | 256,385 | なし | なし |
| `m5-initial-skip` | 5手詰 | 初期盤面 (`skipInitialSolve`) | `valid` | 1.190 | 556,851 | 126,677 | 193,935 | なし | なし |
| `m5-valid-intermediate` | 5手詰 | 正解途中盤面 | `valid` | 1.865 | 4,449,282 | 188,628 | 256,559 | なし | なし |
| `m5-checkmate` | 5手詰 | 正解最終盤面 | `checkmate` | 1.945 | 4,446,487 | 188,675 | 256,465 | なし | なし |
| `m5-invalid-intermediate` | 5手詰 | 不正途中盤面 | `invalid` | 2.238 | 4,437,080 | 174,344 | 253,317 | なし | なし |
| `m5-invalid-off-path` | 5手詰 | 合法・詰み筋外れ | `invalid` | 1.962 | 4,436,793 | 174,308 | 253,320 | なし | なし |

- **1手詰・3手詰**：全ケースで Check 時間 **約 1.0〜1.2 秒**（63万〜83万 instantiations）、`TS2589` 0 件・探索上限到達 0 件で実用的な応答速度を確認しました。
- **5手詰**：代表 5手詰（`7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1`）では全 5 盤面種別で Check 時間 **約 1.8〜2.7 秒**（約 444万 instantiations）、`TS2589` 0 件で完了しました。

---

## 12. 現時点での制約

- **5手詰以上・分岐の多い局面における計算量**：本機能は全最短枝と玉方の全有効応手を網羅した解答木を構築するため、王手候補・応手候補が非常に多い 5手詰や 7手詰以上では `maxNodes: 500` 到達や TypeScript 再帰深度上限（`TS2589`）に達する可能性があります（その場合でも不正解と混同せず `node-limit` として返します）。
- **連続王手の千日手**：反復深化木上で経路履歴（`PositionHistory`）を保持しているため、深さ上限内で千日手を検出できます。ただし探索予算を超える深い千日手筋では `node-limit` となります。
- **日本語棋譜文字列の直接指定**：盤面編集専用 API のため、`▲５二金打` 等の棋譜文字列による入力には対応していません。
- **TypeScript バージョン**：本リポジトリの `typescript`（`7.0.2` / `tsgo`）での実行を前提としています。
