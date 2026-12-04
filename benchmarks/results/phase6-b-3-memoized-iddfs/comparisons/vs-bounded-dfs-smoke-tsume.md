# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `memoized-iddfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=memoized-iddfs
> - [algo-diff] smoke-m1-head-gold: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-double-check: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-drop-pawn-avoid: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-white-attacker: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-multi-first: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-dual-king: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m1-corner-rook: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m3-example: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m3-white-attacker: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m5-example: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-m7-corridor-gold: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-interpose-useless: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-interpose-distant: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-nomate-uchifuzume: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-nomate-escape: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] smoke-nomate-no-check: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)

- **比較対象問題数**: Before `16` / After `16` → 共通比較可能 `16` 問（除外 `0` 問）
- **正解数**: Before `14` → After `15` (差分: `+1`)
- **新規解決**: 1 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（14 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 14 | 0 | 1521 | 1768 | +16.24% |
| checkTime (s) | 14 | 0 | 1.332 | 1.5485 | +16.25% |
| totalTime (s) | 14 | 0 | 1.3815 | 1.61 | +16.54% |
| Instantiations | 14 | 0 | 837989.5 | 693746 | -17.21% |
| Types | 14 | 0 | 121221 | 133195 | +9.88% |
| TS Memory used (KB) | 14 | 0 | 207903 | 207339 | -0.27% |

### 新規解決 (1 問)
- `smoke-m1-corner-rook`
