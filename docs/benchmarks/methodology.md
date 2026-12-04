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
| `verified` | 外部エンジンで合法性・連続王手・最終詰み・残持ち駒・代表手順の途中局面最適性（および `variations: true` 時の変化手順構造・合法性・終端詰み）を確認済み | 可（`optimalityStatus === "verified"` かつ期待値一致時） |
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

### 2.5 変化手順（`variations: true`）の検証範囲と未検証項目
`variations: true` 出力（`solutions` および `variations`）に対して外部検証器が保証する範囲と未検証項目を明確に区別し、`externalVerification.variationsValidation.unverifiedParts` およびレポートに記録します:
- **検証済み**: 各 `solutions[i].line`・`variations[i].line` の指し手合法性、連続王手、終端局面の詰み、`remainingAttackerHand` 一致、ルート全最短初手集合および初手直後の玉方合法応手集合の網羅性・重複なし。
- **未検証（保証対象外）**: 各 `solutions[i].line` / `variations[i].line` の途中局面におけるミニマックス最適性（強制詰み・攻め方最短・玉方最長）、および初手直後より深い 2 手目以降の下位変化手順。 Phase 6-B の主性能評価は `variations: false` で実施します。

## 3. メモリ指標と OOM 分類の定義

- **`memoryUsedKB`**: TypeScript コンパイラ `--extendedDiagnostics` が出力する `Memory used`（KB）。
- **`peakRssKB`**: OS が測定するプロセスのピーク RSS（KB）。現在のハーネスは OS ピーク RSS を測定していないため常に `null` を記録し、`memoryUsedKB` を混同・コピーしません。
- **OOM 分類（`detectOutOfMemory`）**: コンパイラ出力に明確なメモリ不足メッセージ（`heap out of memory` / `runtime: out of memory` / `cannot allocate memory` 等）がある場合のみ `outOfMemory: true` とし、`SIGKILL` や終了コード `137` を根拠なく OOM 扱いしません。

## 4. 通常ベンチマークと厳格 CI モード（`--strict`）の違い

- **通常ベンチマーク**: 個別問題が `node-limit`・`compiler-limit`・`timeout` になっても全問題の計測を完走し、`incorrect > 0` のみ非ゼロ終了します。
- **厳格 CI モード（`--strict`）**: 退行検出専用。評価対象 0 問、`--skip-extract`、`incorrect`、`internal-error`、`compiler-error`、`invalid-position`、抽出失敗、外部エンジンエラー、および各問題 `ciExpectation[rules].allowedCategories` からの逸脱（既知正常系が解けなくなった場合）を非ゼロ終了で確実に検出します。一方、以前 `node-limit` だった問題が `correct` に改善した場合は許容・報告します。

## 5. 責務別ハッシュ管理・再現可能な測定条件・比較モード（`hashes.ts` / `compare.ts`）

### 5.1 責務別ハッシュ定義（`schemaVersion: "2.2.0"` / `benchmarks/scripts/hashes.ts`）
比較・レポート生成処理のみの変更で過去ベースラインとの厳密比較が拒否されないよう、かつ主要な計測実行ロジック（`run.ts` を含む）の変更は確実に検出できるよう、ハッシュを責務ごとに分離します（すべて CRLF → LF 正規化済み UTF-8 の SHA-256。データセットの `datasetSha256` も TypeScript `hashes.ts` と Python `dataset_io.py` で同一の LF 正規化 SHA-256 を使用し、`.gitattributes` で LF に固定）:

| ハッシュ | 対象ファイル | 厳密比較（`--strict`）での扱い |
|---|---|---|
| `srcHash` | `src/**/*.ts`（ソルバー本体） | 必須存在。**差分を許容**（最適化前後の比較対象） |
| `measurementHash` | `benchmarks/scripts/run.ts`, `benchmarks/scripts/tsc-runner.ts`, `benchmarks/scripts/diagnostics.ts` | 必須存在・**完全一致が必須**（実行・設定決定・繰り返し/中央値・コンパイラ実行・診断パース変更を拒否。ただし `baseline-v2` の `6c89841cec46` → Phase 6-A 最終版間の非機能差分のみ監査済み等価ペアとして明示ログ付きで許容） |
| `evaluatorHash` | `benchmarks/scripts/evaluator.ts`, `benchmarks/scripts/tsc-runner.ts`, `benchmarks/scripts/diagnostics.ts` | 必須存在・**完全一致が必須**（型抽出・スキーマ検証・正誤判定変更を拒否） |
| `verifierHash` | `benchmarks/reference/engine_adapter.py`, `benchmarks/reference/adapter.ts` | `validateWithEngine: true` 時は必須存在・**完全一致が必須**。双方 `validateWithEngine: false` 時は不要に拒否しない |
| `reportingHash` | `benchmarks/scripts/compare.ts`, `benchmarks/scripts/report.ts`, `benchmarks/scripts/validate-dataset.ts` | **差分を許容**（情報メッセージのみ出力し、厳密比較を妨げない） |

`meta.json` には上記 5 ハッシュに加え、`gitCommit`・`gitSrcDirty`・`gitResultsOnlyDirty`・`tsVersion`・`nodeVersion`・`compilerFlags`・`engineInfo`（`python`/`cshogi`/`pythonShogi`）・`datasetSha256`・`fillDefenderHandMode`・`timeoutMs`・`extractTimeoutMs`・`jobs`・`repeats`・`skipExtract`・`validateWithEngine`・`selection`・OS/CPU/RAM・オーバーヘッド基準値を保存します。

### 5.2 比較モード（`benchmarks/scripts/compare.ts`）
比較 CLI は以下の 5 モードを厳格に区別し、性能指標はすべて **Before/After 双方で非 `null` の共通問題ペア（ペアワイズ）のみ**で中央値を比較します:

1. **厳密な最適化比較（`--strict`、デフォルト）**: 同一アルゴリズム内でのソルバー（`gitCommit` / `srcHash`）および `reportingHash` の差のみ許容。メタデータまたは必須ハッシュ（`srcHash`/`measurementHash`/`evaluatorHash`/外部検証利用時の `verifierHash`）の欠落、アルゴリズム不一致、データセット SHA-256、SFEN、問題単位の探索設定、問題単位設定と全体メタデータの不整合、正解データの検証状態（`shortestVerified`・`firstMovesVerified`・`noMateProven` 等）、探索設定、TS/Node/（外部検証利用時）Python バージョン、コンパイラフラグ、並列数、OS/CPU のいずれかが不一致・欠落している場合は比較拒否（非ゼロ終了）。
2. **アルゴリズム間の厳密比較（`--allow-algorithm-difference`）**: Phase 6-B での複数探索アルゴリズム比較用。**探索アルゴリズム（`config.algorithm`）の差分のみ**を許容し、データセット・ルールモード・`maxDepth`・`maxNodes`・`fillDefenderHand`・`variations`・タイムアウト・繰り返し回数・TS/Node/Python バージョン・コンパイラフラグ・OS/CPU・並列数・必須ハッシュなど、アルゴリズム以外の全条件の不一致は引き続きブロック。
3. **探索設定の比較（`--allow-config-difference`）**: `maxDepth`/`maxNodes`/`rules`/`fillDefenderHand`/`variations`/`timeoutMs`/`repeats` の差分のみ許容（アルゴリズム・整合性・環境・ハッシュ不一致は依然ブロック）。
4. **異なる環境での参考比較（`--allow-env-difference`）**: TS/Node/Python バージョン・コンパイラフラグ・OS/CPU・並列数の差分のみ許容（アルゴリズム・整合性・設定・ハッシュ不一致は依然ブロック）。
5. **旧形式の参考比較（`--allow-legacy-format`）**: v1 / v2.0 等の必須ハッシュ・`algorithm` 未記録メタデータを含む参考比較。厳密比較（`mode: "strict"`）とは明確に区別（`mode: "legacy-reference"`）。

### 5.3 アルゴリズム指定（Phase 6-B-1 以降、`schemaVersion: "2.3.0"`）
- `npm run bench -- --algorithm <name>` および `npm run verify:solver -- --algorithm <name>` で探索アルゴリズムを指定できます（省略時はデフォルト `iddfs`、未実装アルゴリズム指定時は非ゼロ終了で拒否）。
- 指定アルゴリズムは性能測定ソース（`perf.ts`）・型抽出ソース（`extract.ts`）・`meta.json`・各問題レコード・CSV・レポート・実行フィンガープリントへ一貫して記録され、異なるアルゴリズムの結果ディレクトリに対する `--resume` は拒否されます。
- Phase 6-B-1 での `algorithm` 引数・ソース生成追加に伴い `run.ts` および `tsc-runner.ts` が更新されるため、`measurementHash` / `evaluatorHash` は Phase 6-A の `baseline-v2` と異なります（意図的な計測基盤拡張であり、`baseline-v2` の改変やハッシュ書き換えは行いません）。Phase 6-B のアルゴリズム比較には新設した `benchmarks/results/baseline-v3-iddfs/` を基準として使用します。
