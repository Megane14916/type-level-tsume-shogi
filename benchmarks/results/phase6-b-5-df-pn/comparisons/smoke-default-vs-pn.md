# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `pn` → After `df-pn`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=pn, after=df-pn
> - [algo-diff] smoke-m1-head-gold: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-double-check: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-drop-pawn-avoid: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-white-attacker: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-multi-first: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-dual-king: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m1-corner-rook: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m3-example: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m3-white-attacker: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m5-example: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-m7-corridor-gold: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-interpose-useless: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-interpose-distant: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-nomate-uchifuzume: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-nomate-escape: per-problem algorithm differs (pn vs df-pn)
> - [algo-diff] smoke-nomate-no-check: per-problem algorithm differs (pn vs df-pn)

- **比較対象問題数**: Before `16` / After `16` → 共通比較可能 `16` 問（除外 `0` 問）
- **正解数**: Before `15` → After `15` (差分: `+0`)
- **新規解決**: 0 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（15 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 15 | 0 | 1439 | 1439 | 0% |
| checkTime (s) | 15 | 0 | 1.203 | 1.201 | -0.17% |
| totalTime (s) | 15 | 0 | 1.266 | 1.254 | -0.95% |
| Instantiations | 15 | 0 | 759242 | 745397 | -1.82% |
| Types | 15 | 0 | 126464 | 159626 | +26.22% |
| TS Memory used (KB) | 15 | 0 | 215623 | 227667 | +5.59% |
