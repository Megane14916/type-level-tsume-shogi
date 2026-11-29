# ベンチマークデータセット仕様（Phase 6-A）

## 1. 概要と出典・ライセンス

本データセットは、第三者著作物の再配布リスクを完全に回避するため、**100% 自作のパラメトリック生成・ランダムミニチュア生成・本リポジトリ内既存サンプル**から構成されています（ライセンス: MIT、生成シード: `seed = 42`、生成器: `benchmarks/scripts/generate_datasets.py`）。

すべての詰将棋問題（計 **418 問**）およびルール検証局面（計 **67 局面**）は、外部将棋エンジン `cshogi 1.3.3`（および `python-shogi 1.1.1`）によって機械検証済みであり、**未検証（`unverified`）の問題は 0 件**です。

## 2. スプリット構成と手数分布

| スプリット | 合計 | 1手 | 3手 | 5手 | 7手 | 9手 | 11手 | 13手 | 15手 | 19手 | 不詰 | SHA-256（先頭 12 桁） |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `smoke.json` | 16 | 7 | 3 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 3 | `914009d2862e` |
| `development.json` | 180 | 27 | 36 | 36 | 28 | 15 | 12 | 6 | 1 | 3 | 16 | `cce42b58c280` |
| `evaluation.json` | 182 | 28 | 37 | 36 | 28 | 15 | 12 | 6 | 1 | 3 | 16 | `aa98e16b7858` |
| `stress.json` | 40 | 0 | 2 | 3 | 5 | 6 | 6 | 4 | 4 | 6 | 4 | `c523f0589f14` |
| **詰将棋合計** | **418** | **62** | **78** | **77** | **62** | **36** | **30** | **16** | **6** | **12** | **39** | - |
| `rules.json` | 67 | - | - | - | - | - | - | - | - | - | - | `565f1dac1da9` |

### `development` と `evaluation` の分離方針

- Phase 6-B での最適化・チューニングによる過学習を防ぐため、`development.json`（180 問）と `evaluation.json`（182 問）を**完全に非重複**で分離しています。
- 重複判定は単なる SFEN 文字列一致ではなく、**左右反転・先後反転（180度回転＋駒色反転）に対して不変な正規化キー（`canonicalPositionKey`）**で行い、`npm run bench:validate` で常に機械検証します。
- `smoke.json` とも正規化キーで重複排除済みです。

## 3. 構造・特徴タグのカバレッジ

全スプリットを通じて、特定のパターンに偏らないよう以下の特徴タグを網羅しています（主要タグ件数）:

| タグ | `smoke` | `development` | `evaluation` | `stress` | 説明 |
|---|---:|---:|---:|---:|---|
| `single-king` | 15 | 166 | 170 | 25 | 片玉（詰将棋標準） |
| `dual-king` | 1 | 14 | 12 | 15 | 双玉（攻め方玉あり・逆王手対象） |
| `major-piece` | 8 | 165 | 172 | 29 | 飛・角・龍・馬が関与 |
| `interposition` | 2 | 47 | 49 | 32 | 合駒選択肢を含む |
| `distant-interposition` | 2 | 18 | 19 | 15 | 遠距離飛び駒王手（間マス2以上） |
| `move-interposition` | 0 | 5 | 5 | 7 | 移動合を含む |
| `useless-interposition` | 2 | - | - | - | `all-defenses` と `tsume` で手数差が発生する無駄合い問題（`smoke`: 3手→1手・5手→1手） |
| `promotion-choice` | 4 | 21 | 23 | 19 | 成り・不成りの選択を含む |
| `high-attack-branching` | 6 | 36 | 39 | 18 | ルート王手候補 8 手以上 |
| `high-defense-branching` | 0 | 3 | 2 | 12 | PV 上の最大応手数 6 手以上 |
| `multiple-first-moves` | 3 | 62 | 69 | 8 | 最短詰み初手が複数存在 |
| `single-line` | 8 | 62 | 59 | 0 | 一本道に近い詰み |
| `long-narrow` | 0 | 49 | 51 | 10 | 長手数・狭分岐 |
| `short-wide` | 7 | 29 | 33 | 5 | 短手数・広分岐 |
| `drop-pawn-mate-avoidance` | 2 | 4 | 5 | 0 | 打ち歩詰め禁則の回避・不詰 |
| `counter-check` | 0 | 2 | 2 | 4 | 玉方からの逆王手を含む |
| `extra-pieces` | 1 | 95 | 93 | 6 | 盤上 10 枚以上のノイズ駒あり |
| `white-attacker` | 2 | 1 | 2 | 0 | 後手攻め（手番 `w`） |
| `no-mate` | 3 | 16 | 16 | 4 | 外部エンジンで不詰を証明済み |

## 4. 各問題のスキーマと検証保証

```json
{
  "id": "eval-m3-001",
  "title": "3手詰 (parametric-corridor)",
  "sfen": "...",
  "tags": ["corridor-chase", "major-piece", "single-king"],
  "fillDefenderHand": false,
  "source": { "name": "parametric-corridor", "license": "MIT", "generatorSeed": 42 },
  "expected": {
    "all-defenses": {
      "status": "solved",
      "mateIn": 3,
      "firstMoves": ["..."],
      "solution": ["...", "...", "..."],
      "verification": {
        "engine": "cshogi.DfPn",
        "version": "1.3.3",
        "method": "iterative-deepening-dfpn",
        "shortestVerified": true,
        "firstMovesVerified": true,
        "noMateProven": false,
        "searchedNodes": 42,
        "elapsedMs": 1.23
      }
    }
  }
}
```

- **`solved` 問題**: `cshogi.DfPn` の反復深化（`d = 1, 3, ..., mateIn`）により `mateIn - 2` 手以下で詰まないことを証明（`shortestVerified: true`）し、さらに全王手候補に対し `search_andnode` で最短初手集合を全列挙（`firstMovesVerified: true`）、かつ `solution` 全手の合法性・連続王手・最終局面詰みを検証済み。
- **`no-mate` 問題**: 探索上限内で反証木が閉じた不詰証明済み（`noMateProven: true`）のみを収録。`UNKNOWN` / 予算超過は一切 `no-mate` に分類しません。
