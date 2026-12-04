import type { Hand } from "../../../position/hand";
import type { Move } from "../../../position/position";
import type { NodeBudget } from "../../budget";
import type {
  DefenseVariation,
  InternalErrorOutcome,
  MateSearchOutcome,
  SearchOutcome,
  SolutionEntry,
  UnknownReason,
} from "../../types";

/**
 * キャッシュへ保存する確定詰みペイロード。
 * ノード予算（`remainingBudget`）は意図的に含めず、再利用時に現在の予算を破壊・増加させない。
 */
export type CachedMatePayload = {
  readonly kind: "mate";
  readonly length: number;
  readonly line: readonly Move[];
  readonly remainingAttackerHand: Hand;
};

/**
 * キャッシュへ保存する確定不詰ペイロード。
 */
export type CachedNoMatePayload = {
  readonly kind: "no-mate";
};

/**
 * キャッシュへ保存する深さ制限未確定ペイロード。
 * 「残り `depth` 手以内には強制詰みが存在しない」ことのみを証明し、`no-mate` とは厳密に区別する。
 */
export type CachedDepthLimitPayload = {
  readonly kind: "depth-limit";
  readonly depth: number;
};

/**
 * 置換表の 1 エントリ。
 * `node-limit` および `internal-error` は確定評価ではないため型レベルで登録を禁止する。
 */
export type CacheEntry =
  | CachedMatePayload
  | CachedNoMatePayload
  | CachedDepthLimitPayload;

/**
 * 型レベル置換表（キープレフィックス `"G:"` が履歴非依存グローバル、`"H:"` が経路履歴付き）。
 */
export type TranspositionTable = Record<string, CacheEntry>;

/**
 * 空の置換表。
 */
export type EmptyCache = {};

/**
 * 置換表参照結果。
 */
export type CacheLookupResult =
  | {
      readonly hit: true;
      readonly outcome: SearchOutcome;
      readonly hitRepetition: boolean;
      readonly crossDepth: boolean;
    }
  | {
      readonly hit: false;
    };

/**
 * メモ化付き内部探索ノードの戻り値。
 * - `outcome`: 通常の `SearchOutcome`（現在の残ノード予算を含む）
 * - `hitRepetition`: 部分木内で連続王手の千日手判定（または履歴依存キャッシュ参照）に依存したか
 * - `cache`: 探索中に追加・更新された最新の置換表
 */
export type MemoNodeResult = {
  readonly outcome: SearchOutcome;
  readonly hitRepetition: boolean;
  readonly cache: TranspositionTable;
};

/**
 * ルート直下玉方ノードの戻り値（`variations: true` 時の変化手順付き）。
 */
export type MemoRootDefendOutcome =
  | (MateSearchOutcome & { readonly variations: readonly DefenseVariation[] })
  | Exclude<SearchOutcome, MateSearchOutcome>;

export type MemoRootDefendResult = {
  readonly outcome: MemoRootDefendOutcome;
  readonly hitRepetition: boolean;
  readonly cache: TranspositionTable;
};

/**
 * メモ化付きルート探索の確定詰み結果。
 */
export type MemoRootMateOutcome = {
  readonly kind: "mate";
  readonly length: number;
  readonly line: readonly Move[];
  readonly firstMoves: readonly Move[];
  readonly solutions: readonly SolutionEntry[];
  readonly variations: readonly DefenseVariation[];
  readonly remainingBudget: NodeBudget;
  readonly remainingAttackerHand: Hand;
};

export type MemoRootSearchOutcome =
  | MemoRootMateOutcome
  | Exclude<SearchOutcome, MateSearchOutcome>;

export type MemoRootResult = {
  readonly outcome: MemoRootSearchOutcome;
  readonly cache: TranspositionTable;
};

/**
 * キャッシュ計測モード用カウンタ集合（通常求解パスでは使用せずオーバーヘッドゼロを維持）。
 */
export type MemoCacheStats = {
  readonly cacheLookups: number;
  readonly cacheHits: number;
  readonly cacheMisses: number;
  readonly cacheStores: number;
  readonly crossDepthHits: number;
  readonly expandedNodes: number;
};

export type MemoInternalErrorResult<
  Reason extends InternalErrorOutcome["reason"],
  Budget extends NodeBudget,
  Cache extends TranspositionTable,
> = {
  readonly outcome: {
    readonly kind: "internal-error";
    readonly reason: Reason;
    readonly remainingBudget: Budget;
  };
  readonly hitRepetition: false;
  readonly cache: Cache;
};

export type MemoUnknownResult<
  Reason extends UnknownReason,
  Budget extends NodeBudget,
  Cache extends TranspositionTable,
  HitRep extends boolean = false,
> = {
  readonly outcome: {
    readonly kind: "unknown";
    readonly reason: Reason;
    readonly remainingBudget: Budget;
  };
  readonly hitRepetition: HitRep;
  readonly cache: Cache;
};
