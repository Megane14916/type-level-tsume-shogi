# 単一テキスト盤面対話型詰将棋 (`src/puzzle-live`) 性能評価結果

- 計測日時: 2026-12-05T14:25:14.284Z
- TypeScript: 7.0.2 / Node.js: v26.13.1
- 計測方法: `tsc --noEmit --extendedDiagnostics` による純粋な型評価コスト計測と、別ステップの `--declaration --emitDeclarationOnly` による結果ステータス抽出

| ケース ID | 手数 | 盤面種別 | 期待 / 実結果 | Check時間 (s) | Instantiations | Types | メモリ (KB) | TS2589 | 探索上限 |
|---|---|---|---|---:|---:|---:|---:|---|---|
| `m1-initial` | mate-in-1 | initial | `valid` / `valid` | 1.04 | 630,961 | 143,899 | 200,350 | なし | なし |
| `m1-initial-skip` | mate-in-1 | initial-skip-solve | `valid` / `valid` | 1.094 | 520,429 | 125,279 | 191,759 | なし | なし |
| `m1-checkmate` | mate-in-1 | checkmate | `checkmate` / `checkmate` | 1.127 | 630,686 | 143,791 | 200,566 | なし | なし |
| `m1-invalid-intermediate` | mate-in-1 | invalid-intermediate | `invalid` / `invalid` | 1.184 | 627,485 | 129,652 | 197,429 | なし | なし |
| `m1-invalid-off-path` | mate-in-1 | invalid-off-path | `invalid` / `invalid` | 1.207 | 628,108 | 129,744 | 197,580 | なし | なし |
| `m3-initial` | mate-in-3 | initial | `valid` / `valid` | 1.092 | 827,801 | 147,558 | 204,861 | なし | なし |
| `m3-initial-skip` | mate-in-3 | initial-skip-solve | `valid` / `valid` | 1.255 | 543,451 | 126,315 | 192,857 | なし | なし |
| `m3-valid-intermediate` | mate-in-3 | valid-intermediate | `valid` / `valid` | 1.076 | 829,090 | 147,608 | 205,054 | なし | なし |
| `m3-checkmate` | mate-in-3 | checkmate | `checkmate` / `checkmate` | 1.208 | 827,103 | 147,582 | 205,074 | なし | なし |
| `m3-invalid-intermediate` | mate-in-3 | invalid-intermediate | `invalid` / `invalid` | 1.133 | 822,686 | 133,387 | 201,979 | なし | なし |
| `m3-invalid-off-path` | mate-in-3 | invalid-off-path | `invalid` / `invalid` | 1.189 | 821,501 | 133,342 | 202,038 | なし | なし |
| `m5-initial` | mate-in-5 | initial | `valid` / `valid` | 2.753 | 4,450,102 | 188,420 | 256,385 | なし | なし |
| `m5-initial-skip` | mate-in-5 | initial-skip-solve | `valid` / `valid` | 1.19 | 556,851 | 126,677 | 193,935 | なし | なし |
| `m5-valid-intermediate` | mate-in-5 | valid-intermediate | `valid` / `valid` | 1.865 | 4,449,282 | 188,628 | 256,559 | なし | なし |
| `m5-checkmate` | mate-in-5 | checkmate | `checkmate` / `checkmate` | 1.945 | 4,446,487 | 188,675 | 256,465 | なし | なし |
| `m5-invalid-intermediate` | mate-in-5 | invalid-intermediate | `invalid` / `invalid` | 2.238 | 4,437,080 | 174,344 | 253,317 | なし | なし |
| `m5-invalid-off-path` | mate-in-5 | invalid-off-path | `invalid` / `invalid` | 1.962 | 4,436,793 | 174,308 | 253,320 | なし | なし |
