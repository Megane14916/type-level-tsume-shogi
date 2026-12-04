# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `memoized-iddfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=memoized-iddfs
> - [algo-diff] std-dev-m1-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m1-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m3-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m5-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m7-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m9-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m13-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m13-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m15-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m13-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] std-dev-m11-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)

- **比較対象問題数**: Before `100` / After `100` → 共通比較可能 `100` 問（除外 `0` 問）
- **正解数**: Before `26` → After `29` (差分: `+3`)
- **新規解決**: 7 問 / **退行**: 4 問 / **After 不正解**: 0 問

## 共通正解問題（22 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 22 | 0 | 2086 | 1605.5 | -23.03% |
| checkTime (s) | 22 | 0 | 1.8195 | 1.387 | -23.77% |
| totalTime (s) | 22 | 0 | 1.9105 | 1.443 | -24.47% |
| Instantiations | 22 | 0 | 1045233 | 716732 | -31.43% |
| Types | 22 | 0 | 124003 | 133744 | +7.86% |
| TS Memory used (KB) | 22 | 0 | 210095.5 | 208164 | -0.92% |

### 新規解決 (7 問)
- `std-dev-m1-012`
- `std-dev-m3-002`
- `std-dev-m3-009`
- `std-dev-m3-011`
- `std-dev-m3-022`
- `std-dev-m3-023`
- `std-dev-m5-017`

### 退行 (4 問)
- `std-dev-m3-001`: `correct` → `compiler-limit`
- `std-dev-m3-021`: `correct` → `compiler-limit`
- `std-dev-m5-010`: `correct` → `compiler-limit`
- `std-dev-m5-013`: `correct` → `node-limit`
