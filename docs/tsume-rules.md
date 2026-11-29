# 詰将棋ルール・探索仕様書（Phase 4〜5）

本ドキュメントは、`type-level-tsume-shogi` が採用する詰将棋固有ルール、局面解釈、無駄合判定、余詰・複数解答の判定範囲、および探索予算（`maxNodes`）の仕様を明文化したものである。

## 1. 基本方針

- **詰みの存在判定・最短解答の取得・作品としての完全性判定を明確に分離する**。
  - **詰みの存在判定**（`status: "solved" | "no-mate" | "depth-limit" | "node-limit" | "invalid-position" | "internal-error"`）：駒余りや複数初手が存在しても、詰みが成立していれば `status: "solved"` とする。万一探索中に指し手適用失敗等の内部不整合が発生した場合は、`no-mate`・`depth-limit`・`node-limit` へ変換せず `status: "internal-error"`（`reason: "move-application-failed" | "unexpected-search-state"`）として公開 API まで伝播させる。
  - **最短解答の取得**（`mateIn`、`solution`、`firstMoves`、`remainingAttackerHand`、`hasExtraPieces`、`solutions`、`variations`）：攻め方が最短で詰ませ、玉方が最長となるように応じた手順および付随情報を返す。
  - **作品としての完全性判定**：途中手の別解（途中余詰）・非限定手・より長い別解の有無を含む詰将棋作品の完全性保証は本ソルバーの責務外とし、フィールド名・仕様上も誤解を招かないよう明確に区別する。
- **正当性を保証できない枝刈りは行わない**。

## 2. 局面入力の共通解決と玉方残り駒の補完

- SFEN 構文解析（`ParseSFEN` / `ParseSFENResult`）、局面妥当性検証（`ValidatePosition`）、通常将棋の対局開始合法性（`mode: "standard"` での非手番側玉の王手禁止）、および詰将棋用の玉方残り駒補完（公開 `FillDefenderHand` / 検証済み内部用 `FillDefenderHandUnchecked`）は共通パイプライン `ResolvePositionOutcomeInternal` / `ResolvePosition` に集約されている。
- 公開 API である `FillDefenderHand` は、構造検証に加えて攻め方・玉方双方の駒種上限および盤上＋双方持ち駒の総枚数上限を検証し、不正な玉方持ち駒を上書き隠蔽せず `never` を返す。`ResolvePosition` / `Solve` 内部では `ValidatePosition` 通過後に `FillDefenderHandUnchecked` を呼び出すことで重複検証を避けている。
- 通常将棋モード（`mode: "standard"`）では、`ValidatePosition` の静的制約に加え、手番ではない側の玉（`Opponent<turn>`）が王手を受けている開始局面（双方の玉が隣接している局面・双方の玉が王手を受けている局面を含む）を拒否し、手番側の玉のみが王手を受けている正常局面は許容する。任意盤面表示用の `Render`（`mode` 未指定）には対局合法性を無条件には強制しない。
- 玉方残り駒補完は、盤上の駒（成駒は元の基本駒種に還元）と攻め方の持ち駒を本将棋の総枚数（歩18・香4・桂4・銀4・金4・角2・飛2）から差し引いた残りを玉方（`Opponent<turn>`、先手攻め・後手攻め両対応）の持ち駒とする。
- 各公開 API における `fillDefenderHand` のデフォルト動作と整合性：
  - `Solve<SFEN, Options>`: デフォルト `fillDefenderHand: true`（`{ fillDefenderHand: false }` で SFEN 記載どおりの持ち駒に切替可）。
  - `Solve<Position, Options>` / `SolvePosition<Position, Options>`: デフォルト `fillDefenderHand: false`（`{ fillDefenderHand: true }` で補完可）。
  - `ParseTsumeSFEN<SFEN>`: 常に `fillDefenderHand: true` かつ `mode: "tsume"` で解決する。
  - `Render<Input, Options>` / `ApplyMoves<Input, Moves, Options>` / `RenderAfterMoves<Input, Moves, Options>`: デフォルト `fillDefenderHand: false`（通常将棋の表示・手順適用を維持）。`{ fillDefenderHand: true }` を指定することで、`Solve` と 100% 同一の局面上で盤面表示および玉方合駒を含む手順再生が行える。
- 盤上と攻め方持ち駒の合計が上限を超過している場合、または単独持ち駒が駒種上限を超過している場合は、`invalid-position`（`reason: "piece-limit-exceeded"`）を返す。

## 3. 連続王手の千日手（循環経路の除外）

- 探索経路ごとに正規化済み `Position`（盤面・双方の持ち駒・手番）の履歴 `PositionHistory` を保持する（`src/rules/repetition.ts`）。
- 詰将棋では攻め方のすべての手が王手であるため、同一経路上で攻め方手番の同一局面が再出現した場合（`IsPerpetualCheckRepetition`）、その循環経路から最短の詰みを証明することはできず、連続王手の千日手として攻め方反則（`no-mate`）と判定する。
- 通常将棋向けの 4 回同一局面判定 `IsFourfoldRepetition` も併せて提供する。

## 4. 無駄合の判定基準と対応範囲

### 4.1 比較検証モード

- `rules: "tsume"`（デフォルト）：以下の厳密な条件を満たす無駄合のみを除外する。
- `rules: "all-defenses"`：無駄合を一切除外せず、すべての合法応手を漏れなく探索する。

### 4.2 採用する無駄合の判定基準（直接捕獲・持ち駒非使用即詰み基準）

玉方が単一の飛び駒王手（王手駒 `CheckerSq` → 玉 `DefKingSq`）に対して行う応手 `M` のうち、**以下の条件をすべて満たす場合のみ**無駄合（`IsUselessDropInterposition`）と判定して除外する。

1. **合法な打ち合であること**（`M.kind === "drop"`、公開 API 境界では `CanLegalDrop` により合法性を検証）。移動合（盤上駒の移動）は盤面構造を変化させるため、本基準では除外しない。
2. **逆王手でないこと**（双玉詰将棋において、`M` を打った局面で攻め方玉に王手がかからないこと）。
3. **王手駒による直接捕獲の連続で、持ち駒を一切使わずに詰みが維持されること**：
   - `M` を打った直後の盤面で、王手駒 `CheckerSq` が `M.to` の合駒を直接捕獲する合法手（`PromotionOptions` に含まれる成り／不成のいずれか。双玉で攻め方自玉が王手にさらされず、捕獲後に玉方へ王手が維持されること）が存在し、
   - その捕獲直後の盤面において、玉方に **駒打ち以外の合法応手（玉移動・捕獲・移動合）が 1 つも存在しない** こと。
   - さらに、`M.to` と `DefKingSq` の間に空きマス `Closer` が残る場合（中合・遠合）は、
     - 双玉詰将棋では後続合駒による逆王手（例：歩以外の大駒・金銀合による逆王手）の可能性を排除できないため、安全側に倒して本基準では **除外しない**（`false`）。
     - 片玉詰将棋（攻め方玉不在）では、`Closer` のすべてのマスへの追加合駒に対しても、同じ王手駒がさらに前進して直接捕獲し続け、攻め方の持ち駒（捕獲した合駒を含む）を一切使用せずに詰みに到達できること。

### 4.3 本基準の正当性（安全性の証明）

- **片玉における後続合駒の代表駒種（歩 `P`）の妥当性**：
  片玉では逆王手が存在せず、後続合駒 `Sq` は攻め方の王手駒による直接捕獲（`MovePiece`）で直ちに盤上から消去・上書きされる。また `PromotionOptions` と `MovePiece` は捕獲対象駒の種類に依存しないため、玉方がどの駒種を打ったとしても、直接捕獲後の盤面は歩を打った場合と完全に同一である。さらに、`Closer` の全マスに対して無制限に打てる最悪仮定で検証しているため、実際の玉方持ち駒がそれより少ない場合や二歩・行き所のない駒で打てないマスがある場合でも詰みは確実に維持される。
- **捕獲による持ち駒変化の影響**：
  攻め方は捕獲した合駒を含め持ち駒を一切使わずに王手駒の前進のみで詰みに到達するため、持ち駒増加によって詰みが崩れることはない。玉方の持ち駒は合駒消費により単調減少するため、新たな応手が生じることもない。王手駒は毎回 `DefKingSq` へ厳密に近づくため循環（千日手）も発生しない。
- **有効合の保護**：
  - 捕獲後に玉逃げが生じる離し合・中合（王手駒の利きが逸れるケース）→ `HasNoNonDropDefenses` が `false` となり **除外しない**。
  - 合駒に玉方の紐が付いている、または玉自身で取り返せる場合 → 捕獲後に玉方の捕獲応手が残るため **除外しない**。
  - 移動合が可能な場合 → 条件 1 および `HasNoNonDropDefenses` により **除外しない**。
  - 双玉で王手駒がピンされており直接捕獲できない場合 → 合法捕獲が存在しないため **除外しない**。
  - 双玉で合駒自体が逆王手になる場合 → 条件 2 により **除外しない**。

### 4.4 対応している無駄合と未対応（保守的に残す）無駄合の範囲

| 種別 | `rules: "tsume"` での扱い | 理由 |
|---|---|---|
| 単玉・単一飛び駒王手への打ち合（近合・中合・遠合）で、王手駒の直接捕獲の連続のみで持ち駒不使用即詰みになるもの | **除外する** | 直接捕獲による詰み維持と非循環を静的に証明可能 |
| 双玉・単一飛び駒王手への近合（玉に隣接する打ち合）で、逆王手にならず王手駒がピンされておらず直接捕獲で即詰みになるもの | **除外する** | 残余マスがなく後続逆王手も発生しないため証明可能 |
| 双玉で残余マスが残る中合・遠合 | **除外しない（保守的）** | 後続合駒による逆王手可能性を排除するため |
| 移動合による無駄合 | **除外しない（保守的）** | 盤面変化（開き利き・脱出路変化）を伴うため |
| 王手駒以外の別駒で取る必要がある無駄合・合駒を取らず別王手で詰む無駄合・捕獲後に持ち駒や別駒を用いて詰む広義の無駄合 | **除外しない（保守的）** | 静的証明には再帰探索が必要であり、ヒューリスティックによる誤除外を避けるため |

## 5. 双玉詰将棋

- 攻め方にも玉が存在する局面を許容する（`ValidatePosition` の `mode: "tsume"`）。
- 攻め方の王手生成・玉方の応手生成・打ち歩詰め判定・無駄合判定のすべてにおいて、攻め方自玉の王手放置・ピン・逆王手を考慮する。

## 6. 余詰・複数解答・変化手順の判定範囲

- `firstMoves`: **最短詰み手数となるすべての初手**（決定的な生成順）。
- `hasMultipleShortestFirstMoves`: `firstMoves.length >= 2` かどうか。**最短詰み手数となる初手が複数存在することのみ**を示す。
- `hasMultipleSolutions`: 後方互換のために保持している `hasMultipleShortestFirstMoves` と同値のエイリアス。
- `remainingAttackerHand` / `hasExtraPieces`: 代表手順（`solution`）の詰み時点における攻め方残り持ち駒と、その合計枚数が 1 枚以上であるか。
- `variations: true` 指定時：
  - `solutions`: 最短詰みとなる各初手（`firstMoves`）ごとの代表手順・手数・残り持ち駒・駒余りフラグ。
  - `variations`: 代表初手（`firstMoves[0]`）に対する玉方の各合法応手（`rules` モード準拠）ごとの分岐手順・手数・残り持ち駒。
- **判定範囲の明示（非保証事項）**：
  - 以下のケースは `hasMultipleShortestFirstMoves` / `hasMultipleSolutions` では `false` となり、検出対象外である：
    1. 初手は一意だが、3 手目以降の途中手に複数の詰み筋（途中余詰）が存在するケース
    2. 最短手数より長い別解（迂回詰み）が存在するケース
    3. 特定の玉方応手に対して攻め方の手が非限定であるケース
  - ルート探索中に `node-limit` によって未検証の初手や変化手順が残った場合は、`solved` や `hasMultipleShortestFirstMoves: false` を返さず、必ず `{ status: "node-limit" }` を返す（未検証枝を残したまま余詰なしと断定しない）。

## 7. 探索予算（`maxNodes`）の定義と管理

- **`maxNodes` の定義**：
  - `maxNodes`（`NodeBudget`）は、AND/OR 探索において **合法手生成（ノード展開・終端判定）を実行するために訪問した攻め方ノードおよび玉方ノードの総数上限** を表す。
  - **TypeScript コンパイラの型インスタンス化回数（Instantiations）やメモリ使用量そのものではない**。
  - 内部表現は逆順 10 進桁タプル（`NodeBudget`）であり、`maxNodes: 100000` のような大きな非負整数でもタプル長爆発（TS2589）を起こさず O(桁数) で管理される。
- **各ノードでの予算消費と判定順序**：
  1. **攻め方ノード（`AttackNode` / `SearchAtDepth`）**：
     - 千日手判定（予算消費なし）→ `IsBudgetExhausted` 確認（枯渇時は王手生成前に即 `node-limit`）→ 1 ノード消費 → 王手生成 → 王手 0 なら `no-mate` → `RemainingPly === 0` なら `depth-limit` → 子ループ。
  2. **玉方ノード（`DefendNode` / `RootDefendNode`）**：
     - 非王手判定（予算消費なし・即 `no-mate`）→ **`IsBudgetExhausted` 確認（枯渇時は合法応手生成・無駄合判定を行わず即 `node-limit`）** → 1 ノード消費 → 終端詰み判定（応手 0 なら `mate`）→ `RemainingPly === 0` なら `depth-limit` → 応手ループ。
     - 終端（詰み）判定を深さ上限判定より先に行うため、探索上限ちょうどの手数（例：`maxDepth: 1` での 1 手詰、`maxDepth: 3` での 3 手詰）で成立する詰みを正しく検出する。
     - `RemainingPly === 0` の葉ノードでは、盤上応手が先頭に存在する場合は無駄合判定・整列をスキップして `depth-limit` を返す。
- **反復深化および `variations: true` での単一予算引き継ぎ**：
  - 反復深化（1, 3, 5, ...）の各反復で消費した残予算 `remainingBudget` は次の深さへそのまま引き継がれる。
  - `variations: true` 指定時も、同一の予算内で 1 パス収集（`RootDefendNode` / `RootDefendLoop`）を行い、収集途中で予算が枯渇した場合は変化手順を部分欠落させず `node-limit` を返す。
