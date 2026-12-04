# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `pn`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=pn
> - [algo-diff] smoke-m1-head-gold: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-double-check: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-drop-pawn-avoid: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-white-attacker: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-multi-first: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-dual-king: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m1-corner-rook: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m3-example: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m3-white-attacker: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m5-example: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-m7-corridor-gold: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-interpose-useless: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-interpose-distant: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-nomate-uchifuzume: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-nomate-escape: per-problem algorithm differs (bounded-dfs vs pn)
> - [algo-diff] smoke-nomate-no-check: per-problem algorithm differs (bounded-dfs vs pn)

- **比較対象問題数**: Before `16` / After `16` → 共通比較可能 `16` 問（除外 `0` 問）
- **正解数**: Before `12` → After `15` (差分: `+3`)
- **新規解決**: 3 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（12 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 12 | 0 | 1381 | 1428 | +3.4% |
| checkTime (s) | 12 | 0 | 1.1895 | 1.1835 | -0.5% |
| totalTime (s) | 12 | 0 | 1.247 | 1.2605 | +1.08% |
| Instantiations | 12 | 0 | 707975 | 744557 | +5.17% |
| Types | 12 | 0 | 118220.5 | 126215.5 | +6.76% |
| TS Memory used (KB) | 12 | 0 | 203273 | 214991 | +5.76% |

### 新規解決 (3 問)
- `smoke-m1-corner-rook`
- `smoke-interpose-useless`
- `smoke-interpose-distant`
