# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `memoized-iddfs` → After `df-pn`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=memoized-iddfs, after=df-pn
> - [algo-diff] std-eval-m1-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m1-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-016: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-017: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-018: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-019: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-020: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-021: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-022: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-023: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-024: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m3-025: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-016: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-017: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-018: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-019: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-020: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-021: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-022: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-023: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-024: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m5-025: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-011: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-012: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-013: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-014: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m7-015: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-003: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-004: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-005: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-006: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-007: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-008: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-009: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m9-010: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m13-001: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m11-002: per-problem algorithm differs (memoized-iddfs vs df-pn)
> - [algo-diff] std-eval-m11-003: per-problem algorithm differs (memoized-iddfs vs df-pn)

- **比較対象問題数**: Before `93` / After `93` → 共通比較可能 `93` 問（除外 `0` 問）
- **正解数**: Before `25` → After `32` (差分: `+7`)
- **新規解決**: 7 問 / **退行**: 0 問 / **After 不正解**: 0 問

## 共通正解問題（25 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 25 | 0 | 2345 | 1497 | -36.16% |
| checkTime (s) | 25 | 0 | 2.148 | 1.255 | -41.57% |
| totalTime (s) | 25 | 0 | 2.201 | 1.315 | -40.25% |
| Instantiations | 25 | 0 | 804170 | 841348 | +4.62% |
| Types | 25 | 0 | 137866 | 164415 | +19.26% |
| TS Memory used (KB) | 25 | 0 | 213255 | 234297 | +9.87% |

### 新規解決 (7 問)
- `std-eval-m3-006`
- `std-eval-m3-013`
- `std-eval-m3-017`
- `std-eval-m3-023`
- `std-eval-m5-005`
- `std-eval-m5-011`
- `std-eval-m5-019`
