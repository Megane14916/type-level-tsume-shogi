# 日本語テキスト盤面による対話型詰将棋

TypeScript の型システムのみで動作する、エディタ完結型の詰将棋検証ツールです。
ソースコード上に書いた日本語のテキスト盤面を直接編集するだけで、以下の検証をコンパイル時（VSCode 上のリアルタイム型チェック）に行います。

- 盤面テキストの構文解析と局面妥当性検証
- 直前局面と次局面の差分から指し手（移動・成り・駒打ち・駒取り）を自動推定
- 将棋の合法性検証（駒の動き・二歩・行き所のない駒・打ち歩詰め・王手放置・成り条件）
- 詰将棋ルールの検証（攻め方の連続王手、玉方の合法応手、無駄合いの扱い、最終局面の詰み判定）
- オプションによる強制詰み・最短手数・最短初手・途中局面の最適性検証

> ランタイムの将棋エンジンや VSCode 拡張機能は使用していません。すべて TypeScript の型レベル計算で実行されます。

---

## 1. VSCode での遊び方

### 解答済みサンプルで体験する

まずは以下のいずれかのファイルを VSCode で開いてください。

- `examples/interactive/mate-in-1.ts`（1手詰）
- `examples/interactive/mate-in-3.ts`（3手詰）
- `examples/interactive/mate-in-5.ts`（5手詰）
- `examples/interactive/sandbox.ts`（途中手順から自由に編集できるサンドボックス）

`Answer` タプル内の盤面を少し書き換えてみてください（例：`mate-in-1.ts` の `金` を `5二` ではなく `4二` にずらす）。
数秒以内に `export type Check = AssertPuzzle<AssertionOf<Result>>;` に赤い波線が付き、ホバーすると日本語のエラー理由が表示されます。

### 練習問題（解答なし）を自分で解く

解答を見ずに解きたい場合は、`examples/interactive/practice/` 以下のファイルを開いてください。

- `examples/interactive/practice/mate-in-1.ts`
- `examples/interactive/practice/mate-in-3.ts`
- `examples/interactive/practice/mate-in-5.ts`

練習用ファイルは `ValidateLine` を使用しているため、初期状態（`Answer = []`）では型エラーになりません。
`Problem` の盤面をコピーして `Answer` タプルに1手ずつ追記・編集していき、ホバーで `Status` が `"checkmate"` になれば詰み到達です（さらに厳密に検証したい場合は `ValidateLine` を `CheckPuzzle` に書き換えてください）。

### 型の中身をホバーで確認する

VSCode で以下の型名にマウスカーソルを合わせると、型チェッカが計算した結果をそのまま確認できます。

- `Result["moves"]`：盤面差分から推定された USI 指し手列（例：`["G*5b"]`）
- `Result["status"]`：`"in-progress"` / `"checkmate"` / `"invalid"` / `"unverified"`
- `Result["remainingAttackerHand"]`：最終局面の攻め方の残持ち駒
- `AttackMovesUSI<Problem>` / `DefenseMovesUSI<Position>`：現在局面での合法な王手／応手の USI 一覧
- `RenderDiagram<Position>`：局面を標準の日本語テキスト盤面へ整形した文字列型

---

## 2. 盤面の書き方と駒表記

### 駒表記一覧（全28種＋空きマス）

先手の駒は漢字1文字、後手の駒は先頭に半角小文字 `v` を付けます。空きマスは全角中黒 `・` です。

| 駒種 | 先手（攻め方・デフォルト） | 後手（玉方・デフォルト） |
| --- | --- | --- |
| 玉 | `玉` | `v玉` |
| 飛 | `飛` | `v飛` |
| 角 | `角` | `v角` |
| 金 | `金` | `v金` |
| 銀 | `銀` | `v銀` |
| 桂 | `桂` | `v桂` |
| 香 | `香` | `v香` |
| 歩 | `歩` | `v歩` |
| と金 | `と` | `vと` |
| 成香 | `杏` | `v杏` |
| 成桂 | `圭` | `v圭` |
| 成銀 | `全` | `v全` |
| 馬 | `馬` | `v馬` |
| 龍 | `龍` | `v龍` |
| 空きマス | `・` | `・` |

### 列揃えのルールと空白の許容範囲

標準フォーマットでは半角スペースで列を揃えます。

```text
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
```

エディタ上での手編集をしやすくするため、以下を柔軟に許容します。

- 先頭・末尾の空行やインデント
- マス間の半角スペース数・全角スペース・タブの揺れ
- 改行コード（LF / CRLF 双方）
- 筋ヘッダ行（`９ ８ ... １` または `9 8 ... 1`）および段ラベル（`一`〜`九`）の省略

> **注意**：後手駒の `v` と駒文字は連続して書く必要があります。`v 金` のように間に空白を入れるとトークン分割され、不正な盤面／座標／駒としてエラーになります。

---

## 3. 持ち駒と手番の書き方

### 基本形式（先手攻め・標準）

```text
持駒：なし
持駒：金
持駒：金2 銀 歩3
```

- 枚数が 1 枚のときは通常数字を省略します（`金`。`金1` も許容されますが省略を推奨します）。
- 複数枚は駒文字の直後に半角数字を付けます（`歩3`、`銀2` など）。
- 順不同・空白区切りで記述できます。全角コロン `：` と半角コロン `:` の両方に対応しています。

### 先手・後手の持ち駒と手番を明示する形式

後手番の攻めや、双方の持ち駒を固定したい場合は以下のように明示できます。

```text
先手持駒：なし
後手持駒：銀
手番：後手
```

### 途中局面での持ち駒・手番の扱い

`ValidateLine` / `CheckPuzzle` に渡す 1 手目以降の盤面では、**`持駒：` や `手番：` を省略できます**。

- **省略した場合**：直前局面の持ち駒と手番を自動で引き継ぎ、推定された指し手（駒打ち・駒取り）に応じて持ち駒を自動更新します。
- **明示した場合（`持駒：なし` を含む）**：推定された指し手を適用した後の正しい持ち駒と一致しているかを検証し、不一致なら `hand-mismatch` エラーにします。
- **残り駒補完（`fillDefenderHand`）**：初期局面のみに適用され、途中局面では一切再補完しません。
  - `ValidateLine` / `CheckPuzzle` / `ValidateTransition` では、初期盤面が `持駒：` または持ち駒省略のときデフォルト **`true`**（玉方持ち駒が明示されている場合および `Position` 入力時はデフォルト **`false`**）です。
  - 単体の `ParseDiagram` / `RenderDiagram` ではデフォルト **`false`**（明示的に `{ fillDefenderHand: true }` を渡したときのみ補完）です。

---

## 4. 盤面編集のみで手を進める方法

手順は「初期局面から1手ごとの盤面を並べたタプル」として書きます。

```ts
import type {
  AssertionOf,
  AssertPuzzle,
  CheckPuzzle,
} from "../../src/puzzle";

type Problem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`;

type Answer = [
  // 1手目：5二の「・」を「金」に書き換えるだけ（持駒行は省略可能）
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];

type Result = CheckPuzzle<Problem, Answer>;
type Check = AssertPuzzle<AssertionOf<Result>>;
```

操作ごとの盤面編集ルール：

- **駒を打つ**：空きマス `・` を持ち駒の文字（例：`金`）に書き換えます。
- **駒を動かす**：移動元を `・` にし、移動先をその駒（成る場合は `と` / `全` / `馬` / `龍` など）に書き換えます。
- **相手の駒を取る**：移動元を `・` にし、相手の駒があったマスを自分の駒に書き換えます（取った駒は自動で持ち駒へ加算されます）。

---

## 5. 型エラーの確認方法

`AssertionOf<Result>` を `AssertPuzzle<...>`（または `Expect<...>`）に渡すと、結果が成功（`valid: true`）のときは `true` となり、失敗や未検証のときは日本語のエラーメッセージ文字列リテラル型になるため、TypeScript の型エラーとしてエディタ上に表示されます。

```ts
type Check = AssertPuzzle<AssertionOf<Result>>;
```

主なエラーメッセージの例：

- 非王手：
  `Type '"1手目：攻め方の指し手が王手になっていません"' does not satisfy the constraint 'true'.`
- 詰んでいない：
  `Type '"最終局面が詰んでいません"' does not satisfy the constraint 'true'.`
- 持ち駒の不一致：
  `Type '"1手目：記述された持ち駒が実際の持ち駒と一致しません"' does not satisfy the constraint 'true'.`
- 二歩・打ち歩詰め：
  `Type '"1手目：二歩の反則です"' does not satisfy the constraint 'true'.`
  `Type '"1手目：打ち歩詰めの反則です"' does not satisfy the constraint 'true'.`
- 盤面差分の不整合：
  `Type '"1手目：一度に複数の駒が変化しています"' does not satisfy the constraint 'true'.`

> `AssertionOf` は `never`・広い `boolean`・Union 型が空虚に通過しないよう厳密にガードされています。

---

## 6. `ValidateLine` と `CheckPuzzle` の使い分け

| API | 用途 | 未完手順（詰み前） | 空配列 `[]` | 既存 `Solve` の呼び出し |
| --- | --- | --- | --- | --- |
| `ValidateLine<Problem, Steps, Options?>` | 途中手順を1手ずつ検証しながら解く | `valid: true, status: "in-progress"`（詰みなら `"checkmate"`） | `valid: true, status: "in-progress"` | **一切呼ばない** |
| `CheckPuzzle<Problem, Answer, Options?>` | 詰みに到達した完成解答を検証する | `valid: false, reason: "not-checkmate"` | `valid: false, reason: "empty-answer"` | デフォルトでは **一切呼ばない**（下記オプション指定時のみ） |

### 詰将棋ルールモード（`rules` オプション）

- `rules: "tsume"`（デフォルト）：玉方の無駄合い（非限定合いで即座に同駒と取られても詰みが変わらない合駒）を除外した詰将棋ルールで判定します。
- `rules: "all-defenses"`：無駄合いを含むすべての合法応手を考慮して詰みを判定します。

---

## 7. 強制詰み・最短性検証オプション

デフォルトの `CheckPuzzle` は、入力された手順が **「合法な連続王手＋玉方の合法応手であり、最終局面が詰みであること」** を軽量に検証します（代表手順の正当性検証）。

玉方が協力して詰んだ手順（本来の不詰局面）や、遠回りな手順を弾きたい場合は以下のオプションを指定できます。

### `verifyOptimality: true`（ルート検証：`scope: "root-only"`）

初期局面に対して `Solve` を呼び出し、以下を検証します。

1. 初期局面が強制詰みであること（不詰なら `reason: "not-forced-mate"`）
2. 入力手順の手数が最短詰み手数と一致すること（不一致なら `reason: "not-shortest-mate"`）
3. 1手目が最短詰みを保証する初手集合（`firstMoves`）に含まれること（含まれないなら `reason: "not-optimal-first-move"`）

> 複数通りの最短初手がある場合、`solution[0]` に限らずすべての最短初手が合格します。なお、`verifyOptimality: true` のみでは2手目以降の途中局面は検証しません（結果の `optimality.scope` が `"root-only"` と明示されます）。

### `verifyIntermediateOptimality: true`（途中局面検証：`scope: "intermediate"`）

ルート検証に加え、2手目以降の途中局面についても `Solve` を呼び出して「攻め方の最短」と「玉方の最長」を検証します（`optimality.scope: "intermediate"`）。

### 探索上限に達した場合（`status: "unverified"`）

`maxDepth` または `maxNodes`（デフォルト：`maxDepth: max(手数, 7)`、`maxNodes: 500`）の上限に達して `Solve` が `depth-limit` / `node-limit` を返した場合、誤答（`"invalid"`）ではなく検証不能（`status: "unverified", reason: "optimality-unverified"`）として区別して返します。`AssertPuzzle<AssertionOf<Result>>` では未検証のまま合格扱いにならないようエラーになります。

---

## 8. 既存の自動ソルバー（`Solve`）との違い

| 観点 | 自動ソルバー（`src/index.ts`） | 対話型詰将棋（`src/puzzle`） |
| --- | --- | --- |
| 役割 | 初期局面から詰み手順を自動で探索する | 人間が書いた盤面列の合法性・詰みを検証する |
| 入力 | SFEN 文字列または `Position` 型 | 日本語の複数行テキスト盤面 |
| 計算コスト | 探索木を展開するため深い手数ほど重い | デフォルトでは `Solve` を呼ばず 1 手ごとの差分検証のみで高速 |
| エントリポイント | `import type { Solve } from "./src"` | `import type { CheckPuzzle, ValidateLine } from "./src/puzzle"` |

既存の自動ソルバーとエントリポイントを分離しているため、既存の `src/index.ts` の型インスタンス化コストには影響を与えません。

---

## 9. 型チェッカの制限と注意点

- 本リポジトリは **TypeScript 7（`tsgo`）** を前提としています。VSCode で快適な応答速度を得るため、ワークスペースの TypeScript バージョンを使用してください。
- デフォルトの `ValidateLine` / `CheckPuzzle`（`verifyOptimality` なし）は探索を行わないため、5手詰・7手詰・9手詰でも高速に検証できます。
- `verifyOptimality: true` / `verifyIntermediateOptimality: true` は内部で `Solve` を実行するため、手数が長い問題や候補手が多い局面では `maxDepth`・`maxNodes` を適切に指定してください。

---

## 10. 現時点で未対応の仕様

- 日本語棋譜文字列（例：`▲５二金打`、`△同玉`、`▲同銀右成`）の直接パース
- `verifyOptimality` なしでの玉方の全分岐（変化手順）の網羅検証
- ブラウザ UI や VSCode 専用拡張機能によるグラフィカル盤面表示
- 連続王手の千日手（既存ソルバー `docs/tsume-rules.md` と同じスコープ）
