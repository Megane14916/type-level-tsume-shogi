import type { Move } from "../../../position/position";
import type {
  DfPnCache,
  DfPnCacheEntry,
  DfPnCacheItem,
  DfPnCacheStrategy,
} from "./types";

/**
 * 単一の構造化 `Move` を単射な短縮文字列へ O(1) 変換する（盤面再走査なし）。
 * - 盤上移動: `${from}${to}` または `${from}${to}+`
 * - 駒打ち: `${piece}*${to}`
 */
export type MovePathToken<M extends Move> = M extends {
  readonly kind: "move";
  readonly from: infer F extends string;
  readonly to: infer T extends string;
  readonly promote: infer P extends boolean;
}
  ? P extends true
    ? `${F}${T}+`
    : `${F}${T}`
  : M extends {
        readonly kind: "drop";
        readonly piece: infer K extends string;
        readonly to: infer T extends string;
      }
    ? `${K}*${T}`
    : never;

/**
 * ルートからの経路キーを O(1) 連結で延伸する。
 *
 * 同一の初期局面・ルールモード・探索深さ反復 `CurrentDepth` において、
 * ルートからの指し手列 `PathKey` は「盤面・双方持ち駒・手番・履歴・残探索深さ」のすべてを
 * 厳密に 1 対 1 で一意特定するため、異なる履歴や異なる深さの局面が誤統合されることは構造上あり得ない。
 */
export type ExtendPathKey<
  ParentPath extends string,
  M extends Move,
> = MovePathToken<M> extends infer Tok extends string
  ? ParentPath extends ""
    ? Tok
    : `${ParentPath};${Tok}`
  : never;

/**
 * 置換表から `Key` に対応する最新エントリを検索する（末尾再帰、先頭優先）。
 */
export type LookupDfPnCache<
  Cache extends DfPnCache,
  Key extends string,
> = Cache extends readonly [
  readonly [infer K extends string, infer V extends DfPnCacheEntry],
  ...infer Rest extends DfPnCache,
]
  ? [K] extends [Key]
    ? [Key] extends [K]
      ? { readonly hit: true; readonly entry: V }
      : LookupDfPnCache<Rest, Key>
    : LookupDfPnCache<Rest, Key>
  : { readonly hit: false };

/**
 * 置換表の `Key` をインプレース更新（未登録なら先頭に追加）する末尾再帰ヘルパー。
 * - `Omit`・交差型・マップ型チェーンを使わず、重複キーの肥大化も防止する。
 */
type UpsertDfPnCacheImpl<
  Cache extends DfPnCache,
  Key extends string,
  Entry extends DfPnCacheEntry,
  Acc extends DfPnCache = readonly [],
> = Cache extends readonly [
  infer Item extends DfPnCacheItem,
  ...infer Rest extends DfPnCache,
]
  ? Item[0] extends Key
    ? Key extends Item[0]
      ? readonly [readonly [Key, Entry], ...Acc, ...Rest]
      : UpsertDfPnCacheImpl<Rest, Key, Entry, readonly [...Acc, Item]>
    : UpsertDfPnCacheImpl<Rest, Key, Entry, readonly [...Acc, Item]>
  : readonly [readonly [Key, Entry], ...Acc];

/**
 * Strategy C の容量制限（最大 24 エントリ）適用時の末尾トリミング。
 */
type TrimCacheIfOver24<Cache extends DfPnCache> =
  Cache["length"] extends 25
    ? Cache extends readonly [
        ...infer Head extends DfPnCache,
        DfPnCacheItem,
      ]
      ? Head
      : Cache
    : Cache;

/**
 * 選択中のキャッシュ戦略 `Strategy` と残り深さ `RemPly` に応じて、
 * 置換表へ保存すべきかを判定する。
 * - `"none"` (Strategy A): 保存しない
 * - `"all"` (Strategy B): `RemPly >= 1`（葉 `RemPly === 0` 以外）を保存
 * - `"selective"` (Strategy C): `RemPly >= 2` の上位内部ノードのみ保存（容量上限 24）
 */
export type ShouldCacheAtPly<
  Strategy extends DfPnCacheStrategy,
  RemPly extends number,
> = [Strategy] extends ["none"]
  ? false
  : [Strategy] extends ["all"]
    ? [RemPly] extends [0]
      ? false
      : true
    : // "selective": RemPly >= 2 のみ保存（0, 1 は安価な葉近傍のため除外）
      [RemPly] extends [0 | 1]
      ? false
      : true;

/**
 * `DfPnORLoop` / `DfPnANDLoop` 内部向け（`RemPly = ChildRemPly + 1 >= 1` が保証済み）。
 * `Add<ChildRemPly, 1>` を呼ばずに O(1) で格納可否を判定する。
 */
export type ShouldCacheAtChildRem<
  Strategy extends DfPnCacheStrategy,
  ChildRemPly extends number,
> = [Strategy] extends ["none"]
  ? false
  : [Strategy] extends ["all"]
    ? true
    : [ChildRemPly] extends [0]
      ? false
      : true;

/**
 * 戦略に応じた安全な置換表格納。
 * `open` / `open-dl` / `mate` / `no-mate` / `depth-limit` のみ受け付け、
 * `node-limit` や `internal-error` は型レベルで受け付けない。
 */
export type StoreDfPnCache<
  Cache extends DfPnCache,
  Key extends string,
  Entry extends DfPnCacheEntry,
  Strategy extends DfPnCacheStrategy,
  RemPly extends number,
> = ShouldCacheAtPly<Strategy, RemPly> extends true
  ? UpsertDfPnCacheImpl<Cache, Key, Entry> extends infer Next extends DfPnCache
    ? [Strategy] extends ["selective"]
      ? TrimCacheIfOver24<Next>
      : Next
    : Cache
  : Cache;

export type StoreDfPnCacheAtChildRem<
  Cache extends DfPnCache,
  Key extends string,
  Entry extends DfPnCacheEntry,
  Strategy extends DfPnCacheStrategy,
  ChildRemPly extends number,
> = ShouldCacheAtChildRem<Strategy, ChildRemPly> extends true
  ? UpsertDfPnCacheImpl<Cache, Key, Entry> extends infer Next extends DfPnCache
    ? [Strategy] extends ["selective"]
      ? TrimCacheIfOver24<Next>
      : Next
    : Cache
  : Cache;
