import type { Lte } from "../../../core/arithmetic";
import type { NodeBudget } from "../../budget";
import type {
  InternalErrorOutcome,
  MateSearchOutcome,
  SearchOutcome,
} from "../../types";
import type {
  CachedDepthLimitPayload,
  CachedMatePayload,
  CachedNoMatePayload,
  CacheEntry,
  TranspositionTable,
} from "./types";

/**
 * 置換表へ確定済みエントリを追加する。
 * - 確定済み結果（`mate` / `no-mate`）のみを保存する戦略（Strategy B）では一度登録されたキーは
 *   最終結果であるため上書き不要であり、高コストな `Omit<Cache, K>` による全キー再構築を完全に回避できる。
 * - 単体テスト等で明示的に `depth-limit` を上書き更新したい場合は `OverwriteCacheEntry` を別途提供する。
 */
export type PutCacheEntry<
  Cache extends TranspositionTable,
  K extends string,
  V extends CacheEntry,
> = K extends keyof Cache ? Cache : Cache & { readonly [P in K]: V };

export type OverwriteCacheEntry<
  Cache extends TranspositionTable,
  K extends string,
  V extends CacheEntry,
> = K extends keyof Cache
  ? Omit<Cache, K> & { readonly [P in K]: V }
  : Cache & { readonly [P in K]: V };

type EvaluateCachedEntry<
  Entry extends CacheEntry,
  RemainingPly extends number,
  Budget extends NodeBudget,
  IsScoped extends boolean,
> = Entry extends CachedNoMatePayload
  ? {
      readonly hit: true;
      readonly outcome: {
        readonly kind: "no-mate";
        readonly remainingBudget: Budget;
      };
      readonly hitRepetition: IsScoped;
      readonly crossDepth: true;
    }
  : Entry extends CachedMatePayload
    ? Lte<Entry["length"], RemainingPly> extends true
      ? {
          readonly hit: true;
          readonly outcome: {
            readonly kind: "mate";
            readonly length: Entry["length"];
            readonly line: Entry["line"];
            readonly remainingBudget: Budget;
            readonly remainingAttackerHand: Entry["remainingAttackerHand"];
          };
          readonly hitRepetition: IsScoped;
          readonly crossDepth: [Entry["length"]] extends [RemainingPly]
            ? false
            : true;
        }
      : {
          readonly hit: true;
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: "depth-limit";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: IsScoped;
          readonly crossDepth: true;
        }
    : Entry extends CachedDepthLimitPayload
      ? Lte<RemainingPly, Entry["depth"]> extends true
        ? {
            readonly hit: true;
            readonly outcome: {
              readonly kind: "unknown";
              readonly reason: "depth-limit";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: IsScoped;
            readonly crossDepth: [RemainingPly] extends [Entry["depth"]]
              ? false
              : true;
          }
        : { readonly hit: false }
      : { readonly hit: false };

/**
 * 置換表を参照し、現在の `(RemainingPly, Budget)` に対して数学的に再利用可能なエントリがあれば返す。
 *
 * 再利用の優先順と条件：
 * 1. `GKey`（履歴非依存グローバル: 千日手非依存の `no-mate`、および 0/1 手詰み）
 *    - 任意の経路履歴・任意の探索深さで安全に再利用可能（`hitRepetition: false`）。
 * 2. `HKey`（経路履歴付き: 同一履歴での `mate(L)`・`no-mate`・`depth-limit(D)`）
 *    - `mate(L)`: `RemainingPly >= L` なら確定詰み、`RemainingPly < L` なら `depth-limit` として再利用。
 *    - `no-mate`: 任意の `RemainingPly` で確定不詰として再利用。
 *    - `depth-limit(D)`: `RemainingPly <= D` のときのみ再利用（`RemainingPly > D` ならミスとして再探索）。
 *    - 履歴依存エントリを参照した親ノードが誤って `G:` へ昇格しないよう `hitRepetition: true` を返す。
 * 3. キャッシュヒット時は常に **現在の `Budget`** をそのまま結果へ設定し、過去の予算を復元しない。
 */
export type LookupCache<
  Cache extends TranspositionTable,
  GKey extends string,
  HKey extends string,
  RemainingPly extends number,
  Budget extends NodeBudget,
> = GKey extends keyof Cache
  ? EvaluateCachedEntry<Cache[GKey], RemainingPly, Budget, false>
  : HKey extends keyof Cache
    ? EvaluateCachedEntry<Cache[HKey], RemainingPly, Budget, true>
    : { readonly hit: false };

/**
 * 探索結果を安全条件に従って置換表へ登録する（Strategy B: 確定結果限定・上書きレス登録）。
 * - `node-limit` および `internal-error` は一切登録しない。
 * - `depth-limit` は反復深化の次段（より深い探索）では常にキャッシュミスとなり、
 *   置換表の肥大化と `Omit` 再構築コストを招くため保存しない（開発データ検証結果に基づく選定）。
 * - `no-mate`（`HitRep = false`）および 0/1 手詰（`HitRep = false`）は履歴非依存の `GKey` へ登録。
 * - それ以外の確定 `mate(L)` および履歴依存 `no-mate` は `HKey` へ登録。
 */
export type StoreCache<
  Cache extends TranspositionTable,
  GKey extends string,
  HKey extends string,
  Outcome extends SearchOutcome,
  _RemainingPly extends number,
  HitRep extends boolean,
> = Outcome extends InternalErrorOutcome
  ? Cache
  : Outcome extends { readonly kind: "unknown"; readonly reason: "node-limit" }
    ? Cache
    : Outcome extends { readonly kind: "no-mate" }
      ? [HitRep] extends [false]
        ? PutCacheEntry<Cache, GKey, { readonly kind: "no-mate" }>
        : PutCacheEntry<Cache, HKey, { readonly kind: "no-mate" }>
      : Outcome extends MateSearchOutcome
        ? {
            readonly kind: "mate";
            readonly length: Outcome["length"];
            readonly line: Outcome["line"];
            readonly remainingAttackerHand: Outcome["remainingAttackerHand"];
          } extends infer Entry extends CachedMatePayload
          ? [HitRep] extends [false]
            ? [Outcome["length"]] extends [0 | 1]
              ? PutCacheEntry<Cache, GKey, Entry>
              : PutCacheEntry<Cache, HKey, Entry>
            : PutCacheEntry<Cache, HKey, Entry>
          : Cache
        : Cache;
