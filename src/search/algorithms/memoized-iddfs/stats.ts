import type { Add, Dec, Gt, Gte, Inc, IsPositive, Lt, Lte, Sub } from "../../../core/arithmetic";
import type { Or } from "../../../core/boolean";
import type { TotalHandCount } from "../../../position/hand";
import type { Opponent } from "../../../position/piece";
import type { Move, Position } from "../../../position/position";
import type { ApplyMoveUnchecked } from "../../../rules/apply";
import type { IsInCheckUnchecked } from "../../../rules/check";
import type {
  IsPerpetualCheckRepetitionUnchecked,
  PositionHistory,
} from "../../../rules/repetition";
import type { GenerateAttackMovesTupleUnchecked } from "../../../tsume/attack-moves";
import type {
  EffectiveDefenseMovesForRulesUnchecked,
  EvaluateCheckmateInCheckUnchecked,
} from "../../../tsume/mate";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
  ZeroBudget,
} from "../../budget";
import type { OrderAttackMoves, OrderDefenseMoves } from "../../ordering";
import type {
  InternalErrorOutcome,
  MateSearchOutcome,
  SearchOutcome,
  SearchRulesMode,
  UnknownReason,
} from "../../types";
import type { LookupCache, PutCacheEntry } from "./cache";
import type {
  ExtendHistoryKey,
  GlobalCacheKey,
  PositionKey,
  ScopedCacheKey,
} from "./position-key";
import type {
  CachedMatePayload,
  EmptyCache,
  MemoCacheStats,
  TranspositionTable,
} from "./types";

/**
 * キャッシュ計測モード専用の統計カウンタ付き Memoized IDDFS（`src/index.ts` 非公開）。
 * 通常の `Solve` / `RunMemoizedIDDFS` 経路には一切のカウンタ加算コストを持ち込まず、
 * 同一キャッシュ戦略（Strategy C）での実測キャッシュ指標を取得するために独立分離している。
 */
export type ZeroCacheStats = {
  readonly cacheLookups: 0;
  readonly cacheHits: 0;
  readonly cacheMisses: 0;
  readonly cacheStores: 0;
  readonly crossDepthHits: 0;
  readonly expandedNodes: 0;
};

type IncLookupHit<S extends MemoCacheStats, CrossDepth extends boolean> = {
  readonly cacheLookups: Inc<S["cacheLookups"]>;
  readonly cacheHits: Inc<S["cacheHits"]>;
  readonly cacheMisses: S["cacheMisses"];
  readonly cacheStores: S["cacheStores"];
  readonly crossDepthHits: [CrossDepth] extends [true]
    ? Inc<S["crossDepthHits"]>
    : S["crossDepthHits"];
  readonly expandedNodes: S["expandedNodes"];
};

type IncLookupMiss<S extends MemoCacheStats> = {
  readonly cacheLookups: Inc<S["cacheLookups"]>;
  readonly cacheHits: S["cacheHits"];
  readonly cacheMisses: Inc<S["cacheMisses"]>;
  readonly cacheStores: S["cacheStores"];
  readonly crossDepthHits: S["crossDepthHits"];
  readonly expandedNodes: S["expandedNodes"];
};

type IncExpanded<S extends MemoCacheStats> = {
  readonly cacheLookups: S["cacheLookups"];
  readonly cacheHits: S["cacheHits"];
  readonly cacheMisses: S["cacheMisses"];
  readonly cacheStores: S["cacheStores"];
  readonly crossDepthHits: S["crossDepthHits"];
  readonly expandedNodes: Inc<S["expandedNodes"]>;
};

type IncStore<S extends MemoCacheStats> = {
  readonly cacheLookups: S["cacheLookups"];
  readonly cacheHits: S["cacheHits"];
  readonly cacheMisses: S["cacheMisses"];
  readonly cacheStores: Inc<S["cacheStores"]>;
  readonly crossDepthHits: S["crossDepthHits"];
  readonly expandedNodes: S["expandedNodes"];
};

type StatsNodeResult = {
  readonly outcome: SearchOutcome;
  readonly hitRepetition: boolean;
  readonly cache: TranspositionTable;
  readonly stats: MemoCacheStats;
};

type StatsRootMateOutcome = {
  readonly kind: "mate";
  readonly length: number;
  readonly line: readonly Move[];
  readonly firstMoves: readonly Move[];
  readonly remainingBudget: NodeBudget;
  readonly remainingAttackerHand: Position["hands"]["b"];
};

type StatsRootSearchOutcome =
  | StatsRootMateOutcome
  | Exclude<SearchOutcome, MateSearchOutcome>;

type StatsRootResult = {
  readonly outcome: StatsRootSearchOutcome;
  readonly cache: TranspositionTable;
  readonly stats: MemoCacheStats;
};

type PickShorterMate<
  Current extends MateSearchOutcome | never,
  Candidate extends MateSearchOutcome,
> = [Current] extends [never]
  ? Candidate
  : Lt<Candidate["length"], Current["length"]> extends true
    ? Candidate
    : Current;

type PickLongerMate<
  Current extends MateSearchOutcome | never,
  Candidate extends MateSearchOutcome,
> = [Current] extends [never]
  ? Candidate
  : Gt<Candidate["length"], Current["length"]> extends true
    ? Candidate
    : Current;

type MergeUnknownReason<
  Prev extends UnknownReason | never,
  Next extends UnknownReason,
> = [Prev] extends [never]
  ? Next
  : [Prev] extends ["node-limit"]
    ? "node-limit"
    : Next;

type StoreWithStats<
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
  GKey extends string,
  HKey extends string,
  Outcome extends SearchOutcome,
  HitRep extends boolean,
> = Outcome extends InternalErrorOutcome
  ? { readonly cache: Cache; readonly stats: Stats }
  : Outcome extends { readonly kind: "unknown"; readonly reason: "node-limit" }
    ? { readonly cache: Cache; readonly stats: Stats }
    : Outcome extends { readonly kind: "no-mate" }
      ? [HitRep] extends [false]
        ? GKey extends keyof Cache
          ? { readonly cache: Cache; readonly stats: Stats }
          : {
              readonly cache: PutCacheEntry<Cache, GKey, { readonly kind: "no-mate" }>;
              readonly stats: IncStore<Stats>;
            }
        : HKey extends keyof Cache
          ? { readonly cache: Cache; readonly stats: Stats }
          : {
              readonly cache: PutCacheEntry<Cache, HKey, { readonly kind: "no-mate" }>;
              readonly stats: IncStore<Stats>;
            }
      : Outcome extends MateSearchOutcome
        ? {
            readonly kind: "mate";
            readonly length: Outcome["length"];
            readonly line: Outcome["line"];
            readonly remainingAttackerHand: Outcome["remainingAttackerHand"];
          } extends infer Entry extends CachedMatePayload
          ? [HitRep] extends [false]
            ? [Outcome["length"]] extends [0 | 1]
              ? GKey extends keyof Cache
                ? { readonly cache: Cache; readonly stats: Stats }
                : {
                    readonly cache: PutCacheEntry<Cache, GKey, Entry>;
                    readonly stats: IncStore<Stats>;
                  }
              : HKey extends keyof Cache
                ? { readonly cache: Cache; readonly stats: Stats }
                : {
                    readonly cache: PutCacheEntry<Cache, HKey, Entry>;
                    readonly stats: IncStore<Stats>;
                  }
            : HKey extends keyof Cache
              ? { readonly cache: Cache; readonly stats: Stats }
              : {
                  readonly cache: PutCacheEntry<Cache, HKey, Entry>;
                  readonly stats: IncStore<Stats>;
                }
          : { readonly cache: Cache; readonly stats: Stats }
        : { readonly cache: Cache; readonly stats: Stats };

type FinishStatsAttackNode<
  GKey extends string,
  HKey extends string,
  Res extends StatsNodeResult,
> = StoreWithStats<
  Res["cache"],
  Res["stats"],
  GKey,
  HKey,
  Res["outcome"],
  Res["hitRepetition"]
> extends infer Stored extends {
  readonly cache: TranspositionTable;
  readonly stats: MemoCacheStats;
}
  ? {
      readonly outcome: Res["outcome"];
      readonly hitRepetition: Res["hitRepetition"];
      readonly cache: Stored["cache"];
      readonly stats: Stored["stats"];
    }
  : Res;

type StatsAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Moves extends readonly Move[],
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
  BestMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
  HitRepAcc extends boolean = false,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: false;
          readonly cache: Cache;
          readonly stats: Stats;
        }
      : StatsDefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            HistoryKey,
            Cache,
            Stats
          > extends infer ChildRes extends StatsNodeResult
        ? ChildRes["outcome"] extends infer Res extends SearchOutcome
          ? Res extends InternalErrorOutcome
            ? {
                readonly outcome: Res;
                readonly hitRepetition: false;
                readonly cache: ChildRes["cache"];
                readonly stats: ChildRes["stats"];
              }
            : Res extends MateSearchOutcome
              ? {
                  readonly kind: "mate";
                  readonly length: Inc<Res["length"]>;
                  readonly line: readonly [M, ...Res["line"]];
                  readonly remainingBudget: Res["remainingBudget"];
                  readonly remainingAttackerHand: Res["remainingAttackerHand"];
                } extends infer Cand extends MateSearchOutcome
                ? [Cand["length"]] extends [1]
                  ? {
                      readonly outcome: Cand;
                      readonly hitRepetition: false;
                      readonly cache: ChildRes["cache"];
                      readonly stats: ChildRes["stats"];
                    }
                  : PickShorterMate<BestMate, Cand> extends infer NextBest extends MateSearchOutcome
                    ? Sub<NextBest["length"], 2> extends infer TighterPly extends number
                      ? [TighterPly] extends [never]
                        ? {
                            readonly outcome: NextBest;
                            readonly hitRepetition: Or<
                              HitRepAcc,
                              ChildRes["hitRepetition"]
                            >;
                            readonly cache: ChildRes["cache"];
                            readonly stats: ChildRes["stats"];
                          }
                        : StatsAttackLoop<
                            Pos,
                            TighterPly,
                            Res["remainingBudget"],
                            Rules,
                            History,
                            HistoryKey,
                            Rest,
                            ChildRes["cache"],
                            ChildRes["stats"],
                            NextBest,
                            UnknownAcc,
                            Or<HitRepAcc, ChildRes["hitRepetition"]>
                          >
                      : {
                          readonly outcome: NextBest;
                          readonly hitRepetition: Or<
                            HitRepAcc,
                            ChildRes["hitRepetition"]
                          >;
                          readonly cache: ChildRes["cache"];
                          readonly stats: ChildRes["stats"];
                        }
                    : never
                : never
              : Res extends {
                    readonly kind: "unknown";
                    readonly reason: infer Reason extends UnknownReason;
                  }
                ? [Reason] extends ["node-limit"]
                  ? {
                      readonly outcome: {
                        readonly kind: "unknown";
                        readonly reason: "node-limit";
                        readonly remainingBudget: ZeroBudget;
                      };
                      readonly hitRepetition: false;
                      readonly cache: ChildRes["cache"];
                      readonly stats: ChildRes["stats"];
                    }
                  : StatsAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      HistoryKey,
                      Rest,
                      ChildRes["cache"],
                      ChildRes["stats"],
                      BestMate,
                      MergeUnknownReason<UnknownAcc, Reason>,
                      Or<HitRepAcc, ChildRes["hitRepetition"]>
                    >
                : Res extends { readonly kind: "no-mate" }
                  ? StatsAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      HistoryKey,
                      Rest,
                      ChildRes["cache"],
                      ChildRes["stats"],
                      BestMate,
                      UnknownAcc,
                      Or<HitRepAcc, ChildRes["hitRepetition"]>
                    >
                  : never
          : never
        : never
    : never
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
          readonly stats: Stats;
        }
      : {
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: UnknownAcc;
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
          readonly stats: Stats;
        }
    : {
        readonly outcome: {
          readonly kind: "mate";
          readonly length: BestMate["length"];
          readonly line: BestMate["line"];
          readonly remainingBudget: Budget;
          readonly remainingAttackerHand: BestMate["remainingAttackerHand"];
        };
        readonly hitRepetition: HitRepAcc;
        readonly cache: Cache;
        readonly stats: Stats;
      };

type ExpandStatsAttackNode<
  Pos extends Position,
  PosKey extends string,
  GKey extends string,
  HKey extends string,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
      readonly stats: Stats;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? IncExpanded<Stats> extends infer NextStats extends MemoCacheStats
      ? GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends readonly Move[]
        ? [RawMoves] extends [never]
          ? {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              };
              readonly hitRepetition: false;
              readonly cache: Cache;
              readonly stats: NextStats;
            }
          : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
            ? [Moves] extends [readonly []]
              ? FinishStatsAttackNode<
                  GKey,
                  HKey,
                  {
                    readonly outcome: {
                      readonly kind: "no-mate";
                      readonly remainingBudget: NextBudget;
                    };
                    readonly hitRepetition: false;
                    readonly cache: Cache;
                    readonly stats: NextStats;
                  }
                >
              : StatsAttackLoop<
                    Pos,
                    RemainingPly,
                    NextBudget,
                    Rules,
                    readonly [Pos, ...History],
                    ExtendHistoryKey<HistoryKey, PosKey>,
                    Moves,
                    Cache,
                    NextStats
                  > extends infer EvalRes extends StatsNodeResult
                ? FinishStatsAttackNode<GKey, HKey, EvalRes>
                : never
            : never
        : never
      : never
    : never;

type StatsAttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
> = IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
  ? {
      readonly outcome: {
        readonly kind: "no-mate";
        readonly remainingBudget: Budget;
      };
      readonly hitRepetition: true;
      readonly cache: Cache;
      readonly stats: Stats;
    }
  : PositionKey<Pos, Rules> extends infer PosKey extends string
    ? GlobalCacheKey<PosKey> extends infer GKey extends string
      ? ScopedCacheKey<HistoryKey, PosKey> extends infer HKey extends string
        ? LookupCache<Cache, GKey, HKey, RemainingPly, Budget> extends infer Hit
          ? Hit extends {
              readonly hit: true;
              readonly outcome: infer HitOutcome extends SearchOutcome;
              readonly hitRepetition: infer HitRep extends boolean;
              readonly crossDepth: infer Cross extends boolean;
            }
            ? {
                readonly outcome: HitOutcome;
                readonly hitRepetition: HitRep;
                readonly cache: Cache;
                readonly stats: IncLookupHit<Stats, Cross>;
              }
            : ExpandStatsAttackNode<
                Pos,
                PosKey,
                GKey,
                HKey,
                RemainingPly,
                Budget,
                Rules,
                History,
                HistoryKey,
                Cache,
                IncLookupMiss<Stats>
              >
          : never
        : never
      : never
    : never;

type StatsDefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Replies extends readonly Move[],
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
  WorstMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
  HitRepAcc extends boolean = false,
> = Replies extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? StatsAttackNode<
          NextPos,
          Dec<RemainingPly>,
          Budget,
          Rules,
          History,
          HistoryKey,
          Cache,
          Stats
        > extends infer ChildRes extends StatsNodeResult
      ? ChildRes["outcome"] extends infer Res extends SearchOutcome
        ? Res extends InternalErrorOutcome
          ? {
              readonly outcome: Res;
              readonly hitRepetition: false;
              readonly cache: ChildRes["cache"];
              readonly stats: ChildRes["stats"];
            }
          : Res extends { readonly kind: "no-mate" }
            ? {
                readonly outcome: {
                  readonly kind: "no-mate";
                  readonly remainingBudget: Res["remainingBudget"];
                };
                readonly hitRepetition: ChildRes["hitRepetition"];
                readonly cache: ChildRes["cache"];
                readonly stats: ChildRes["stats"];
              }
            : Res extends {
                  readonly kind: "unknown";
                  readonly reason: infer Reason extends UnknownReason;
                }
              ? [Reason] extends ["node-limit"]
                ? {
                    readonly outcome: {
                      readonly kind: "unknown";
                      readonly reason: "node-limit";
                      readonly remainingBudget: ZeroBudget;
                    };
                    readonly hitRepetition: false;
                    readonly cache: ChildRes["cache"];
                    readonly stats: ChildRes["stats"];
                  }
                : StatsDefendLoop<
                    Pos,
                    RemainingPly,
                    Res["remainingBudget"],
                    Rules,
                    History,
                    HistoryKey,
                    Rest,
                    ChildRes["cache"],
                    ChildRes["stats"],
                    WorstMate,
                    MergeUnknownReason<UnknownAcc, Reason>,
                    Or<HitRepAcc, ChildRes["hitRepetition"]>
                  >
              : Res extends MateSearchOutcome
                ? {
                    readonly kind: "mate";
                    readonly length: Inc<Res["length"]>;
                    readonly line: readonly [M, ...Res["line"]];
                    readonly remainingBudget: Res["remainingBudget"];
                    readonly remainingAttackerHand: Res["remainingAttackerHand"];
                  } extends infer Cand extends MateSearchOutcome
                  ? StatsDefendLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      HistoryKey,
                      Rest,
                      ChildRes["cache"],
                      ChildRes["stats"],
                      PickLongerMate<WorstMate, Cand>,
                      UnknownAcc,
                      Or<HitRepAcc, ChildRes["hitRepetition"]>
                    >
                  : never
                : never
        : never
      : never
    : never
  : [UnknownAcc] extends [never]
    ? [WorstMate] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
          readonly stats: Stats;
        }
      : {
          readonly outcome: {
            readonly kind: "mate";
            readonly length: WorstMate["length"];
            readonly line: WorstMate["line"];
            readonly remainingBudget: Budget;
            readonly remainingAttackerHand: WorstMate["remainingAttackerHand"];
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
          readonly stats: Stats;
        }
    : {
        readonly outcome: {
          readonly kind: "unknown";
          readonly reason: UnknownAcc;
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: HitRepAcc;
        readonly cache: Cache;
        readonly stats: Stats;
      };

type StatsDefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
> = IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
  ? {
      readonly outcome: {
        readonly kind: "no-mate";
        readonly remainingBudget: Budget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
      readonly stats: Stats;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly outcome: {
          readonly kind: "unknown";
          readonly reason: "node-limit";
          readonly remainingBudget: ZeroBudget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
        readonly stats: Stats;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? IncExpanded<Stats> extends infer NextStats extends MemoCacheStats
        ? [RemainingPly] extends [0]
          ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
            ? LeafOutcome extends { status: "checkmate" }
              ? {
                  readonly outcome: {
                    readonly kind: "mate";
                    readonly length: 0;
                    readonly line: readonly [];
                    readonly remainingBudget: NextBudget;
                    readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                  };
                  readonly hitRepetition: false;
                  readonly cache: Cache;
                  readonly stats: NextStats;
                }
              : {
                  readonly outcome: {
                    readonly kind: "unknown";
                    readonly reason: "depth-limit";
                    readonly remainingBudget: NextBudget;
                  };
                  readonly hitRepetition: false;
                  readonly cache: Cache;
                  readonly stats: NextStats;
                }
            : never
          : EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends readonly Move[]
            ? OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
              ? [Replies] extends [readonly []]
                ? {
                    readonly outcome: {
                      readonly kind: "mate";
                      readonly length: 0;
                      readonly line: readonly [];
                      readonly remainingBudget: NextBudget;
                      readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                    };
                    readonly hitRepetition: false;
                    readonly cache: Cache;
                    readonly stats: NextStats;
                  }
                : StatsDefendLoop<
                    Pos,
                    RemainingPly,
                    NextBudget,
                    Rules,
                    History,
                    HistoryKey,
                    Replies,
                    Cache,
                    NextStats
                  >
              : never
            : never
        : never
      : never;

type StatsRootAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Moves extends readonly Move[],
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
  BestMate extends MateSearchOutcome | never = never,
  FirstMoves extends readonly Move[] = readonly [],
  UnknownAcc extends UnknownReason | never = never,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? StatsDefendNode<
          NextPos,
          Dec<RemainingPly>,
          Budget,
          Rules,
          History,
          HistoryKey,
          Cache,
          Stats
        > extends infer ChildRes extends StatsNodeResult
      ? ChildRes["outcome"] extends infer Res extends SearchOutcome
        ? Res extends InternalErrorOutcome
          ? {
              readonly outcome: Res;
              readonly cache: ChildRes["cache"];
              readonly stats: ChildRes["stats"];
            }
          : Res extends MateSearchOutcome
            ? {
                readonly kind: "mate";
                readonly length: Inc<Res["length"]>;
                readonly line: readonly [M, ...Res["line"]];
                readonly remainingBudget: Res["remainingBudget"];
                readonly remainingAttackerHand: Res["remainingAttackerHand"];
              } extends infer Cand extends MateSearchOutcome
              ? [BestMate] extends [never]
                ? StatsRootAttackLoop<
                    Pos,
                    Cand["length"],
                    Res["remainingBudget"],
                    Rules,
                    History,
                    HistoryKey,
                    Rest,
                    ChildRes["cache"],
                    ChildRes["stats"],
                    Cand,
                    readonly [M],
                    UnknownAcc
                  >
                : Lt<Cand["length"], BestMate["length"]> extends true
                  ? StatsRootAttackLoop<
                      Pos,
                      Cand["length"],
                      Res["remainingBudget"],
                      Rules,
                      History,
                      HistoryKey,
                      Rest,
                      ChildRes["cache"],
                      ChildRes["stats"],
                      Cand,
                      readonly [M],
                      UnknownAcc
                    >
                  : [Cand["length"]] extends [BestMate["length"]]
                    ? StatsRootAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        ChildRes["stats"],
                        BestMate,
                        readonly [...FirstMoves, M],
                        UnknownAcc
                      >
                    : StatsRootAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        ChildRes["stats"],
                        BestMate,
                        FirstMoves,
                        UnknownAcc
                      >
              : never
            : Res extends {
                  readonly kind: "unknown";
                  readonly reason: infer Reason extends UnknownReason;
                }
              ? [Reason] extends ["node-limit"]
                ? {
                    readonly outcome: {
                      readonly kind: "unknown";
                      readonly reason: "node-limit";
                      readonly remainingBudget: ZeroBudget;
                    };
                    readonly cache: ChildRes["cache"];
                    readonly stats: ChildRes["stats"];
                  }
                : StatsRootAttackLoop<
                    Pos,
                    RemainingPly,
                    Res["remainingBudget"],
                    Rules,
                    History,
                    HistoryKey,
                    Rest,
                    ChildRes["cache"],
                    ChildRes["stats"],
                    BestMate,
                    FirstMoves,
                    MergeUnknownReason<UnknownAcc, Reason>
                  >
              : Res extends { readonly kind: "no-mate" }
                ? StatsRootAttackLoop<
                    Pos,
                    RemainingPly,
                    Res["remainingBudget"],
                    Rules,
                    History,
                    HistoryKey,
                    Rest,
                    ChildRes["cache"],
                    ChildRes["stats"],
                    BestMate,
                    FirstMoves,
                    UnknownAcc
                  >
                : never
        : never
      : never
    : never
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly cache: Cache;
          readonly stats: Stats;
        }
      : {
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: UnknownAcc;
            readonly remainingBudget: Budget;
          };
          readonly cache: Cache;
          readonly stats: Stats;
        }
    : {
        readonly outcome: {
          readonly kind: "mate";
          readonly length: BestMate["length"];
          readonly line: BestMate["line"];
          readonly firstMoves: FirstMoves;
          readonly remainingBudget: Budget;
          readonly remainingAttackerHand: BestMate["remainingAttackerHand"];
        };
        readonly cache: Cache;
        readonly stats: Stats;
      };

type StatsSearchAtDepth<
  Pos extends Position,
  Depth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootKey extends string,
  RootMoves extends readonly Move[],
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly cache: Cache;
      readonly stats: Stats;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? IncExpanded<Stats> extends infer NextStats extends MemoCacheStats
      ? [RootMoves] extends [readonly []]
        ? {
            readonly outcome: {
              readonly kind: "no-mate";
              readonly remainingBudget: NextBudget;
            };
            readonly cache: Cache;
            readonly stats: NextStats;
          }
        : StatsRootAttackLoop<
            Pos,
            Depth,
            NextBudget,
            Rules,
            readonly [Pos],
            RootKey,
            RootMoves,
            Cache,
            NextStats
          >
      : never
    : never;

type StatsIDDFSLoop<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootKey extends string,
  RootMoves extends readonly Move[],
  CurrentDepth extends number,
  Cache extends TranspositionTable,
  Stats extends MemoCacheStats,
> = Lte<CurrentDepth, MaxDepth> extends true
  ? StatsSearchAtDepth<
      Pos,
      CurrentDepth,
      Budget,
      Rules,
      RootKey,
      RootMoves,
      Cache,
      Stats
    > extends infer StepRes extends StatsRootResult
    ? StepRes["outcome"] extends infer Res extends StatsRootSearchOutcome
      ? Res extends StatsRootMateOutcome
        ? {
            readonly status: "solved";
            readonly mateIn: Res["length"];
            readonly firstMovesCount: Res["firstMoves"]["length"];
            readonly hasExtraPieces: IsPositive<
              TotalHandCount<Res["remainingAttackerHand"]>
            >;
            readonly hasMultipleShortestFirstMoves: Gte<
              Res["firstMoves"]["length"],
              2
            >;
            readonly stats: StepRes["stats"] & {
              readonly maxCacheEntries: StepRes["stats"]["cacheStores"];
            };
          }
        : Res extends { readonly kind: "no-mate" }
          ? {
              readonly status: "no-mate";
              readonly stats: StepRes["stats"] & {
                readonly maxCacheEntries: StepRes["stats"]["cacheStores"];
              };
            }
          : Res extends {
                readonly kind: "unknown";
                readonly reason: "node-limit";
              }
            ? {
                readonly status: "node-limit";
                readonly stats: StepRes["stats"] & {
                  readonly maxCacheEntries: StepRes["stats"]["cacheStores"];
                };
              }
            : Res extends {
                  readonly kind: "unknown";
                  readonly reason: "depth-limit";
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                }
              ? Add<CurrentDepth, 2> extends infer NextDepth extends number
                ? StatsIDDFSLoop<
                    Pos,
                    MaxDepth,
                    NextBudget,
                    Rules,
                    RootKey,
                    RootMoves,
                    NextDepth,
                    StepRes["cache"],
                    StepRes["stats"]
                  >
                : never
              : {
                  readonly status: "internal-error";
                  readonly stats: StepRes["stats"] & {
                    readonly maxCacheEntries: StepRes["stats"]["cacheStores"];
                  };
                }
      : never
    : never
  : {
      readonly status: "depth-limit";
      readonly stats: Stats & { readonly maxCacheEntries: Stats["cacheStores"] };
    };

/**
 * キャッシュ指標計測専用の Memoized IDDFS 実行エントリポイント。
 * 通常の `RunMemoizedIDDFS` とは完全に分離されており、通常探索へ計測オーバーヘッドを一切与えない。
 * Strategy C は削除・エビクションを行わないため、`maxCacheEntries === cacheStores` が厳密に成り立つ。
 */
export type RunMemoizedIDDFSWithStats<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
> = Lte<1, MaxDepth> extends false
  ? {
      readonly status: "depth-limit";
      readonly stats: ZeroCacheStats & { readonly maxCacheEntries: 0 };
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly status: "node-limit";
        readonly stats: ZeroCacheStats & { readonly maxCacheEntries: 0 };
      }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends readonly Move[]
      ? OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
        ? PositionKey<Pos, Rules> extends infer RootKey extends string
          ? StatsIDDFSLoop<
              Pos,
              MaxDepth,
              Budget,
              Rules,
              RootKey,
              Moves,
              1,
              EmptyCache,
              ZeroCacheStats
            >
          : never
        : never
      : never;
