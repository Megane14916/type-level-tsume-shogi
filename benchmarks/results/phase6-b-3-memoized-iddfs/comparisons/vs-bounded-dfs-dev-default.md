# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `memoized-iddfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=memoized-iddfs
> - [algo-diff] dev-m1-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m1-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-029: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-030: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-031: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-032: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-033: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-034: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-035: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m3-036: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-029: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-030: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-031: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-032: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-033: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-034: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-035: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m5-036: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m7-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m9-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m11-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m13-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m15-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m19-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m19-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-m19-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] dev-nomate-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)

- **比較対象問題数**: Before `180` / After `180` → 共通比較可能 `180` 問（除外 `0` 問）
- **正解数**: Before `61` → After `75` (差分: `+14`)
- **新規解決**: 23 問 / **退行**: 9 問 / **After 不正解**: 0 問

## 共通正解問題（52 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 52 | 0 | 1980 | 2156 | +8.89% |
| checkTime (s) | 52 | 0 | 1.729 | 1.9295 | +11.6% |
| totalTime (s) | 52 | 0 | 1.827 | 1.9865 | +8.73% |
| Instantiations | 52 | 0 | 882568.5 | 763009.5 | -13.55% |
| Types | 52 | 0 | 119014 | 133573 | +12.23% |
| TS Memory used (KB) | 52 | 0 | 204530 | 208492.5 | +1.94% |

### 新規解決 (23 問)
- `dev-m1-020`
- `dev-m3-001`
- `dev-m3-002`
- `dev-m3-003`
- `dev-m3-007`
- `dev-m3-008`
- `dev-m3-009`
- `dev-m3-010`
- `dev-m3-015`
- `dev-m3-016`
- `dev-m3-018`
- `dev-m3-025`
- `dev-m3-026`
- `dev-m3-027`
- `dev-m3-031`
- `dev-m3-032`
- `dev-m5-012`
- `dev-m5-013`
- `dev-m5-015`
- `dev-m5-016`
- `dev-m5-017`
- `dev-m5-018`
- `dev-m5-035`

### 退行 (9 問)
- `dev-m5-020`: `correct` → `node-limit`
- `dev-m5-023`: `correct` → `compiler-limit`
- `dev-m5-026`: `correct` → `compiler-limit`
- `dev-m5-029`: `correct` → `compiler-limit`
- `dev-m5-030`: `correct` → `compiler-limit`
- `dev-m5-031`: `correct` → `node-limit`
- `dev-m5-032`: `correct` → `compiler-limit`
- `dev-m5-033`: `correct` → `compiler-limit`
- `dev-nomate-012`: `correct` → `node-limit`
