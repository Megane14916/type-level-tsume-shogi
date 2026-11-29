# 正確性検証レポート（Phase 6-A）

本ドキュメントは、Phase 6-A で実施した「残存正確性問題の修正」および「外部将棋エンジン（`cshogi 1.3.3` / `python-shogi 1.1.1`）によるルール・ソルバー検証」の結果を記録します。

## 1. Phase 6-A 冒頭で修正した残存正確性問題（`never` と空タプルの区別）

PR #10 の最終レビューで指摘されていた「合法手生成やフィルタリングが内部的に失敗して `never` を返した場合に、空タプル `[]` と誤認して誤って詰み／不詰と判定する危険性」について、以下を修正し型レベル回帰テスト（`tests/search/internal-error.test.ts`）を追加しました。

- `src/search/types.ts`: `InternalErrorReason` に `"move-generation-failed"` を追加。
- `src/tsume/mate.ts`: `IsCheckmateUnchecked` で `[Moves] extends [never]` を明示的に `false` とし、生成失敗を詰みと誤認しないよう修正。
- `src/tsume/useless-interposition.ts`: `HasNoNonDropDefenses`・`FilterUselessInterpositionsUnchecked`・`FilterUselessInterpositionsSafe` で `never` と `readonly []` を厳密分離し、生成失敗時に誤って全合駒を除外しないよう修正。
- `src/search/and-or.ts`:
  - `GenerateDefenseMovesForRules` が失敗時に `[]` ではなく `never` を返すよう修正。
  - 葉ノードの詰み判定（`ClassifyLeafDefenseMoves` / `HasNoEffectiveDefenseAtLeaf`）を `"mate" | "has-defense" | "error"` の 3 値へ拡張。
  - `DispatchAttackMoves` / `DispatchDefenseMoves` を導入し、`AttackNode`・`DefendNode`・`RootDefendNode`・`SearchAtDepth` のすべてで `never`（`internal-error` / `move-generation-failed`）と `readonly []`（攻め手なし=`no-mate`、応手なし=`mate`）を厳密分離。

## 2. 外部将棋エンジンの選定と比較

| 候補 | 片玉対応 | 双玉・後手攻め | 詰み探索 API | 採用可否・理由 |
|---|---|---|---|---|
| **cshogi 1.3.3**（C++ Python バインディング） | 対応（`Board.is_ok()` 可） | 対応 | `mate_move_in_1ply`, `mate_move`, `cshogi.DfPn`（深さ・ノード上限指定、`search_andnode`、`get_pv`） | **採用（主検証エンジン）**。片玉・双玉・先後・打ち歩詰め・高速反復深化 `DfPn` に対応 |
| **python-shogi 1.1.1**（Pure Python） | 対応 | 対応 | なし（ルールのみ） | **採用（副検証エンジン）**。合法手集合の独立クロスチェックに利用 |
| やねうら王 / 外部 USI バイナリ単体 | 別途バイナリ配布要 | 対応 | USI `go mate` | 環境依存と再配布管理が重いため今回は見送り（将来の追加クロスチェック候補） |

> [!NOTE]
> `cshogi` / `python-shogi`（GPL-3.0）は `benchmarks/reference/engine_adapter.py` からサブプロセスとして開発・検証用途のみに呼び出しており、`src/` には一切組み込んでいません。

## 3. ルール実装の外部検証結果（`npm run verify:rules`）

- **検証日時**: `2026-11-29T06:32:36Z`
- **検証ツール**: `benchmarks/reference/verify-rules.ts`（結果ファイル: `benchmarks/results/verify-rules.json`）
- **対象局面数**: **67 局面**（`benchmarks/datasets/rules.json`, `seed=42`）
  - 手作成エッジケース 20 局面: 平手初期局面、飛び駒と遮断駒、成り・強制成り（先手・後手）、二歩・行き所のない駒（先手・後手）、打ち歩詰め（双玉・片玉・ピン付き非打ち歩詰め）、自玉ピン、開き王手・両王手、両王手への玉逃げ、合駒（打ち合・移動合・王手駒取り）、逆王手、片玉詰み、後手攻め、全成り駒の移動
  - 固定シードランダム対局抽出 47 局面: 序盤・中盤・終盤・王手局面

### ルール検証サマリー

| 検証項目 | 比較件数 | 不一致件数 | 一致率 |
|---|---:|---:|---:|
| 対象局面（全項目完全一致） | 67 局面 | **0** | **100.0%** |
| 全合法手集合（`GenerateLegalMoves` vs `cshogi`） | 2,722 手 | **0** | **100.0%** |
| 副エンジン独立照合（`cshogi` vs `python-shogi`） | 67 局面 | **0** | **100.0%** |
| 王手生成（`GenerateAttackMovesTuple`） | 122 手 | **0** | **100.0%** |
| 王手回避手生成（`GenerateDefenseMovesTuple`） | 91 手 | **0** | **100.0%** |
| 王手判定（`IsInCheck`）・詰み判定（`IsCheckmate`） | 67 局面 | **0** | **100.0%** |
| 指し手適用後の盤面・両持ち駒・手番（`ApplyMoves`） | 116 手 | **0** | **100.0%** |

**発見されたルールエンジン側の不具合**: **0 件**（全 67 局面で `cshogi 1.3.3` および `python-shogi 1.1.1` と 100% 一致）。

## 4. ソルバー出力の外部検証結果（`npm run verify:solver`）

TypeScript ソルバー（`Solve`）の評価結果型を `--declaration --emitDeclarationOnly` で抽出し、`cshogi`（`all-defenses` は反復深化 `DfPn`、`tsume` は `docs/tsume-rules.md` 4.2 節に準拠した独立 `ExactAndOrVerifier`）と照合しました。

| 検証セット | ルールモード | 設定（`maxDepth` / `maxNodes`） | 対象件数 | 完全一致 | 不一致 | 予算・コンパイラ制限 | 結果ファイル |
|---|---|---|---:|---:|---:|---:|---|
| `smoke.json` | `all-defenses` + `tsume`（両方） | `7 / 500` | 32 | **30** | **0** | 2 | `benchmarks/results/verify-solver.json` |
| `development.json`（先頭 25 問） | `all-defenses` | `7 / 500` | 25 | **25** | **0** | 0 | `benchmarks/results/verify-solver-dev.json` |
| **合計** | - | - | **57** | **55** | **0** | **2** | - |

### 制限到達（2 件）および無駄合い差分検証の内訳

不一致（`mismatched`）は **0 件**であり、制限到達した 2 件はすべて探索予算上限による正当な打ち切りです。

1. `smoke-m7-corridor-gold`（`all-defenses` / `tsume`、7 手詰の広分岐局面）: 両モードとも `maxNodes: 500` で `node-limit` に到達。

また、無駄合い差分の代表 2 問について、TypeScript ソルバーと外部検証器が両モードで完全一致することを確認しました。

- `smoke-interpose-useless`（`3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1`）: `all-defenses` で **3 手詰**、`tsume` で **1 手詰（無駄合い除外）**。
- `smoke-interpose-distant`（`3lkl3/3p1p3/9/6B2/9/5R3/9/9/9 b 2p 1`）: `all-defenses` で **5 手詰**、`tsume` で **1 手詰（遠距離連続無駄合い除外）**。
