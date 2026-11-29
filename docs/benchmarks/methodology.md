# ベンチマーク評価方法論（Phase 6-A）

本ドキュメントは、型レベル詰将棋ソルバー（`src/`）の正確性およびコンパイル時性能を再現可能かつ客観的に測定するための評価規約を定義します。

## 1. 基本原則

1. **1問題 = 1独立 `tsc` プロセス**: 複数問題を同一コンパイル単位に混ぜると、TypeScript コンパイラの型キャッシュ・メモリ・再帰上限が相互干渉します。各問題は一時ディレクトリに生成した単一の `.ts` ファイルとして、独立した `tsc` 子プロセスで計測します。
2. **計測と型抽出の分離**:
   - **性能計測フェーズ**: `export type Answer = Solve<SFEN, Config>;` と最小限の評価強制型（`_ForceEval`）のみを含む純粋なソースに対し、`tsc --noEmit --extendedDiagnostics` を実行します。`Expand` や `.d.ts` 出力のオーバーヘッドを計測値に混入させません。
   - **結果抽出フェーズ**: 性能計測がエラーなく完了した場合に限り、別プロセスで `tsc --declaration --emitDeclarationOnly --noErrorTruncation` を実行し、`export const __RESULT__ = __eval<Expand<Answer>>();` の出力 `.d.ts` から評価結果リテラル型を厳密にパースします。
3. **期待値の非注入**: 生成されるベンチマーク用 TS ファイルには SFEN と探索設定のみを渡し、期待手数・期待手順・`AssertEqual` 等は一切含めません。
4. **ベースラインオーバーヘッドの記録**: 毎回の実行開始時に「空ファイル」および「`src/` を `import type` のみするファイル」の `tsc --noEmit --extendedDiagnostics` を計測し、`meta.json` の `overhead` に保存します。
5. **未検証・探索制限・不詰の厳格な分離**:
   - `depth-limit` / `node-limit` / `timeout` / `compiler-limit` / `out-of-memory` を「不詰（`no-mate`）」として扱いません。
   - 外部エンジンで最短詰み手数や不詰が未証明の問題に対する結果は `unverified` とし、`correct` に混入させません。
   - 正解率・処理時間・Instantiations・メモリは「正解問題のみ（`correctOnly`）」を Markdown 表の主軸とし、JSON 出力には「タイムアウト・OOM 以外の完了問題全体（`allCompleted`）」も併記します。タイムアウト時間で平均値が歪まないよう中央値・p90・最大値を用います。

## 2. 探索プリセット定義

| プリセット名 | `maxDepth` | `maxNodes` | 用途 |
|---|---:|---:|---|
| `default` | `7` | `500` | 公開 API の標準デフォルト設定。通常ベンチマーク基準 |
| `small` | `9` | `1000` | 中規模探索予算（7〜9 手詰の到達性確認） |
| `medium` | `15` | `5000` | 深めの探索予算（9〜15 手詰・広分岐での挙動確認） |
| `large` | `25` | `10000` | 大規模予算（長手数問題でのコンパイラ制限・時間到達観測） |
| `stress` | `51` | `100000` | 限界負荷・ストレステスト用 |

## 3. 結果の 11 分類定義

| 分類（`category`） | 定義 |
|---|---|
| `correct` | 外部検証済み期待値と完全に一致（`solved` 時は最短手数一致・`firstMoves` 集合の完全一致・外部エンジンによる手順検証通過、`no-mate` 時は不詰証明済み期待値と一致） |
| `incorrect` | 期待値との矛盾、非最短手数、反則手・非王手・非詰み手順の出力、または詰みあり局面への `no-mate` / 不詰局面への `solved` 出力 |
| `depth-limit` | `Solve` が `{ status: "depth-limit" }` を返却 |
| `node-limit` | `Solve` が `{ status: "node-limit" }` を返却 |
| `invalid-position` | `Solve` が `{ status: "invalid-position" }` を返却 |
| `internal-error` | `Solve` が `{ status: "internal-error" }` を返却 |
| `compiler-limit` | `tsc` がコンパイラ上限エラー（`TS2589`, `TS2590`, `TS2799`, `TS2615` 等）で失敗 |
| `compiler-error` | 上記以外のコンパイルエラーまたは結果型抽出失敗 |
| `timeout` | 1問題あたりのタイムアウト時間を超過しプロセスツリーを強制終了 |
| `out-of-memory` | コンパイラプロセスがメモリ不足（OOM）で終了 |
| `unverified` | `Solve` は完了したが、期待値が未検証（`shortestVerified: false` 等）のため正誤確定不可 |

## 4. 計測メトリクスと再現性保証

- **TypeScript 診断値（`--extendedDiagnostics`）**: `Files`, `Lines`, `Identifiers`, `Symbols`, `Types`, `Instantiations`, `Memory used (KB)`, `Parse time`, `Bind time`, `Check time`, `Total time`
- **プロセス実測値**: `processTimeMs`（`tsc` 起動〜終了の実時間）、`extractTimeMs`（結果型抽出時間）、終了コード、エラーコード一覧、`timedOut`、`outOfMemory`
- **実行環境メタデータ（`meta.json`）**: OS、CPU、総メモリ、Node.js バージョン、TypeScript バージョン、Git コミットハッシュ、データセット SHA-256、検索設定、タイムアウト、並列数、オーバーヘッド基準値
- **安全な `--resume`**: `gitCommit`・`tsVersion`・`datasetSha256`・`rules`・`maxDepth`・`maxNodes`・`fillDefenderHand`・`variations`・`timeoutMs` から SHA-256 フィンガープリントを生成し、1つでも異なる場合は再利用を拒否します。
- **並列数**: ベースライン計測および Phase 6-B 比較計測では、CPU 競合による時間ブレを防ぐため `--jobs 1` を標準とします。
