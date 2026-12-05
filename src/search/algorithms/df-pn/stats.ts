import type { Add, Dec, Gt, Inc, Max, Sub } from "../../../core/arithmetic";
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
} from "../../budget";
import type { OrderAttackMoves, OrderDefenseMoves } from "../../ordering";
import type {
  AlgorithmSearchResult,
  InternalErrorReason,
  SearchRulesMode,
} from "../../types";
import type {
  ExtendPathKey,
  LookupDfPnCache,
  ShouldCacheAtPly,
  StoreDfPnCache,
  StoreDfPnCacheAtChildRem,
} from "./cache";
import type {
  ExtractDfPnRootMateOutcome,
  HandleDfPnRootOutcome,
} from "./extract-result";
import type { DefaultDfPnCacheStrategy } from "./index";
import type { NormalizeDfPnOddMaxDepth } from "./iterative-deepening";
import type { PNLt } from "./proof-number";
import type { InitFreshChildren } from "./search";
import type { InspectANDChildren, InspectORChildren } from "./selection";
import type {
  ComputeANDChildThDN,
  ComputeANDChildThPN,
  ComputeORChildThDN,
  ComputeORChildThPN,
  IsThresholdExceeded,
} from "./thresholds";
import type {
  DfPnCache,
  DfPnCacheEntry,
  DfPnCacheStrategy,
  DfPnChildEntry,
  DfPnORMateWitness,
  DfPnProvedANDWitness,
  DfPnRootSearchOutcome,
  DfPnStats,
  EmptyDfPnCache,
  PNInf,
  ProofNumber,
} from "./types";

type RevDigitsToDecimalString<
  B extends NodeBudget,
  Acc extends string = "",
> = B extends readonly [
  infer Head extends string,
  ...infer Tail extends NodeBudget,
]
  ? RevDigitsToDecimalString<Tail, `${Head}${Acc}`>
  : Acc extends ""
    ? "0"
    : Acc;

type BudgetToNumber<B extends NodeBudget> =
  RevDigitsToDecimalString<B> extends `${infer N extends number}` ? N : 0;

type DfPnStatsAcc = {
  readonly newExpansions: number;
  readonly reExpansions: number;
  readonly thresholdCutoffs: number;
  readonly pnUpdates: number;
  readonly cacheLookups: number;
  readonly cacheHits: number;
  readonly cacheMisses: number;
  readonly maxCacheEntries: number;
  readonly maxPathLength: number;
  readonly iterations: number;
};

type EmptyDfPnStatsAcc = {
  readonly newExpansions: 0;
  readonly reExpansions: 0;
  readonly thresholdCutoffs: 0;
  readonly pnUpdates: 0;
  readonly cacheLookups: 0;
  readonly cacheHits: 0;
  readonly cacheMisses: 0;
  readonly maxCacheEntries: 0;
  readonly maxPathLength: 0;
  readonly iterations: 0;
};

type BumpIteration<St extends DfPnStatsAcc> =
  Inc<St["iterations"]> extends infer NextIter extends number
    ? {
        readonly newExpansions: St["newExpansions"];
        readonly reExpansions: St["reExpansions"];
        readonly thresholdCutoffs: St["thresholdCutoffs"];
        readonly pnUpdates: St["pnUpdates"];
        readonly cacheLookups: St["cacheLookups"];
        readonly cacheHits: St["cacheHits"];
        readonly cacheMisses: St["cacheMisses"];
        readonly maxCacheEntries: St["maxCacheEntries"];
        readonly maxPathLength: St["maxPathLength"];
        readonly iterations: NextIter;
      }
    : never;

type RecordVisit<
  St extends DfPnStatsAcc,
  IsRevisit extends boolean,
  PathDepth extends number,
> = Max<St["maxPathLength"], PathDepth> extends infer NextMaxPath extends number
  ? IsRevisit extends true
    ? Inc<St["reExpansions"]> extends infer NextRe extends number
      ? {
          readonly newExpansions: St["newExpansions"];
          readonly reExpansions: NextRe;
          readonly thresholdCutoffs: St["thresholdCutoffs"];
          readonly pnUpdates: St["pnUpdates"];
          readonly cacheLookups: St["cacheLookups"];
          readonly cacheHits: St["cacheHits"];
          readonly cacheMisses: St["cacheMisses"];
          readonly maxCacheEntries: St["maxCacheEntries"];
          readonly maxPathLength: NextMaxPath;
          readonly iterations: St["iterations"];
        }
      : never
    : Inc<St["newExpansions"]> extends infer NextNew extends number
      ? {
          readonly newExpansions: NextNew;
          readonly reExpansions: St["reExpansions"];
          readonly thresholdCutoffs: St["thresholdCutoffs"];
          readonly pnUpdates: St["pnUpdates"];
          readonly cacheLookups: St["cacheLookups"];
          readonly cacheHits: St["cacheHits"];
          readonly cacheMisses: St["cacheMisses"];
          readonly maxCacheEntries: St["maxCacheEntries"];
          readonly maxPathLength: NextMaxPath;
          readonly iterations: St["iterations"];
        }
      : never
  : never;

type RecordCutoff<
  St extends DfPnStatsAcc,
  CacheLen extends number,
> = Inc<St["thresholdCutoffs"]> extends infer NextCut extends number
  ? Max<St["maxCacheEntries"], CacheLen> extends infer NextMaxC extends number
    ? {
        readonly newExpansions: St["newExpansions"];
        readonly reExpansions: St["reExpansions"];
        readonly thresholdCutoffs: NextCut;
        readonly pnUpdates: St["pnUpdates"];
        readonly cacheLookups: St["cacheLookups"];
        readonly cacheHits: St["cacheHits"];
        readonly cacheMisses: St["cacheMisses"];
        readonly maxCacheEntries: NextMaxC;
        readonly maxPathLength: St["maxPathLength"];
        readonly iterations: St["iterations"];
      }
    : never
  : never;

type RecordCacheSize<
  St extends DfPnStatsAcc,
  CacheLen extends number,
> = Max<St["maxCacheEntries"], CacheLen> extends infer NextMaxC extends number
  ? {
      readonly newExpansions: St["newExpansions"];
      readonly reExpansions: St["reExpansions"];
      readonly thresholdCutoffs: St["thresholdCutoffs"];
      readonly pnUpdates: St["pnUpdates"];
      readonly cacheLookups: St["cacheLookups"];
      readonly cacheHits: St["cacheHits"];
      readonly cacheMisses: St["cacheMisses"];
      readonly maxCacheEntries: NextMaxC;
      readonly maxPathLength: St["maxPathLength"];
      readonly iterations: St["iterations"];
    }
  : never;

type RecordPNUpdate<St extends DfPnStatsAcc> =
  Inc<St["pnUpdates"]> extends infer NextUpd extends number
    ? {
        readonly newExpansions: St["newExpansions"];
        readonly reExpansions: St["reExpansions"];
        readonly thresholdCutoffs: St["thresholdCutoffs"];
        readonly pnUpdates: NextUpd;
        readonly cacheLookups: St["cacheLookups"];
        readonly cacheHits: St["cacheHits"];
        readonly cacheMisses: St["cacheMisses"];
        readonly maxCacheEntries: St["maxCacheEntries"];
        readonly maxPathLength: St["maxPathLength"];
        readonly iterations: St["iterations"];
      }
    : never;

type RecordCacheLookup<
  St extends DfPnStatsAcc,
  IsHit extends boolean,
> = Inc<St["cacheLookups"]> extends infer NextLookups extends number
  ? IsHit extends true
    ? Inc<St["cacheHits"]> extends infer NextHits extends number
      ? {
          readonly newExpansions: St["newExpansions"];
          readonly reExpansions: St["reExpansions"];
          readonly thresholdCutoffs: St["thresholdCutoffs"];
          readonly pnUpdates: St["pnUpdates"];
          readonly cacheLookups: NextLookups;
          readonly cacheHits: NextHits;
          readonly cacheMisses: St["cacheMisses"];
          readonly maxCacheEntries: St["maxCacheEntries"];
          readonly maxPathLength: St["maxPathLength"];
          readonly iterations: St["iterations"];
        }
      : never
    : Inc<St["cacheMisses"]> extends infer NextMisses extends number
      ? {
          readonly newExpansions: St["newExpansions"];
          readonly reExpansions: St["reExpansions"];
          readonly thresholdCutoffs: St["thresholdCutoffs"];
          readonly pnUpdates: St["pnUpdates"];
          readonly cacheLookups: NextLookups;
          readonly cacheHits: St["cacheHits"];
          readonly cacheMisses: NextMisses;
          readonly maxCacheEntries: St["maxCacheEntries"];
          readonly maxPathLength: St["maxPathLength"];
          readonly iterations: St["iterations"];
        }
      : never
  : never;

type InitChildrenWithCacheStats<
  Moves extends readonly Move[],
  ParentPath extends string,
  Cache extends DfPnCache,
  St extends DfPnStatsAcc,
  Acc extends readonly DfPnChildEntry[] = readonly [],
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ExtendPathKey<ParentPath, M> extends infer ChildKey extends string
    ? LookupDfPnCache<Cache, ChildKey> extends infer Hit
      ? Hit extends {
          readonly hit: true;
          readonly entry: infer E extends DfPnCacheEntry;
        }
        ? RecordCacheLookup<St, true> extends infer NSt extends DfPnStatsAcc
          ? E extends {
              readonly status: "mate";
              readonly witness: infer W extends
                | DfPnProvedANDWitness
                | DfPnORMateWitness;
            }
            ? InitChildrenWithCacheStats<
                Rest,
                ParentPath,
                Cache,
                NSt,
                readonly [
                  ...Acc,
                  {
                    readonly move: M;
                    readonly status: "mate";
                    readonly pn: 0;
                    readonly dn: PNInf;
                    readonly witness: W;
                  },
                ]
              >
            : E extends {
                  readonly status: infer S extends
                    | "open"
                    | "open-dl"
                    | "no-mate"
                    | "depth-limit";
                  readonly pn: infer PN extends ProofNumber;
                  readonly dn: infer DN extends ProofNumber;
                }
              ? InitChildrenWithCacheStats<
                  Rest,
                  ParentPath,
                  Cache,
                  NSt,
                  readonly [
                    ...Acc,
                    {
                      readonly move: M;
                      readonly status: S;
                      readonly pn: PN;
                      readonly dn: DN;
                    },
                  ]
                >
              : never
          : never
        : RecordCacheLookup<St, false> extends infer NSt extends DfPnStatsAcc
          ? InitChildrenWithCacheStats<
              Rest,
              ParentPath,
              Cache,
              NSt,
              readonly [
                ...Acc,
                {
                  readonly move: M;
                  readonly status: "open";
                  readonly pn: 1;
                  readonly dn: 1;
                },
              ]
            >
          : never
      : never
    : never
  : { readonly children: Acc; readonly stats: St };

type InitChildrenStats<
  Moves extends readonly Move[],
  ParentPath extends string,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  ChildRemPly extends number,
  St extends DfPnStatsAcc,
> = [Cache] extends [readonly []]
  ? { readonly children: InitFreshChildren<Moves>; readonly stats: St }
  : ShouldCacheAtPly<Strategy, ChildRemPly> extends true
    ? InitChildrenWithCacheStats<Moves, ParentPath, Cache, St>
    : { readonly children: InitFreshChildren<Moves>; readonly stats: St };

type CollectANDMateRepliesStats<
  Children extends readonly DfPnChildEntry[],
  Acc extends readonly DfPnORMateWitness[] = readonly [],
> = Children extends readonly [
  infer C extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? C extends {
      readonly status: "mate";
      readonly witness: infer W extends DfPnORMateWitness;
    }
    ? CollectANDMateRepliesStats<Rest, readonly [...Acc, W]>
    : never
  : Acc;

type StatsNodeOutcome =
  | {
      readonly kind: "mate";
      readonly pn: 0;
      readonly dn: PNInf;
      readonly witness: DfPnProvedANDWitness | DfPnORMateWitness;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "no-mate";
      readonly pn: PNInf;
      readonly dn: 0;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "depth-limit";
      readonly pn: PNInf;
      readonly dn: 0;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "open";
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "open-dl";
      readonly pn: PNInf;
      readonly dn: ProofNumber;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "node-limit";
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
      readonly visited: string;
      readonly stats: DfPnStatsAcc;
    };

type StatsOutcomeToChild<
  M extends Move,
  Out extends StatsNodeOutcome,
> = Out extends {
  readonly kind: "mate";
  readonly witness: infer W extends DfPnProvedANDWitness | DfPnORMateWitness;
}
  ? {
      readonly move: M;
      readonly status: "mate";
      readonly pn: 0;
      readonly dn: PNInf;
      readonly witness: W;
    }
  : Out extends {
        readonly kind: infer K extends
          | "open"
          | "open-dl"
          | "no-mate"
          | "depth-limit";
        readonly pn: infer PN extends ProofNumber;
        readonly dn: infer DN extends ProofNumber;
      }
    ? {
        readonly move: M;
        readonly status: K;
        readonly pn: PN;
        readonly dn: DN;
      }
    : never;

type DfPnORLoopStats<
  Pos extends Position,
  IncomingReply extends Move,
  ChildRemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  ChildHistory extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  PathDepth extends number,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
  Children extends readonly DfPnChildEntry[],
> = InspectORChildren<Children> extends infer Insp
  ? Insp extends { readonly status: "mate"; readonly winChild: infer W }
    ? W extends {
        readonly status: "mate";
        readonly witness: infer WinAND extends DfPnProvedANDWitness;
      }
      ? {
          readonly kind: "or-mate";
          readonly move: IncomingReply;
          readonly winChild: WinAND;
        } extends infer ORWit extends DfPnORMateWitness
        ? StoreDfPnCacheAtChildRem<
            Cache,
            PathKey,
            {
              readonly status: "mate";
              readonly pn: 0;
              readonly dn: PNInf;
              readonly witness: ORWit;
            },
            Strategy,
            ChildRemPly
          > extends infer NC extends DfPnCache
          ? {
              readonly kind: "mate";
              readonly pn: 0;
              readonly dn: PNInf;
              readonly witness: ORWit;
              readonly cache: NC;
              readonly remainingBudget: Budget;
              readonly visited: Visited;
              readonly stats: RecordCacheSize<St, NC["length"]>;
            }
          : never
        : never
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly cache: Cache;
          readonly remainingBudget: Budget;
          readonly visited: Visited;
          readonly stats: St;
        }
    : Insp extends {
          readonly status: infer CS extends "no-mate" | "depth-limit";
        }
      ? StoreDfPnCacheAtChildRem<
          Cache,
          PathKey,
          { readonly status: CS; readonly pn: PNInf; readonly dn: 0 },
          Strategy,
          ChildRemPly
        > extends infer NC extends DfPnCache
        ? {
            readonly kind: CS;
            readonly pn: PNInf;
            readonly dn: 0;
            readonly cache: NC;
            readonly remainingBudget: Budget;
            readonly visited: Visited;
            readonly stats: RecordCacheSize<St, NC["length"]>;
          }
        : never
      : Insp extends {
            readonly status: "open";
            readonly pn: infer CurPN extends ProofNumber;
            readonly dn: infer CurDN extends ProofNumber;
            readonly best: infer Best extends DfPnChildEntry;
            readonly left: infer Left extends readonly DfPnChildEntry[];
            readonly right: infer Right extends readonly DfPnChildEntry[];
            readonly secondMinPN: infer SecPN extends ProofNumber;
            readonly otherSumDN: infer OtherDN extends ProofNumber;
          }
        ? IsThresholdExceeded<CurPN, CurDN, ThPN, ThDN> extends infer Ex
          ? [Ex] extends [never]
            ? {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly cache: Cache;
                readonly remainingBudget: Budget;
                readonly visited: Visited;
                readonly stats: St;
              }
            : Ex extends true
              ? StoreDfPnCacheAtChildRem<
                  Cache,
                  PathKey,
                  {
                    readonly status: "open";
                    readonly pn: CurPN;
                    readonly dn: CurDN;
                  },
                  Strategy,
                  ChildRemPly
                > extends infer NC extends DfPnCache
                ? {
                    readonly kind: "open";
                    readonly pn: CurPN;
                    readonly dn: CurDN;
                    readonly cache: NC;
                    readonly remainingBudget: Budget;
                    readonly visited: Visited;
                    readonly stats: RecordCutoff<St, NC["length"]>;
                  }
                : never
              : ComputeORChildThPN<ThPN, SecPN> extends infer CThPN extends
                    ProofNumber
                ? ComputeORChildThDN<ThDN, OtherDN> extends infer CThDN extends
                    ProofNumber
                  ? [CThPN] extends [never]
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly cache: Cache;
                        readonly remainingBudget: Budget;
                        readonly visited: Visited;
                        readonly stats: St;
                      }
                    : [CThDN] extends [never]
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly cache: Cache;
                          readonly remainingBudget: Budget;
                          readonly visited: Visited;
                          readonly stats: St;
                        }
                      : ExtendPathKey<PathKey, Best["move"]> extends infer ChildKey extends
                            string
                        ? Inc<PathDepth> extends infer ChildDepth extends number
                          ? DfPnANDNodeStats<
                              Pos,
                              Best["move"],
                              ChildRemPly,
                              CThPN,
                              CThDN,
                              Budget,
                              Rules,
                              ChildHistory,
                              AllowOpenDL,
                              ChildKey,
                              ChildDepth,
                              Cache,
                              Strategy,
                              Visited,
                              St
                            > extends infer ChildOut extends StatsNodeOutcome
                            ? ChildOut extends {
                                readonly kind: "node-limit";
                              }
                              ? ChildOut
                              : ChildOut extends {
                                    readonly kind: "internal-error";
                                  }
                                ? ChildOut
                                : StatsOutcomeToChild<
                                      Best["move"],
                                      ChildOut
                                    > extends infer UpdatedChild extends
                                      DfPnChildEntry
                                  ? RecordPNUpdate<
                                      ChildOut["stats"]
                                    > extends infer NSt extends DfPnStatsAcc
                                    ? readonly [
                                        ...Left,
                                        UpdatedChild,
                                        ...Right,
                                      ] extends infer NextChildren extends
                                        readonly DfPnChildEntry[]
                                      ? DfPnORLoopStats<
                                          Pos,
                                          IncomingReply,
                                          ChildRemPly,
                                          ThPN,
                                          ThDN,
                                          ChildOut["remainingBudget"],
                                          Rules,
                                          ChildHistory,
                                          AllowOpenDL,
                                          PathKey,
                                          PathDepth,
                                          ChildOut["cache"],
                                          Strategy,
                                          ChildOut["visited"],
                                          NSt,
                                          NextChildren
                                        >
                                      : never
                                    : never
                                  : never
                            : never
                          : never
                        : never
                  : never
                : never
          : never
        : Insp extends {
              readonly status: "open-dl";
              readonly dn: infer CurDN extends ProofNumber;
              readonly best: infer Best extends DfPnChildEntry;
              readonly left: infer Left extends readonly DfPnChildEntry[];
              readonly right: infer Right extends readonly DfPnChildEntry[];
              readonly otherSumDN: infer OtherDN extends ProofNumber;
            }
          ? AllowOpenDL extends false
            ? StoreDfPnCacheAtChildRem<
                Cache,
                PathKey,
                {
                  readonly status: "open-dl";
                  readonly pn: PNInf;
                  readonly dn: CurDN;
                },
                Strategy,
                ChildRemPly
              > extends infer NC extends DfPnCache
              ? {
                  readonly kind: "open-dl";
                  readonly pn: PNInf;
                  readonly dn: CurDN;
                  readonly cache: NC;
                  readonly remainingBudget: Budget;
                  readonly visited: Visited;
                  readonly stats: RecordCacheSize<St, NC["length"]>;
                }
              : never
            : (ThDN extends PNInf
                  ? false
                  : PNLt<CurDN, ThDN> extends true
                    ? false
                    : true) extends true
              ? StoreDfPnCacheAtChildRem<
                  Cache,
                  PathKey,
                  {
                    readonly status: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                  },
                  Strategy,
                  ChildRemPly
                > extends infer NC extends DfPnCache
                ? {
                    readonly kind: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                    readonly cache: NC;
                    readonly remainingBudget: Budget;
                    readonly visited: Visited;
                    readonly stats: RecordCutoff<St, NC["length"]>;
                  }
                : never
              : ComputeORChildThDN<ThDN, OtherDN> extends infer CThDN extends
                    ProofNumber
                ? ExtendPathKey<PathKey, Best["move"]> extends infer ChildKey extends
                      string
                  ? Inc<PathDepth> extends infer ChildDepth extends number
                    ? DfPnANDNodeStats<
                        Pos,
                        Best["move"],
                        ChildRemPly,
                        PNInf,
                        CThDN,
                        Budget,
                        Rules,
                        ChildHistory,
                        true,
                        ChildKey,
                        ChildDepth,
                        Cache,
                        Strategy,
                        Visited,
                        St
                      > extends infer ChildOut extends StatsNodeOutcome
                      ? ChildOut extends { readonly kind: "node-limit" }
                        ? ChildOut
                        : ChildOut extends { readonly kind: "internal-error" }
                          ? ChildOut
                          : StatsOutcomeToChild<
                                Best["move"],
                                ChildOut
                              > extends infer UpdatedChild extends
                                DfPnChildEntry
                            ? RecordPNUpdate<
                                ChildOut["stats"]
                              > extends infer NSt extends DfPnStatsAcc
                              ? readonly [
                                  ...Left,
                                  UpdatedChild,
                                  ...Right,
                                ] extends infer NextChildren extends
                                  readonly DfPnChildEntry[]
                                ? DfPnORLoopStats<
                                    Pos,
                                    IncomingReply,
                                    ChildRemPly,
                                    ThPN,
                                    ThDN,
                                    ChildOut["remainingBudget"],
                                    Rules,
                                    ChildHistory,
                                    true,
                                    PathKey,
                                    PathDepth,
                                    ChildOut["cache"],
                                    Strategy,
                                    ChildOut["visited"],
                                    NSt,
                                    NextChildren
                                  >
                                : never
                              : never
                            : never
                      : never
                    : never
                  : never
                : never
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly cache: Cache;
              readonly remainingBudget: Budget;
              readonly visited: Visited;
              readonly stats: St;
            }
  : never;

type DfPnANDLoopStats<
  Pos extends Position,
  IncomingMove extends Move,
  ChildRemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  PathDepth extends number,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
  Children extends readonly DfPnChildEntry[],
> = InspectANDChildren<Children> extends infer Insp
  ? Insp extends { readonly status: "no-mate" }
    ? StoreDfPnCacheAtChildRem<
        Cache,
        PathKey,
        { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 },
        Strategy,
        ChildRemPly
      > extends infer NC extends DfPnCache
      ? {
          readonly kind: "no-mate";
          readonly pn: PNInf;
          readonly dn: 0;
          readonly cache: NC;
          readonly remainingBudget: Budget;
          readonly visited: Visited;
          readonly stats: RecordCacheSize<St, NC["length"]>;
        }
      : never
    : Insp extends { readonly status: "depth-limit" }
      ? StoreDfPnCacheAtChildRem<
          Cache,
          PathKey,
          { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 },
          Strategy,
          ChildRemPly
        > extends infer NC extends DfPnCache
        ? {
            readonly kind: "depth-limit";
            readonly pn: PNInf;
            readonly dn: 0;
            readonly cache: NC;
            readonly remainingBudget: Budget;
            readonly visited: Visited;
            readonly stats: RecordCacheSize<St, NC["length"]>;
          }
        : never
      : Insp extends { readonly status: "mate" }
        ? CollectANDMateRepliesStats<Children> extends infer Replies extends
            readonly DfPnORMateWitness[]
          ? {
              readonly kind: "and-mate";
              readonly move: IncomingMove;
              readonly replies: Replies;
            } extends infer ANDWit extends DfPnProvedANDWitness
            ? StoreDfPnCacheAtChildRem<
                Cache,
                PathKey,
                {
                  readonly status: "mate";
                  readonly pn: 0;
                  readonly dn: PNInf;
                  readonly witness: ANDWit;
                },
                Strategy,
                ChildRemPly
              > extends infer NC extends DfPnCache
              ? {
                  readonly kind: "mate";
                  readonly pn: 0;
                  readonly dn: PNInf;
                  readonly witness: ANDWit;
                  readonly cache: NC;
                  readonly remainingBudget: Budget;
                  readonly visited: Visited;
                  readonly stats: RecordCacheSize<St, NC["length"]>;
                }
              : never
            : never
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly cache: Cache;
              readonly remainingBudget: Budget;
              readonly visited: Visited;
              readonly stats: St;
            }
        : Insp extends {
              readonly status: "open";
              readonly pn: infer CurPN extends ProofNumber;
              readonly dn: infer CurDN extends ProofNumber;
              readonly best: infer Best extends DfPnChildEntry;
              readonly left: infer Left extends readonly DfPnChildEntry[];
              readonly right: infer Right extends readonly DfPnChildEntry[];
              readonly secondMinDN: infer SecDN extends ProofNumber;
              readonly otherSumPN: infer OtherPN extends ProofNumber;
            }
          ? IsThresholdExceeded<CurPN, CurDN, ThPN, ThDN> extends infer Ex
            ? [Ex] extends [never]
              ? {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly cache: Cache;
                  readonly remainingBudget: Budget;
                  readonly visited: Visited;
                  readonly stats: St;
                }
              : Ex extends true
                ? StoreDfPnCacheAtChildRem<
                    Cache,
                    PathKey,
                    {
                      readonly status: "open";
                      readonly pn: CurPN;
                      readonly dn: CurDN;
                    },
                    Strategy,
                    ChildRemPly
                  > extends infer NC extends DfPnCache
                  ? {
                      readonly kind: "open";
                      readonly pn: CurPN;
                      readonly dn: CurDN;
                      readonly cache: NC;
                      readonly remainingBudget: Budget;
                      readonly visited: Visited;
                      readonly stats: RecordCutoff<St, NC["length"]>;
                    }
                  : never
                : ComputeANDChildThPN<ThPN, OtherPN> extends infer CThPN extends
                      ProofNumber
                  ? ComputeANDChildThDN<ThDN, SecDN> extends infer CThDN extends
                      ProofNumber
                    ? [CThPN] extends [never]
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly cache: Cache;
                          readonly remainingBudget: Budget;
                          readonly visited: Visited;
                          readonly stats: St;
                        }
                      : [CThDN] extends [never]
                        ? {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly cache: Cache;
                            readonly remainingBudget: Budget;
                            readonly visited: Visited;
                            readonly stats: St;
                          }
                        : ExtendPathKey<
                              PathKey,
                              Best["move"]
                            > extends infer ChildKey extends string
                          ? Inc<PathDepth> extends infer ChildDepth extends
                              number
                            ? DfPnORNodeStats<
                                Pos,
                                Best["move"],
                                ChildRemPly,
                                CThPN,
                                CThDN,
                                Budget,
                                Rules,
                                History,
                                AllowOpenDL,
                                ChildKey,
                                ChildDepth,
                                Cache,
                                Strategy,
                                Visited,
                                St
                              > extends infer ChildOut extends StatsNodeOutcome
                              ? ChildOut extends {
                                  readonly kind: "node-limit";
                                }
                                ? ChildOut
                                : ChildOut extends {
                                      readonly kind: "internal-error";
                                    }
                                  ? ChildOut
                                  : StatsOutcomeToChild<
                                        Best["move"],
                                        ChildOut
                                      > extends infer UpdatedChild extends
                                        DfPnChildEntry
                                    ? RecordPNUpdate<
                                        ChildOut["stats"]
                                      > extends infer NSt extends DfPnStatsAcc
                                      ? readonly [
                                          ...Left,
                                          UpdatedChild,
                                          ...Right,
                                        ] extends infer NextChildren extends
                                          readonly DfPnChildEntry[]
                                        ? DfPnANDLoopStats<
                                            Pos,
                                            IncomingMove,
                                            ChildRemPly,
                                            ThPN,
                                            ThDN,
                                            ChildOut["remainingBudget"],
                                            Rules,
                                            History,
                                            AllowOpenDL,
                                            PathKey,
                                            PathDepth,
                                            ChildOut["cache"],
                                            Strategy,
                                            ChildOut["visited"],
                                            NSt,
                                            NextChildren
                                          >
                                        : never
                                      : never
                                    : never
                              : never
                            : never
                          : never
                    : never
                  : never
            : never
          : Insp extends {
                readonly status: "open-dl";
                readonly dn: infer CurDN extends ProofNumber;
                readonly best: infer Best extends DfPnChildEntry;
                readonly left: infer Left extends readonly DfPnChildEntry[];
                readonly right: infer Right extends readonly DfPnChildEntry[];
                readonly secondMinDN: infer SecDN extends ProofNumber;
              }
            ? AllowOpenDL extends false
              ? StoreDfPnCacheAtChildRem<
                  Cache,
                  PathKey,
                  {
                    readonly status: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                  },
                  Strategy,
                  ChildRemPly
                > extends infer NC extends DfPnCache
                ? {
                    readonly kind: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                    readonly cache: NC;
                    readonly remainingBudget: Budget;
                    readonly visited: Visited;
                    readonly stats: RecordCacheSize<St, NC["length"]>;
                  }
                : never
              : (ThDN extends PNInf
                    ? false
                    : PNLt<CurDN, ThDN> extends true
                      ? false
                      : true) extends true
                ? StoreDfPnCacheAtChildRem<
                    Cache,
                    PathKey,
                    {
                      readonly status: "open-dl";
                      readonly pn: PNInf;
                      readonly dn: CurDN;
                    },
                    Strategy,
                    ChildRemPly
                  > extends infer NC extends DfPnCache
                  ? {
                      readonly kind: "open-dl";
                      readonly pn: PNInf;
                      readonly dn: CurDN;
                      readonly cache: NC;
                      readonly remainingBudget: Budget;
                      readonly visited: Visited;
                      readonly stats: RecordCutoff<St, NC["length"]>;
                    }
                  : never
                : ComputeANDChildThDN<ThDN, SecDN> extends infer CThDN extends
                      ProofNumber
                  ? ExtendPathKey<
                        PathKey,
                        Best["move"]
                      > extends infer ChildKey extends string
                    ? Inc<PathDepth> extends infer ChildDepth extends number
                      ? DfPnORNodeStats<
                          Pos,
                          Best["move"],
                          ChildRemPly,
                          PNInf,
                          CThDN,
                          Budget,
                          Rules,
                          History,
                          true,
                          ChildKey,
                          ChildDepth,
                          Cache,
                          Strategy,
                          Visited,
                          St
                        > extends infer ChildOut extends StatsNodeOutcome
                        ? ChildOut extends { readonly kind: "node-limit" }
                          ? ChildOut
                          : ChildOut extends { readonly kind: "internal-error" }
                            ? ChildOut
                            : StatsOutcomeToChild<
                                  Best["move"],
                                  ChildOut
                                > extends infer UpdatedChild extends
                                  DfPnChildEntry
                              ? RecordPNUpdate<
                                  ChildOut["stats"]
                                > extends infer NSt extends DfPnStatsAcc
                                ? readonly [
                                    ...Left,
                                    UpdatedChild,
                                    ...Right,
                                  ] extends infer NextChildren extends
                                    readonly DfPnChildEntry[]
                                  ? DfPnANDLoopStats<
                                      Pos,
                                      IncomingMove,
                                      ChildRemPly,
                                      ThPN,
                                      ThDN,
                                      ChildOut["remainingBudget"],
                                      Rules,
                                      History,
                                      true,
                                      PathKey,
                                      PathDepth,
                                      ChildOut["cache"],
                                      Strategy,
                                      ChildOut["visited"],
                                      NSt,
                                      NextChildren
                                    >
                                  : never
                                : never
                              : never
                        : never
                      : never
                    : never
                  : never
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly cache: Cache;
                readonly remainingBudget: Budget;
                readonly visited: Visited;
                readonly stats: St;
              }
  : never;

type DfPnORNodeStats<
  ParentPos extends Position,
  IncomingReply extends Move,
  RemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  PathDepth extends number,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly kind: "node-limit";
      readonly cache: Cache;
      readonly remainingBudget: Budget;
      readonly visited: Visited;
      readonly stats: St;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? RecordVisit<
        St,
        [PathKey] extends [Visited] ? true : false,
        PathDepth
      > extends infer StVisit extends DfPnStatsAcc
      ? ApplyMoveUnchecked<ParentPos, IncomingReply> extends infer Pos extends
          Position
        ? [Pos] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-application-failed";
              readonly cache: Cache;
              readonly remainingBudget: NextBudget;
              readonly visited: Visited | PathKey;
              readonly stats: StVisit;
            }
          : IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
            ? StoreDfPnCache<
                Cache,
                PathKey,
                {
                  readonly status: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                },
                Strategy,
                RemPly
              > extends infer NC extends DfPnCache
              ? {
                  readonly kind: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                  readonly cache: NC;
                  readonly remainingBudget: NextBudget;
                  readonly visited: Visited | PathKey;
                  readonly stats: RecordCacheSize<StVisit, NC["length"]>;
                }
              : never
            : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
                  readonly Move[]
              ? [RawMoves] extends [never]
                ? {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly cache: Cache;
                    readonly remainingBudget: NextBudget;
                    readonly visited: Visited | PathKey;
                    readonly stats: StVisit;
                  }
                : [RawMoves] extends [readonly []]
                  ? StoreDfPnCache<
                      Cache,
                      PathKey,
                      {
                        readonly status: "no-mate";
                        readonly pn: PNInf;
                        readonly dn: 0;
                      },
                      Strategy,
                      RemPly
                    > extends infer NC extends DfPnCache
                    ? {
                        readonly kind: "no-mate";
                        readonly pn: PNInf;
                        readonly dn: 0;
                        readonly cache: NC;
                        readonly remainingBudget: NextBudget;
                        readonly visited: Visited | PathKey;
                        readonly stats: RecordCacheSize<StVisit, NC["length"]>;
                      }
                    : never
                  : [RemPly] extends [0]
                    ? {
                        readonly kind: "depth-limit";
                        readonly pn: PNInf;
                        readonly dn: 0;
                        readonly cache: Cache;
                        readonly remainingBudget: NextBudget;
                        readonly visited: Visited | PathKey;
                        readonly stats: StVisit;
                      }
                    : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
                          readonly Move[]
                      ? [Ordered] extends [never]
                        ? {
                            readonly kind: "internal-error";
                            readonly reason: "move-generation-failed";
                            readonly cache: Cache;
                            readonly remainingBudget: NextBudget;
                            readonly visited: Visited | PathKey;
                            readonly stats: StVisit;
                          }
                        : Dec<RemPly> extends infer ChildRem extends number
                          ? InitChildrenStats<
                              Ordered,
                              PathKey,
                              Cache,
                              Strategy,
                              ChildRem,
                              StVisit
                            > extends {
                              readonly children: infer Children extends
                                readonly DfPnChildEntry[];
                              readonly stats: infer StInit extends DfPnStatsAcc;
                            }
                            ? DfPnORLoopStats<
                                Pos,
                                IncomingReply,
                                ChildRem,
                                ThPN,
                                ThDN,
                                NextBudget,
                                Rules,
                                readonly [Pos, ...History],
                                AllowOpenDL,
                                PathKey,
                                PathDepth,
                                Cache,
                                Strategy,
                                Visited | PathKey,
                                StInit,
                                Children
                              >
                            : never
                          : never
                      : {
                          readonly kind: "internal-error";
                          readonly reason: "move-generation-failed";
                          readonly cache: Cache;
                          readonly remainingBudget: NextBudget;
                          readonly visited: Visited | PathKey;
                          readonly stats: StVisit;
                        }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly cache: Cache;
                  readonly remainingBudget: NextBudget;
                  readonly visited: Visited | PathKey;
                  readonly stats: StVisit;
                }
        : {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
            readonly visited: Visited | PathKey;
            readonly stats: StVisit;
          }
      : never
    : never;

type DfPnANDNodeStats<
  ParentPos extends Position,
  IncomingMove extends Move,
  RemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  PathDepth extends number,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly kind: "node-limit";
      readonly cache: Cache;
      readonly remainingBudget: Budget;
      readonly visited: Visited;
      readonly stats: St;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? RecordVisit<
        St,
        [PathKey] extends [Visited] ? true : false,
        PathDepth
      > extends infer StVisit extends DfPnStatsAcc
      ? ApplyMoveUnchecked<ParentPos, IncomingMove> extends infer Pos extends
          Position
        ? [Pos] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-application-failed";
              readonly cache: Cache;
              readonly remainingBudget: NextBudget;
              readonly visited: Visited | PathKey;
              readonly stats: StVisit;
            }
          : IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
            ? StoreDfPnCache<
                Cache,
                PathKey,
                {
                  readonly status: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                },
                Strategy,
                RemPly
              > extends infer NC extends DfPnCache
              ? {
                  readonly kind: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                  readonly cache: NC;
                  readonly remainingBudget: NextBudget;
                  readonly visited: Visited | PathKey;
                  readonly stats: RecordCacheSize<StVisit, NC["length"]>;
                }
              : never
            : [RemPly] extends [0]
              ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer Out
                ? [Out] extends [never]
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: "move-generation-failed";
                      readonly cache: Cache;
                      readonly remainingBudget: NextBudget;
                      readonly visited: Visited | PathKey;
                      readonly stats: StVisit;
                    }
                  : Out extends { status: "checkmate" }
                    ? {
                        readonly kind: "mate";
                        readonly pn: 0;
                        readonly dn: PNInf;
                        readonly witness: {
                          readonly kind: "terminal-mate";
                          readonly move: IncomingMove;
                          readonly remainingAttackerHand: Pos["hands"][Opponent<
                            Pos["turn"]
                          >];
                        };
                        readonly cache: Cache;
                        readonly remainingBudget: NextBudget;
                        readonly visited: Visited | PathKey;
                        readonly stats: StVisit;
                      }
                    : Out extends { status: "not-checkmate" }
                      ? {
                          readonly kind: "depth-limit";
                          readonly pn: PNInf;
                          readonly dn: 0;
                          readonly cache: Cache;
                          readonly remainingBudget: NextBudget;
                          readonly visited: Visited | PathKey;
                          readonly stats: StVisit;
                        }
                      : {
                          readonly kind: "internal-error";
                          readonly reason: "move-generation-failed";
                          readonly cache: Cache;
                          readonly remainingBudget: NextBudget;
                          readonly visited: Visited | PathKey;
                          readonly stats: StVisit;
                        }
                : {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly cache: Cache;
                    readonly remainingBudget: NextBudget;
                    readonly visited: Visited | PathKey;
                    readonly stats: StVisit;
                  }
              : EffectiveDefenseMovesForRulesUnchecked<
                    Pos,
                    Rules
                  > extends infer RawReplies extends readonly Move[]
                ? [RawReplies] extends [never]
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: "move-generation-failed";
                      readonly cache: Cache;
                      readonly remainingBudget: NextBudget;
                      readonly visited: Visited | PathKey;
                      readonly stats: StVisit;
                    }
                  : [RawReplies] extends [readonly []]
                    ? {
                        readonly kind: "terminal-mate";
                        readonly move: IncomingMove;
                        readonly remainingAttackerHand: Pos["hands"][Opponent<
                          Pos["turn"]
                        >];
                      } extends infer TW extends DfPnProvedANDWitness
                      ? StoreDfPnCache<
                          Cache,
                          PathKey,
                          {
                            readonly status: "mate";
                            readonly pn: 0;
                            readonly dn: PNInf;
                            readonly witness: TW;
                          },
                          Strategy,
                          RemPly
                        > extends infer NC extends DfPnCache
                        ? {
                            readonly kind: "mate";
                            readonly pn: 0;
                            readonly dn: PNInf;
                            readonly witness: TW;
                            readonly cache: NC;
                            readonly remainingBudget: NextBudget;
                            readonly visited: Visited | PathKey;
                            readonly stats: RecordCacheSize<
                              StVisit,
                              NC["length"]
                            >;
                          }
                        : never
                      : never
                    : OrderDefenseMoves<Pos, RawReplies> extends infer Ordered extends
                          readonly Move[]
                      ? [Ordered] extends [never]
                        ? {
                            readonly kind: "internal-error";
                            readonly reason: "move-generation-failed";
                            readonly cache: Cache;
                            readonly remainingBudget: NextBudget;
                            readonly visited: Visited | PathKey;
                            readonly stats: StVisit;
                          }
                        : Dec<RemPly> extends infer ChildRem extends number
                          ? InitChildrenStats<
                              Ordered,
                              PathKey,
                              Cache,
                              Strategy,
                              ChildRem,
                              StVisit
                            > extends {
                              readonly children: infer Children extends
                                readonly DfPnChildEntry[];
                              readonly stats: infer StInit extends DfPnStatsAcc;
                            }
                            ? DfPnANDLoopStats<
                                Pos,
                                IncomingMove,
                                ChildRem,
                                ThPN,
                                ThDN,
                                NextBudget,
                                Rules,
                                History,
                                AllowOpenDL,
                                PathKey,
                                PathDepth,
                                Cache,
                                Strategy,
                                Visited | PathKey,
                                StInit,
                                Children
                              >
                            : never
                          : never
                      : {
                          readonly kind: "internal-error";
                          readonly reason: "move-generation-failed";
                          readonly cache: Cache;
                          readonly remainingBudget: NextBudget;
                          readonly visited: Visited | PathKey;
                          readonly stats: StVisit;
                        }
                : {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly cache: Cache;
                    readonly remainingBudget: NextBudget;
                    readonly visited: Visited | PathKey;
                    readonly stats: StVisit;
                  }
        : {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
            readonly visited: Visited | PathKey;
            readonly stats: StVisit;
          }
      : never
    : never;

type DfPnRootORLoopStats<
  RootPos extends Position,
  ChildRemPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootHistory extends PositionHistory,
  AllowOpenDL extends boolean,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
  Children extends readonly DfPnChildEntry[],
> = InspectORChildren<Children> extends infer Insp
  ? Insp extends { readonly status: "mate" }
    ? {
        readonly kind: "mate";
        readonly children: Children;
        readonly cache: Cache;
        readonly remainingBudget: Budget;
        readonly visited: Visited;
        readonly stats: St;
      }
    : Insp extends { readonly status: "no-mate" }
      ? {
          readonly kind: "no-mate";
          readonly remainingBudget: Budget;
          readonly stats: St;
        }
      : Insp extends { readonly status: "depth-limit" }
        ? {
            readonly kind: "depth-limit";
            readonly remainingBudget: Budget;
            readonly stats: St;
          }
        : Insp extends {
              readonly status: "open";
              readonly best: infer Best extends DfPnChildEntry;
              readonly left: infer Left extends readonly DfPnChildEntry[];
              readonly right: infer Right extends readonly DfPnChildEntry[];
              readonly secondMinPN: infer SecPN extends ProofNumber;
            }
          ? ComputeORChildThPN<PNInf, SecPN> extends infer CThPN extends
              ProofNumber
            ? ExtendPathKey<"", Best["move"]> extends infer ChildKey extends
                string
              ? DfPnANDNodeStats<
                  RootPos,
                  Best["move"],
                  ChildRemPly,
                  CThPN,
                  PNInf,
                  Budget,
                  Rules,
                  RootHistory,
                  AllowOpenDL,
                  ChildKey,
                  1,
                  Cache,
                  Strategy,
                  Visited,
                  St
                > extends infer ChildOut extends StatsNodeOutcome
                ? ChildOut extends {
                    readonly kind: "node-limit";
                    readonly remainingBudget: infer NB extends NodeBudget;
                    readonly stats: infer NSt extends DfPnStatsAcc;
                  }
                  ? {
                      readonly kind: "node-limit";
                      readonly remainingBudget: NB;
                      readonly stats: NSt;
                    }
                  : ChildOut extends {
                        readonly kind: "internal-error";
                        readonly reason: infer R extends InternalErrorReason;
                        readonly remainingBudget: infer NB extends NodeBudget;
                        readonly stats: infer NSt extends DfPnStatsAcc;
                      }
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: R;
                        readonly remainingBudget: NB;
                        readonly stats: NSt;
                      }
                    : StatsOutcomeToChild<
                          Best["move"],
                          ChildOut
                        > extends infer UpdatedChild extends DfPnChildEntry
                      ? RecordPNUpdate<
                          ChildOut["stats"]
                        > extends infer NSt extends DfPnStatsAcc
                        ? readonly [
                            ...Left,
                            UpdatedChild,
                            ...Right,
                          ] extends infer NextChildren extends
                            readonly DfPnChildEntry[]
                          ? DfPnRootORLoopStats<
                              RootPos,
                              ChildRemPly,
                              ChildOut["remainingBudget"],
                              Rules,
                              RootHistory,
                              AllowOpenDL,
                              ChildOut["cache"],
                              Strategy,
                              ChildOut["visited"],
                              NSt,
                              NextChildren
                            >
                          : never
                        : never
                      : never
                : never
              : never
            : never
          : Insp extends {
                readonly status: "open-dl";
                readonly best: infer Best extends DfPnChildEntry;
                readonly left: infer Left extends readonly DfPnChildEntry[];
                readonly right: infer Right extends readonly DfPnChildEntry[];
              }
            ? AllowOpenDL extends false
              ? {
                  readonly kind: "depth-limit";
                  readonly remainingBudget: Budget;
                  readonly stats: St;
                }
              : ExtendPathKey<"", Best["move"]> extends infer ChildKey extends
                    string
                ? DfPnANDNodeStats<
                    RootPos,
                    Best["move"],
                    ChildRemPly,
                    PNInf,
                    PNInf,
                    Budget,
                    Rules,
                    RootHistory,
                    true,
                    ChildKey,
                    1,
                    Cache,
                    Strategy,
                    Visited,
                    St
                  > extends infer ChildOut extends StatsNodeOutcome
                  ? ChildOut extends {
                      readonly kind: "node-limit";
                      readonly remainingBudget: infer NB extends NodeBudget;
                      readonly stats: infer NSt extends DfPnStatsAcc;
                    }
                    ? {
                        readonly kind: "node-limit";
                        readonly remainingBudget: NB;
                        readonly stats: NSt;
                      }
                    : ChildOut extends {
                          readonly kind: "internal-error";
                          readonly reason: infer R extends InternalErrorReason;
                          readonly remainingBudget: infer NB extends NodeBudget;
                          readonly stats: infer NSt extends DfPnStatsAcc;
                        }
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: R;
                          readonly remainingBudget: NB;
                          readonly stats: NSt;
                        }
                      : StatsOutcomeToChild<
                            Best["move"],
                            ChildOut
                          > extends infer UpdatedChild extends DfPnChildEntry
                        ? RecordPNUpdate<
                            ChildOut["stats"]
                          > extends infer NSt extends DfPnStatsAcc
                          ? readonly [
                              ...Left,
                              UpdatedChild,
                              ...Right,
                            ] extends infer NextChildren extends
                              readonly DfPnChildEntry[]
                            ? DfPnRootORLoopStats<
                                RootPos,
                                ChildRemPly,
                                ChildOut["remainingBudget"],
                                Rules,
                                RootHistory,
                                true,
                                ChildOut["cache"],
                                Strategy,
                                ChildOut["visited"],
                                NSt,
                                NextChildren
                              >
                            : never
                          : never
                        : never
                  : never
                : never
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
                readonly stats: St;
              }
  : never;

type VerifyDfPnRootFirstMovesStats<
  RootPos extends Position,
  ChildRemPly extends number,
  Children extends readonly DfPnChildEntry[],
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootHistory extends PositionHistory,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Visited extends string,
  St extends DfPnStatsAcc,
  Acc extends readonly DfPnProvedANDWitness[] = readonly [],
> = Children extends readonly [
  infer Child extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? Child["status"] extends "mate"
    ? Child extends { readonly witness: infer W extends DfPnProvedANDWitness }
      ? VerifyDfPnRootFirstMovesStats<
          RootPos,
          ChildRemPly,
          Rest,
          Budget,
          Rules,
          RootHistory,
          Cache,
          Strategy,
          Visited,
          St,
          readonly [...Acc, W]
        >
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
          readonly stats: St;
        }
    : Child["status"] extends "open"
      ? ExtendPathKey<"", Child["move"]> extends infer ChildKey extends string
        ? DfPnANDNodeStats<
            RootPos,
            Child["move"],
            ChildRemPly,
            PNInf,
            PNInf,
            Budget,
            Rules,
            RootHistory,
            false,
            ChildKey,
            1,
            Cache,
            Strategy,
            Visited,
            St
          > extends infer Sub extends StatsNodeOutcome
          ? Sub extends {
              readonly kind: "mate";
              readonly witness: infer W extends DfPnProvedANDWitness;
              readonly cache: infer NC extends DfPnCache;
              readonly remainingBudget: infer NB extends NodeBudget;
              readonly visited: infer NV extends string;
              readonly stats: infer NSt extends DfPnStatsAcc;
            }
            ? VerifyDfPnRootFirstMovesStats<
                RootPos,
                ChildRemPly,
                Rest,
                NB,
                Rules,
                RootHistory,
                NC,
                Strategy,
                NV,
                NSt,
                readonly [...Acc, W]
              >
            : Sub extends {
                  readonly kind: "node-limit";
                  readonly remainingBudget: infer NB extends NodeBudget;
                  readonly stats: infer NSt extends DfPnStatsAcc;
                }
              ? {
                  readonly kind: "node-limit";
                  readonly remainingBudget: NB;
                  readonly stats: NSt;
                }
              : Sub extends {
                    readonly kind: "internal-error";
                    readonly reason: infer R extends InternalErrorReason;
                    readonly remainingBudget: infer NB extends NodeBudget;
                    readonly stats: infer NSt extends DfPnStatsAcc;
                  }
                ? {
                    readonly kind: "internal-error";
                    readonly reason: R;
                    readonly remainingBudget: NB;
                    readonly stats: NSt;
                  }
                : VerifyDfPnRootFirstMovesStats<
                    RootPos,
                    ChildRemPly,
                    Rest,
                    Sub["remainingBudget"],
                    Rules,
                    RootHistory,
                    Sub["cache"],
                    Strategy,
                    Sub["visited"],
                    Sub["stats"],
                    Acc
                  >
          : never
        : never
      : VerifyDfPnRootFirstMovesStats<
          RootPos,
          ChildRemPly,
          Rest,
          Budget,
          Rules,
          RootHistory,
          Cache,
          Strategy,
          Visited,
          St,
          Acc
        >
  : {
      readonly kind: "ok";
      readonly provedWitnesses: Acc;
      readonly remainingBudget: Budget;
      readonly stats: St;
    };

type FinalizeDfPnStats<
  InitBudget extends NodeBudget,
  AfterProofBudget extends NodeBudget,
  FinalBudget extends NodeBudget,
  St extends DfPnStatsAcc,
> = BudgetToNumber<InitBudget> extends infer InitN extends number
  ? BudgetToNumber<AfterProofBudget> extends infer ProofRemN extends number
    ? BudgetToNumber<FinalBudget> extends infer FinalRemN extends number
      ? Sub<InitN, FinalRemN> extends infer Consumed extends number
        ? Sub<InitN, ProofRemN> extends infer ProofNodes extends number
          ? Sub<ProofRemN, FinalRemN> extends infer CompNodes extends number
            ? {
                readonly consumedBudget: Consumed;
                readonly newExpansions: St["newExpansions"];
                readonly reExpansions: St["reExpansions"];
                readonly thresholdCutoffs: St["thresholdCutoffs"];
                readonly pnUpdates: St["pnUpdates"];
                readonly cacheLookups: St["cacheLookups"];
                readonly cacheHits: St["cacheHits"];
                readonly cacheMisses: St["cacheMisses"];
                readonly maxCacheEntries: St["maxCacheEntries"];
                readonly maxPathLength: St["maxPathLength"];
                readonly iterations: St["iterations"];
                readonly proofNodes: ProofNodes;
                readonly completionNodes: CompNodes;
              }
            : never
          : never
        : never
      : never
    : never
  : never;

type ZeroDfPnStats = {
  readonly consumedBudget: 0;
  readonly newExpansions: 0;
  readonly reExpansions: 0;
  readonly thresholdCutoffs: 0;
  readonly pnUpdates: 0;
  readonly cacheLookups: 0;
  readonly cacheHits: 0;
  readonly cacheMisses: 0;
  readonly maxCacheEntries: 0;
  readonly maxPathLength: 0;
  readonly iterations: 0;
  readonly proofNodes: 0;
  readonly completionNodes: 0;
};

type DfPnIDLoopStats<
  RootPos extends Position,
  OrderedRootMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  InitBudget extends NodeBudget,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  Strategy extends DfPnCacheStrategy,
  St extends DfPnStatsAcc,
> = Gt<CurrentDepth, OddMaxDepth> extends true
  ? {
      readonly outcome: {
        readonly kind: "depth-limit";
        readonly remainingBudget: Budget;
      };
      readonly stats: FinalizeDfPnStats<InitBudget, Budget, Budget, St>;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly outcome: {
          readonly kind: "node-limit";
          readonly remainingBudget: Budget;
        };
        readonly stats: FinalizeDfPnStats<InitBudget, Budget, Budget, St>;
      }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? BumpIteration<St> extends infer StIter extends DfPnStatsAcc
        ? RecordVisit<StIter, false, 0> extends infer StRoot extends DfPnStatsAcc
          ? Dec<CurrentDepth> extends infer ChildRem extends number
            ? InitFreshChildren<OrderedRootMoves> extends infer InitCs extends
                readonly DfPnChildEntry[]
              ? ([CurrentDepth] extends [OddMaxDepth]
                  ? true
                  : false) extends infer IsFinalDepth extends boolean
                ? DfPnRootORLoopStats<
                    RootPos,
                    ChildRem,
                    AfterRoot,
                    Rules,
                    readonly [RootPos],
                    IsFinalDepth,
                    EmptyDfPnCache,
                    Strategy,
                    "",
                    StRoot,
                    InitCs
                  > extends infer LoopRes
                  ? LoopRes extends {
                      readonly kind: "mate";
                      readonly children: infer DoneChildren extends
                        readonly DfPnChildEntry[];
                      readonly cache: infer ProofCache extends DfPnCache;
                      readonly remainingBudget: infer AfterProof extends
                        NodeBudget;
                      readonly visited: infer ProofVisited extends string;
                      readonly stats: infer StProof extends DfPnStatsAcc;
                    }
                    ? VerifyDfPnRootFirstMovesStats<
                        RootPos,
                        ChildRem,
                        DoneChildren,
                        AfterProof,
                        Rules,
                        readonly [RootPos],
                        ProofCache,
                        Strategy,
                        ProofVisited,
                        StProof
                      > extends infer VerifyRes
                      ? VerifyRes extends {
                          readonly kind: "ok";
                          readonly provedWitnesses: infer Proved extends
                            readonly DfPnProvedANDWitness[];
                          readonly remainingBudget: infer AfterVerify extends
                            NodeBudget;
                          readonly stats: infer StVerify extends DfPnStatsAcc;
                        }
                        ? ExtractDfPnRootMateOutcome<
                            Proved,
                            RootPos,
                            CurrentDepth,
                            AfterVerify,
                            Rules,
                            Strategy,
                            IncludeVariations
                          > extends infer FinalOut extends DfPnRootSearchOutcome
                          ? {
                              readonly outcome: FinalOut;
                              readonly stats: FinalizeDfPnStats<
                                InitBudget,
                                AfterProof,
                                FinalOut["remainingBudget"],
                                StVerify
                              >;
                            }
                          : never
                        : VerifyRes extends {
                              readonly kind: "node-limit";
                              readonly remainingBudget: infer AfterVerify extends
                                NodeBudget;
                              readonly stats: infer StVerify extends
                                DfPnStatsAcc;
                            }
                          ? {
                              readonly outcome: {
                                readonly kind: "node-limit";
                                readonly remainingBudget: AfterVerify;
                              };
                              readonly stats: FinalizeDfPnStats<
                                InitBudget,
                                AfterProof,
                                AfterVerify,
                                StVerify
                              >;
                            }
                          : VerifyRes extends {
                                readonly kind: "internal-error";
                                readonly reason: infer Reason extends
                                  InternalErrorReason;
                                readonly remainingBudget: infer AfterVerify extends
                                  NodeBudget;
                                readonly stats: infer StVerify extends
                                  DfPnStatsAcc;
                              }
                            ? {
                                readonly outcome: {
                                  readonly kind: "internal-error";
                                  readonly reason: Reason;
                                  readonly remainingBudget: AfterVerify;
                                };
                                readonly stats: FinalizeDfPnStats<
                                  InitBudget,
                                  AfterProof,
                                  AfterVerify,
                                  StVerify
                                >;
                              }
                            : never
                      : never
                    : LoopRes extends {
                          readonly kind: "no-mate";
                          readonly remainingBudget: infer AfterProof extends
                            NodeBudget;
                          readonly stats: infer StProof extends DfPnStatsAcc;
                        }
                      ? {
                          readonly outcome: {
                            readonly kind: "no-mate";
                            readonly remainingBudget: AfterProof;
                          };
                          readonly stats: FinalizeDfPnStats<
                            InitBudget,
                            AfterProof,
                            AfterProof,
                            StProof
                          >;
                        }
                      : LoopRes extends {
                            readonly kind: "node-limit";
                            readonly remainingBudget: infer AfterProof extends
                              NodeBudget;
                            readonly stats: infer StProof extends DfPnStatsAcc;
                          }
                        ? {
                            readonly outcome: {
                              readonly kind: "node-limit";
                              readonly remainingBudget: AfterProof;
                            };
                            readonly stats: FinalizeDfPnStats<
                              InitBudget,
                              AfterProof,
                              AfterProof,
                              StProof
                            >;
                          }
                        : LoopRes extends {
                              readonly kind: "internal-error";
                              readonly reason: infer Reason extends
                                InternalErrorReason;
                              readonly remainingBudget: infer AfterProof extends
                                NodeBudget;
                              readonly stats: infer StProof extends
                                DfPnStatsAcc;
                            }
                          ? {
                              readonly outcome: {
                                readonly kind: "internal-error";
                                readonly reason: Reason;
                                readonly remainingBudget: AfterProof;
                              };
                              readonly stats: FinalizeDfPnStats<
                                InitBudget,
                                AfterProof,
                                AfterProof,
                                StProof
                              >;
                            }
                          : LoopRes extends {
                                readonly kind: "depth-limit";
                                readonly remainingBudget: infer AfterProof extends
                                  NodeBudget;
                                readonly stats: infer StProof extends
                                  DfPnStatsAcc;
                              }
                            ? IsFinalDepth extends true
                              ? {
                                  readonly outcome: {
                                    readonly kind: "depth-limit";
                                    readonly remainingBudget: AfterProof;
                                  };
                                  readonly stats: FinalizeDfPnStats<
                                    InitBudget,
                                    AfterProof,
                                    AfterProof,
                                    StProof
                                  >;
                                }
                              : Add<CurrentDepth, 2> extends infer NextDepth extends
                                    number
                                ? DfPnIDLoopStats<
                                    RootPos,
                                    OrderedRootMoves,
                                    NextDepth,
                                    OddMaxDepth,
                                    InitBudget,
                                    AfterProof,
                                    Rules,
                                    IncludeVariations,
                                    Strategy,
                                    StProof
                                  >
                                : never
                            : never
                  : never
                : never
              : never
            : never
          : never
        : never
      : never;

export type DfPnWithStatsResult = {
  readonly result: AlgorithmSearchResult;
  readonly stats: DfPnStats;
};

/**
 * 統計付き分離計測モード（通常 `RunDfPn` / ベンチマーク本体には一切オーバーヘッドを与えない）。
 * `result` は `RunDfPnWithStrategy` と厳密に同一の結果を返す。
 */
export type RunDfPnWithStats<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
  Strategy extends DfPnCacheStrategy = DefaultDfPnCacheStrategy,
> = [MaxDepth] extends [0]
  ? { readonly result: { status: "depth-limit" }; readonly stats: ZeroDfPnStats }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly result: { status: "node-limit" }; readonly stats: ZeroDfPnStats }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
          readonly Move[]
      ? [RawMoves] extends [never]
        ? {
            readonly result: {
              status: "internal-error";
              reason: "move-generation-failed";
            };
            readonly stats: ZeroDfPnStats;
          }
        : [RawMoves] extends [readonly []]
          ? { readonly result: { status: "no-mate" }; readonly stats: ZeroDfPnStats }
          : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
                readonly Move[]
            ? [Ordered] extends [never]
              ? {
                  readonly result: {
                    status: "internal-error";
                    reason: "move-generation-failed";
                  };
                  readonly stats: ZeroDfPnStats;
                }
              : NormalizeDfPnOddMaxDepth<MaxDepth> extends infer OddMax extends
                    number
                ? [OddMax] extends [never]
                  ? {
                      readonly result: {
                        status: "internal-error";
                        reason: "unexpected-search-state";
                      };
                      readonly stats: ZeroDfPnStats;
                    }
                  : DfPnIDLoopStats<
                      Pos,
                      Ordered,
                      1,
                      OddMax,
                      Budget,
                      Budget,
                      Rules,
                      IncludeVariations,
                      Strategy,
                      EmptyDfPnStatsAcc
                    > extends {
                      readonly outcome: infer Out extends DfPnRootSearchOutcome;
                      readonly stats: infer FinalStats extends DfPnStats;
                    }
                    ? {
                        readonly result: HandleDfPnRootOutcome<
                          IncludeVariations,
                          Out
                        >;
                        readonly stats: FinalStats;
                      }
                    : {
                        readonly result: {
                          status: "internal-error";
                          reason: "unexpected-search-state";
                        };
                        readonly stats: ZeroDfPnStats;
                      }
                : {
                    readonly result: {
                      status: "internal-error";
                      reason: "unexpected-search-state";
                    };
                    readonly stats: ZeroDfPnStats;
                  }
            : {
                readonly result: {
                  status: "internal-error";
                  reason: "move-generation-failed";
                };
                readonly stats: ZeroDfPnStats;
              }
      : {
          readonly result: {
            status: "internal-error";
            reason: "move-generation-failed";
          };
          readonly stats: ZeroDfPnStats;
        };
