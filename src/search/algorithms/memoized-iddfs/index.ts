/**
 * キャッシュ・置換表付き反復深化 AND/OR 探索（`"memoized-iddfs"`）のアルゴリズムモジュールエントリポイント。
 */
export type {
  HandleMemoDepthResult,
  MemoIterativeDeepening,
  MemoIterativeDeepening as RunMemoizedIDDFS,
} from "./iterative-deepening";

export type {
  DispatchMemoAttackMoves,
  DispatchMemoDefenseMoves,
  MemoAttackLoop,
  MemoAttackNode,
  MemoDefendLoop,
  MemoDefendNode,
  MemoRootAttackLoop,
  MemoRootDefendLoop,
  MemoSearchAtDepth,
} from "./and-or";

export type { LookupCache, OverwriteCacheEntry, PutCacheEntry, StoreCache } from "./cache";

export type { RunMemoizedIDDFSWithStats, ZeroCacheStats } from "./stats";

export type {
  BoardKey,
  ExtendHistoryKey,
  GlobalCacheKey,
  HandKey,
  HandsKey,
  PositionKey,
  ScopedCacheKey,
} from "./position-key";

export type {
  CachedDepthLimitPayload,
  CachedMatePayload,
  CachedNoMatePayload,
  CacheEntry,
  CacheLookupResult,
  EmptyCache,
  MemoCacheStats,
  MemoNodeResult,
  MemoRootDefendOutcome,
  MemoRootDefendResult,
  MemoRootMateOutcome,
  MemoRootResult,
  MemoRootSearchOutcome,
  TranspositionTable,
} from "./types";
