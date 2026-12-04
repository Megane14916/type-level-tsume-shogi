# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `memoized-iddfs` → After `df-pn`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=memoized-iddfs, after=df-pn
> - [algo-diff] std-dev-m1-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m1-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-016: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-017: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-018: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-019: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-020: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-021: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-022: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-023: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-024: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m3-025: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-016: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-017: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-018: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-019: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-020: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-021: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-022: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-023: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-024: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m5-025: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m7-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m9-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m13-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m13-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m15-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m13-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-dev-m11-010: per-problem algorithm differs (memoized-iddfs vs df-pn)

- **比較対象問題数**: Before `100` / After `100` → 共通比較可能 `100` 問（除外 `0` 問）
- **正解数**: Before `29` → After `35` (差分: `+6`)
- **新規解決**: 6 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（29 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 29 | 0 | 1666 | 1742 | +4.56% |
| checkTime (s) | 29 | 0 | 1.463 | 1.521 | +3.96% |
| totalTime (s) | 29 | 0 | 1.526 | 1.582 | +3.67% |
| Instantiations | 29 | 0 | 789342 | 851206 | +7.84% |
| Types | 29 | 0 | 136339 | 164088 | +20.35% |
| TS Memory used (KB) | 29 | 0 | 211394 | 234536 | +10.95% |

### 新規解決 (6 問)
- `std-dev-m3-001`
- `std-dev-m3-005`
- `std-dev-m3-010`
- `std-dev-m3-012`
- `std-dev-m3-021`
- `std-dev-m5-019`
