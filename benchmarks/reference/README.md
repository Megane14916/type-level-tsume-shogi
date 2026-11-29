# 外部将棋エンジン連携（`benchmarks/reference/`）

TypeScript 型レベル詰将棋ソルバー（`src/`）とは独立した外部将棋エンジンを用いて、ルール実装および探索結果の正確性を機械検証するためのモジュール群です。

## 選定エンジンとバージョン

| エンジン | バージョン | ライセンス | 役割 |
|---|---|---|---|
| **cshogi**（`cshogi.Board`, `cshogi.DfPn`） | `1.3.3`（Python `3.13.1`） | GPL-3.0（検証ツールとして独立実行・ソルバー本体へ非組込） | 主検証エンジン。片玉・双玉・先後反転・打ち歩詰め禁則・高速 C++ `DfPn` 詰み探索による最短詰み手数および全最短初手の厳密検証 |
| **python-shogi**（`shogi.Board`） | `1.1.1` | GPL-3.0（同上） | 副検証エンジン。合法手集合の独立クロスチェック（`cshogi` と `python-shogi` の二重照合） |

### 選定理由

- **片玉詰将棋への完全対応**: 詰将棋特有の「玉方のみ玉あり（攻め方玉なし）」局面を標準の `cshogi.Board(sfen)` および `cshogi.DfPn` がそのまま合法局面として扱える。
- **双玉・後手攻め・打ち歩詰め禁則への対応**: 先手攻め・後手攻め・双玉局面における逆王手や打ち歩詰めを C++ 実装の高速なルールエンジンで厳密に処理できる。
- **高速かつ再現可能な `DfPn` 詰み探索**: `set_max_depth(d)` と `set_max_search_node(n)` による反復深化で、`1`〜`19` 手詰の厳密な最短手数証明（`shortestVerified`）と `search_andnode` による全最短初手列挙（`firstMovesVerified`）を数十〜数百ミリ秒で完了できる。
- **ライセンス分離**: GPL-3.0 ライブラリは `benchmarks/reference/engine_adapter.py` からサブプロセス経由で開発・検証用途のみに呼び出し、`src/` には一切リンク・配布しない。

## ファイル構成

- `engine_adapter.py`: `cshogi` / `python-shogi` をラップする Python CLI（`info`, `fill-hand`, `analyze`, `verify-tsume`, `validate-solution`, `generate-rule-positions`）。`tsume` モード用に `docs/tsume-rules.md` 4.2 節の無駄合い判定を独立実装した `ExactAndOrVerifier` も備える。
- `adapter.ts`: Node.js から `engine_adapter.py` を JSON-over-stdio で呼び出す TypeScript ラッパー。
- `verify-rules.ts`: `GenerateLegalMoves`・`GenerateAttackMovesTuple`・`GenerateDefenseMovesTuple`・`IsInCheck`・`IsCheckmate`・`ApplyMoves` を `cshogi` / `python-shogi` と突き合わせる CLI（`npm run verify:rules`）。
- `verify-solver.ts`: `Solve` の評価結果型を抽出し、`cshogi` の検証結果および解答手順妥当性検証と照合する CLI（`npm run verify:solver`）。

## セットアップ（ローカル検証用）

```bash
pip install cshogi python-shogi
npm run verify:rules
npm run verify:solver
```

外部エンジンが未導入の環境（CI 等）では、データセットに記録済みの検証メタデータ（`expected.*.verification`）を利用して `npm run bench:validate -- --skip-engine` や `npm run bench:smoke -- --no-engine-validate` を実行でき、ユニットテスト（`npm run test:bench`）では外部エンジン依存テストが明示的に `skipped` 扱いとなります。
