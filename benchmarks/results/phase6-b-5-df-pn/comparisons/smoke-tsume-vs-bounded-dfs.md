# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `df-pn`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=df-pn
> - [algo-diff] smoke-m1-head-gold: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-double-check: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-drop-pawn-avoid: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-white-attacker: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-multi-first: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-dual-king: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m1-corner-rook: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m3-example: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m3-white-attacker: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m5-example: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-m7-corridor-gold: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-interpose-useless: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-interpose-distant: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-nomate-uchifuzume: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-nomate-escape: per-problem algorithm differs (bounded-dfs vs df-pn)
> - [algo-diff] smoke-nomate-no-check: per-problem algorithm differs (bounded-dfs vs df-pn)

- **比較対象問題数**: Before `16` / After `16` → 共通比較可能 `16` 問（除外 `0` 問）
- **正解数**: Before `14` → After `15` (差分: `+1`)
- **新規解決**: 1 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（14 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 14 | 0 | 1521 | 1461 | -3.94% |
| checkTime (s) | 14 | 0 | 1.332 | 1.246 | -6.46% |
| totalTime (s) | 14 | 0 | 1.3815 | 1.2985 | -6.01% |
| Instantiations | 14 | 0 | 837989.5 | 742574.5 | -11.39% |
| Types | 14 | 0 | 121221 | 159809.5 | +31.83% |
| TS Memory used (KB) | 14 | 0 | 207903 | 228094.5 | +9.71% |

### 新規解決 (1 問)
- `smoke-m1-corner-rook`
