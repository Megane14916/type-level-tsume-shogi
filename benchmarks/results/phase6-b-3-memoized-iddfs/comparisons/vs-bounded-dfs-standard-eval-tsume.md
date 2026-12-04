# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `memoized-iddfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=memoized-iddfs
> - [algo-diff] std-eval-m1-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m1-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m3-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m5-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m7-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m9-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m13-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m11-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-eval-m11-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)

- **比較対象問題数**: Before `93` / After `93` → 共通比較可能 `93` 問（除外 `0` 問）
- **正解数**: Before `24` → After `25` (差分: `+1`)
- **新規解決**: 6 問 / **退行**: 5 問 / **After 不正解**: 0 問

## 共通正解問題（19 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 19 | 0 | 1445 | 2025 | +40.14% |
| checkTime (s) | 19 | 0 | 1.234 | 1.837 | +48.87% |
| totalTime (s) | 19 | 0 | 1.282 | 1.894 | +47.74% |
| Instantiations | 19 | 0 | 767047 | 770115 | +0.4% |
| Types | 19 | 0 | 120293 | 136892 | +13.8% |
| TS Memory used (KB) | 19 | 0 | 206991 | 212917 | +2.86% |

### 新規解決 (6 問)
- `std-eval-m1-014`
- `std-eval-m1-015`
- `std-eval-m3-004`
- `std-eval-m3-008`
- `std-eval-m3-015`
- `std-eval-m3-018`

### 退行 (5 問)
- `std-eval-m3-003`: `correct` → `compiler-limit`
- `std-eval-m3-013`: `correct` → `node-limit`
- `std-eval-m3-017`: `correct` → `node-limit`
- `std-eval-m3-021`: `correct` → `compiler-limit`
- `std-eval-m3-022`: `correct` → `compiler-limit`
