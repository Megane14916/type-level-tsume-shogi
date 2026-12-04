# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `iddfs` → After `bounded-dfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=iddfs, after=bounded-dfs
> - [algo-diff] smoke-m1-head-gold: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-double-check: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-drop-pawn-avoid: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-white-attacker: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-multi-first: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-dual-king: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m1-corner-rook: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m3-example: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m3-white-attacker: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m5-example: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-m7-corridor-gold: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-interpose-useless: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-interpose-distant: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-nomate-uchifuzume: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-nomate-escape: per-problem algorithm differs (iddfs vs bounded-dfs)
> - [algo-diff] smoke-nomate-no-check: per-problem algorithm differs (iddfs vs bounded-dfs)

- **比較対象問題数**: Before `16` / After `16` → 共通比較可能 `16` 問（除外 `0` 問）
- **正解数**: Before `15` → After `12` (差分: `-3`)
- **新規解決**: 0 問 / **退行**: 3 問 / **After 不正解**: 0 問

## 共通正解問題（12 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 12 | 0 | 1721.5 | 1381 | -19.78% |
| checkTime (s) | 12 | 0 | 1.509 | 1.1895 | -21.17% |
| totalTime (s) | 12 | 0 | 1.567 | 1.247 | -20.42% |
| Instantiations | 12 | 0 | 693580.5 | 707975 | +2.08% |
| Types | 12 | 0 | 143875.5 | 118220.5 | -17.83% |
| TS Memory used (KB) | 12 | 0 | 205688 | 203273 | -1.17% |

### 退行 (3 問)
- `smoke-m1-corner-rook`: `correct` → `node-limit`
- `smoke-interpose-useless`: `correct` → `node-limit`
- `smoke-interpose-distant`: `correct` → `node-limit`
