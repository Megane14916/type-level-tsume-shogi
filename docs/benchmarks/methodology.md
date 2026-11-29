# ベンチマーク評価方法論（Phase 6-A 改訂版）

本ドキュメントは、型レベル詰将棋ソルバー（`src/`）の正確性およびコンパイル時性能を再現可能・厳密に測定・比較するための評価規約を定義します。

## 1. 性能測定と解答抽出の分離

1. **1 問題 = 1 独立 `tsc` プロセス**: 各問題ごとに独立した一時 `.ts` ファイルを生成し、独立 `tsc` プロセスで実行します。生成ファイルには SFEN と探索設定のみを渡し、期待手数・期待手順は一切含めません。
2. **2 段階実行と段階別エラー記録**:
   - **性能測定段階（`performance`）**: `export type Answer = Solve<SFEN, Config>;` と最小限の評価強制型のみを含むソースに対し、`tsc --noEmit --extendedDiagnostics` を実行（タイムアウト: `--timeout`）。
   - **解答抽出段階（`extraction`）**: 性能測定成功後に別プロセスで `tsc --declaration --emitDeclarationOnly --noErrorTruncation` を実行（タイムアウト: `--extract-timeout`、未指定時は `--timeout` と同値）。出力 `.d.ts` から評価結果リテラル型をパースし、`validateSolveAnswerSchema` で厳密検証します。
   - 双方の段階について終了コード・エラーコード・タイムアウト・OOM・処理時間・診断値・パースエラー・スキーマ違反を個別に記録し、`failureStage: "performance" | "extraction" | null` で失敗段階を明示します。
3. **繰り返し計測の失敗非隠蔽**: `--repeats > 1` で途中回が失敗（タイムアウト・OOM・コンパイル失敗）した場合、成功回のみの中央値で失敗を隠蔽せず、失敗ステータスをそのまま記録します。

## 2. 正誤判定基準と共通化（`benchmarks/scripts/evaluator.ts`）

`run.ts` と `verify-solver.ts` は同一の `evaluateBenchmarkResult` を使用します。初期状態は常に `unverified` / `limit-or-unverified` であり、以下のすべてを満たした場合のみ `correct` / `match` と判定します。

### 2.1 局面解釈の一致（`rules` × `fillDefenderHand`）
- `resolveExpectedOutcome` により、**ルールモード（`tsume` / `all-defenses`）と実効 `fillDefenderHand`（`true` / `false`）の双方に一致する正解データのみ**を使用します。
- CLI で `--fill-defender-hand` を変更して一致する正解データがない場合は、外部エンジンで再検証するか `unverified` とし、**異なる補完設定の正解データへフォールバックしません**。

### 2.2 `Solve` 出力の構造スキーマ検証
- `solved`: 正の奇数 `mateIn`、全要素が有効 USI 形式かつ `solution.length === mateIn` の `solution`、重複なし非空かつ `solution[0]` を含む `firstMoves`、7 駒種すべて揃った `remainingAttackerHand`、整合する `hasExtraPieces` / `hasMultipleShortestFirstMoves` / `hasMultipleSolutions` を必須検証（不正要素の黙殺禁止）。`variations: true` 時は `solutions` / `variations` の構造も検証。
- 未知ステータス・`never`・Union・欠落フィールドは即座に `schema-error`（`incorrect` / `mismatch`）。

### 2.3 外部検証の 7 状態管理
外部検証の結果を `externalVerification.status` として以下の 7 状態で区別し、エンジン失敗を `null` へ握りつぶしません:

| 状態 | 意味 | `correct` 可否 |
|---|---|---|
| `verified` | 外部エンジンで合法性・連続王手・最終詰み・残持ち駒・途中局面最適性（および `variations`）を確認済み | 可（`optimalityStatus === "verified"` かつ期待値一致時） |
| `mismatch` | 外部エンジンが手順不正または最適性矛盾を検出 | 不可（`incorrect`） |
| `engine-error` | 外部エンジンが異常終了 | 不可（`unverified`、厳格 CI 失敗） |
| `engine-timeout` | 外部エンジンがタイムアウト | 不可（`unverified`、厳格 CI 失敗） |
| `engine-unavailable` | 外部エンジン未導入環境 | 保存済み検証済み期待値との照合のみ（独立手順検証と区別） |
| `skipped-by-user` | `--no-engine-validate` による意図的スキップ | 保存済み検証済み期待値との照合のみ（独立手順検証と区別） |
| `not-applicable` | `solved` 以外のステータス | ステータス別規約に従う |

### 2.4 確定・未検証・矛盾の扱い
- `solved`: `shortestVerified: true`・`mateIn` 一致・`firstMovesVerified: true` 時の集合完全一致・`solution[0] in firstMoves`・外部手順検証合格（または明示スキップ）のすべてで `correct`。`shortestVerified: false` や `optimalityStatus: "unverified"` は `unverified`。
- `no-mate`: `noMateProven: true` の期待値と一致した場合のみ `correct`。証明フラグがない場合は `unverified`。
- `depth-limit`: 期待値で `mateIn <= config.maxDepth` の詰みが証明済みなのに `depth-limit` を返した場合は矛盾として `incorrect`。
- `invalid-position`: 正常な問題（期待値が `solved` / `no-mate`）に対して返却された場合、`verify-solver` では `mismatch`、`run.ts --strict` では即失敗。

## 3. メモリ指標と OOM 分類の定義

- **`memoryUsedKB`**: TypeScript コンパイラ `--extendedDiagnostics` が出力する `Memory used`（KB）。
- **`peakRssKB`**: OS が測定するプロセスのピーク RSS（KB）。現在のハーネスは OS ピーク RSS を測定していないため常に `null` を記録し、`memoryUsedKB` を混同・コピーしません。
- **OOM 分類（`detectOutOfMemory`）**: コンパイラ出力に明確なメモリ不足メッセージ（`heap out of memory` / `runtime: out of memory` / `cannot allocate memory` 等）がある場合のみ `outOfMemory: true` とし、`SIGKILL` や終了コード `137` を根拠なく OOM 扱いしません。

## 4. 通常ベンチマークと厳格 CI モード（`--strict`）の違い

- **通常ベンチマーク**: 個別問題が `node-limit`・`compiler-limit`・`timeout` になっても全問題の計測を完走し、`incorrect > 0` のみ非ゼロ終了します。
- **厳格 CI モード（`--strict`）**: 退行検出専用。評価対象 0 問、`--skip-extract`、`incorrect`、`internal-error`、`compiler-error`、`invalid-position`、抽出失敗、外部エンジンエラー、および各問題 `ciExpectation[rules].allowedCategories` からの逸脱（既知正常系が解けなくなった場合）を非ゼロ終了で確実に検出します。一方、以前 `node-limit` だった問題が `correct` に改善した場合は許容・報告します。

## 5. 再現可能な測定条件と比較モード（`benchmarks/scripts/compare.ts`）

`meta.json` には `gitCommit`・`gitSrcDirty`・`gitResultsOnlyDirty`・`srcHash`・`harnessHash`・`verifierHash`・`tsVersion`・`nodeVersion`・`compilerFlags`・`engineInfo`・`datasetSha256`・`fillDefenderHandMode`（`auto`/`true`/`false`）・`timeoutMs`・`extractTimeoutMs`・`jobs`・`repeats`・`skipExtract`・`validateWithEngine`・`selection`・OS/CPU/RAM・オーバーヘッド基準値を保存します。

比較 CLI は以下の 3 モードを厳格に区別し、性能指標はすべて **Before/After 双方で非 `null` の共通問題ペア（ペアワイズ）のみ**で中央値を比較します:

1. **厳密な最適化比較（`--strict`、デフォルト）**: ソルバーの `gitCommit` / `srcHash` の差のみ許容。データセット・SFEN・局面解釈・正解データ・探索設定・TS 版・コンパイラフラグ・タイムアウト・並列数・繰り返し・ハーネス/検証器・OS/CPU が一致しない場合は比較拒否（非ゼロ終了）。
2. **探索設定の比較（`--allow-config-difference`）**: `maxDepth`/`maxNodes`/`rules`/`fillDefenderHand`/`variations`/`timeoutMs` を意図的に変更した比較。最適化効果とは区別して報告。
3. **異なる環境での参考比較（`--allow-env-difference`）**: TS 版・OS・CPU・並列数が異なる参考比較。厳密な速度改善率としては扱わない。
