# type-level-tsume-shogi

**TypeScript の型システムのみ** で動作する詰将棋ソルバー＆エディタ対話型詰将棋検証ライブラリです。
ランタイムの JavaScript コードを一切実行せず、TypeScript コンパイラの型評価だけで将棋のルール判定・詰み探索・盤面編集の検証を行います。

---

## 主な機能

1. **自動詰将棋ソルバー（`src`）**
   - SFEN 文字列または `Position` 型から、AND/OR 探索＋反復深化探索で最短詰み手順を型レベルで自動探索します（`Solve`）。
   - 詰将棋ルール（無駄合い判定・打ち歩詰め・二歩・行き所のない駒・玉方の残り駒補完）に対応しています。
   - 盤面レンダリング（`Render` / `RenderAfterMoves`）や USI 手順適用をサポートします。

2. **日本語テキスト盤面による対話型詰将棋（`src/puzzle`）**
   - ソースコード上に日本語のテキスト盤面を直接書いて編集し、VSCode などのエディタ上でリアルタイムに詰将棋を解けます。
   - 前後の盤面差分から指し手（移動・成り・駒打ち・駒取り）を自動推定し、合法性・連続王手・詰みを検証します（`ValidateLine` / `CheckPuzzle`）。
   - 不正な手や未詰みに対して日本語の型エラーを表示します（`AssertPuzzle<AssertionOf<Result>>`）。
   - オプションで `Solve` と連携した強制詰み・最短手数・最短初手・途中最適性の検証にも対応しています。

---

## 動作環境・セットアップ

- **Node.js**: `>= 22.18.0`
- **TypeScript**: `7.0.2`（`devDependencies` に含まれます）

```bash
npm install
npm test
```

---

## クイックスタート

### 1. エディタ上で日本語テキスト盤面を編集して詰将棋を解く

詳しくは [examples/interactive/README.md](examples/interactive/README.md) を参照してください。

```ts
import type {
  AssertionOf,
  AssertPuzzle,
  CheckPuzzle,
} from "./src/puzzle";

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
  // 5二の「・」を「金」に書き換えて1手目を入力（途中局面の持駒行は省略可能）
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
type Check = AssertPuzzle<AssertionOf<Result>>; // 誤答なら日本語の型エラーを表示
```

すぐ試せるファイル：

- 解答済みサンプル：`examples/interactive/mate-in-1.ts` / `mate-in-3.ts` / `mate-in-5.ts`
- サンドボックス：`examples/interactive/sandbox.ts`
- 練習問題（解答なし）：`examples/interactive/practice/mate-in-1.ts` / `mate-in-3.ts` / `mate-in-5.ts`

### 2. 自動ソルバーで詰将棋を解く

```ts
import type { RenderAfterMoves, Solve } from "./src";

// 3手詰（SFEN形式）
type Problem = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";
type Result = Solve<
  Problem,
  {
    algorithm: "iddfs"; // "iddfs"（デフォルト）, "bounded-dfs", "memoized-iddfs", "pn", "df-pn" を指定可能
    maxDepth: 7;
    maxNodes: 500;
    rules: "tsume";
  }
>;
// => { status: "solved"; mateIn: 3; solution: ["S*2d", "1c1d", "2f1e"]; ... }

// Bounded DFS / Memoized IDDFS / PN-search / df-pn を指定する例
type BoundedResult = Solve<
  Problem,
  {
    algorithm: "bounded-dfs";
    maxDepth: 7;
    maxNodes: 500;
    rules: "tsume";
  }
>;
type MemoizedResult = Solve<
  Problem,
  {
    algorithm: "memoized-iddfs";
    maxDepth: 7;
    maxNodes: 500;
    rules: "tsume";
  }
>;
type PNResult = Solve<
  Problem,
  {
    algorithm: "pn";
    maxDepth: 7;
    maxNodes: 500;
    rules: "tsume";
  }
>;
type DfPnResult = Solve<
  Problem,
  {
    algorithm: "df-pn";
    maxDepth: 7;
    maxNodes: 500;
    rules: "tsume";
  }
>;

type FinalBoard = RenderAfterMoves<Problem, Result["solution"]>;
```

自動ソルバーのサンプルは `examples/mate-in-1.ts`、`examples/mate-in-3.ts`、`examples/mate-in-5.ts`、`examples/playground.ts` を、Phase 6-B の複数探索アルゴリズム計画および評価レポートは [docs/phase6-b-plan.md](docs/phase6-b-plan.md)・[docs/algorithms/bounded-dfs.md](docs/algorithms/bounded-dfs.md)・[docs/algorithms/memoized-iddfs.md](docs/algorithms/memoized-iddfs.md)・[docs/algorithms/pn.md](docs/algorithms/pn.md)・[docs/algorithms/df-pn.md](docs/algorithms/df-pn.md) を参照してください。

---

## ディレクトリ構成

```text
src/
  core/        数値・真偽値・座標などの基礎型
  position/    盤面・駒・持ち駒・局面妥当性検証
  rules/       利き・王手判定・合法手生成・指し手適用
  tsume/       詰み判定・無駄合い判定
  search/      探索アルゴリズム切替基盤（dispatcher.ts / algorithms/{iddfs,bounded-dfs,memoized-iddfs,pn,df-pn} / Solve API）
  notation/    SFEN・USI・盤面レンダリング・日本語テキスト盤面（diagram.ts）
  puzzle/      対話型詰将棋 API（src/puzzle/index.ts）
  index.ts     自動ソルバー公開 API
examples/
  mate-in-*.ts              自動ソルバーのサンプル
  interactive/              対話型詰将棋のサンプル・練習問題・ガイド
tests/                      型レベルテスト群
benchmarks/                 外部エンジン検証・データセット・ベンチマーク基盤
docs/                       実装計画・詰将棋ルール仕様・Phase 6-B 計画・ベンチマークガイド
```

---

## 主なコマンド

```bash
npm test                                                      # 型チェック＆全型レベルテストを実行
npm run test:diag                                             # 型チェックの統計（Instantiations / 時間）付きで実行
npm run test:bench                                            # ベンチマーク基盤・ハッシュ整合性のテスト
npm run bench:validate                                        # データセットの整合性検証
npm run bench:smoke                                           # スモークベンチマーク実行
npm run bench -- --algorithm iddfs --dataset smoke            # IDDFS ベンチマーク実行
npm run bench -- --algorithm bounded-dfs --dataset smoke      # Bounded DFS ベンチマーク実行
npm run bench -- --algorithm memoized-iddfs --dataset smoke   # Memoized IDDFS ベンチマーク実行
npm run bench -- --algorithm pn --dataset smoke               # PN-search ベンチマーク実行
npm run bench:compare -- <before> <after> --allow-algorithm-difference  # アルゴリズム間の厳密比較
```
