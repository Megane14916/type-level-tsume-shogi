# ベンチマーク比較レポート

- **比較モード**: アルゴリズム間の厳密比較（`--allow-algorithm-difference`、アルゴリズム以外の全条件を一致検証）
- **アルゴリズム**: Before `bounded-dfs` → After `memoized-iddfs`
- **比較可能判定**: OK

> [!WARNING]
> - [algo-diff] algorithm differs: before=bounded-dfs, after=memoized-iddfs
> - [algo-diff] eval-m1-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m1-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-029: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-030: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-031: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-032: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-033: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-034: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-035: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-036: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m3-037: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-029: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-030: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-031: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-032: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-033: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-034: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-035: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m5-036: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-017: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-018: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-019: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-020: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-021: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-022: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-023: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-024: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-025: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-026: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-027: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m7-028: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m9-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m11-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m13-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m15-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m19-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m19-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-m19-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-001: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-002: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-003: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-004: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-005: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-006: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-007: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-008: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-009: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-010: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-011: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-012: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-013: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-014: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-015: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)
> - [algo-diff] eval-nomate-016: per-problem algorithm differs (bounded-dfs vs memoized-iddfs)

- **比較対象問題数**: Before `182` / After `182` → 共通比較可能 `182` 問（除外 `0` 問）
- **正解数**: Before `63` → After `79` (差分: `+16`)
- **新規解決**: 23 問 / **退行**: 7 問 / **After 不正解**: 0 問

## 共通正解問題（56 問）のペアワイズ中央値比較

| 指標 | 有効ペア数 | 欠損除外 | Before 中央値 | After 中央値 | 変化率 |
|---|---:|---:|---:|---:|---:|
| processTime (ms) | 56 | 0 | 1500 | 2267.5 | +51.17% |
| checkTime (s) | 56 | 0 | 1.3035 | 2.023 | +55.2% |
| totalTime (s) | 56 | 0 | 1.354 | 2.096 | +54.8% |
| Instantiations | 56 | 0 | 1164783 | 1369967.5 | +17.62% |
| Types | 56 | 0 | 123425.5 | 141769 | +14.86% |
| TS Memory used (KB) | 56 | 0 | 209978 | 219260 | +4.42% |

### 新規解決 (23 問)
- `eval-m1-020`
- `eval-m1-022`
- `eval-m3-001`
- `eval-m3-002`
- `eval-m3-008`
- `eval-m3-010`
- `eval-m3-012`
- `eval-m3-016`
- `eval-m3-025`
- `eval-m3-026`
- `eval-m3-027`
- `eval-m3-028`
- `eval-m3-029`
- `eval-m3-031`
- `eval-m3-032`
- `eval-m5-013`
- `eval-m5-016`
- `eval-m5-018`
- `eval-m5-019`
- `eval-m5-028`
- `eval-m5-029`
- `eval-m5-034`
- `eval-m5-035`

### 退行 (7 問)
- `eval-m3-005`: `correct` → `compiler-limit`
- `eval-m5-007`: `correct` → `compiler-limit`
- `eval-m5-021`: `correct` → `compiler-limit`
- `eval-m5-024`: `correct` → `compiler-limit`
- `eval-m5-030`: `correct` → `node-limit`
- `eval-m5-031`: `correct` → `compiler-limit`
- `eval-m5-033`: `correct` → `compiler-limit`
