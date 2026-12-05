import type { Add, Dec, Gt } from "../../../core/arithmetic";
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
import type { InternalErrorReason, SearchRulesMode } from "../../types";
import type {
  ExtendPathKey,
  LookupDfPnCache,
  ShouldCacheAtPly,
  StoreDfPnCache,
  StoreDfPnCacheAtChildRem,
} from "./cache";
import type { PNAdd, PNLt, PNMin } from "./proof-number";
import type { InspectANDChildren, InspectORChildren } from "./selection";
import type {
  ComputeANDChildThDN,
  ComputeANDChildThPN,
  ComputeORChildThDN,
  ComputeORChildThPN,
  IsThresholdExceeded,
} from "./thresholds";
import type {
  ArtificialDfPnSpec,
  ArtificialDfPnSpecNode,
  DfPnCache,
  DfPnCacheEntry,
  DfPnCacheStrategy,
  DfPnChildEntry,
  DfPnNodeOutcome,
  DfPnORMateWitness,
  DfPnProvedANDWitness,
  EmptyDfPnCache,
  PNInf,
  ProofNumber,
} from "./types";

/**
 * 未訪問の子ノード要約リストを高速生成する（キャッシュ参照なし）。
 */
type InitFreshChildren<
  Moves extends readonly Move[],
  Acc extends readonly DfPnChildEntry[] = readonly [],
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? InitFreshChildren<
      Rest,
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
  : Acc;

/**
 * 置換表を参照しつつ直接の子ノード要約リストを初期化する（キャッシュ有効深さのみ使用）。
 */
type InitChildrenWithCache<
  Moves extends readonly Move[],
  ParentPath extends string,
  Cache extends DfPnCache,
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
        ? E extends {
            readonly status: "mate";
            readonly witness: infer W extends
              | DfPnProvedANDWitness
              | DfPnORMateWitness;
          }
          ? InitChildrenWithCache<
              Rest,
              ParentPath,
              Cache,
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
            ? InitChildrenWithCache<
                Rest,
                ParentPath,
                Cache,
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
        : InitChildrenWithCache<
            Rest,
            ParentPath,
            Cache,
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
  : Acc;

type InitChildren<
  Moves extends readonly Move[],
  ParentPath extends string,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  ChildRemPly extends number,
> = [Cache] extends [readonly []]
  ? InitFreshChildren<Moves>
  : ShouldCacheAtPly<Strategy, ChildRemPly> extends true
    ? InitChildrenWithCache<Moves, ParentPath, Cache>
    : InitFreshChildren<Moves>;

/**
 * すべて詰み確定した玉方 AND ノードの子要約群から `DfPnORMateWitness[]` を抽出する。
 */
type CollectANDMateReplies<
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
    ? CollectANDMateReplies<Rest, readonly [...Acc, W]>
    : never
  : Acc;

type OutcomeToChildEntry<
  M extends Move,
  Out extends DfPnNodeOutcome,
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

/**
 * 非ルート OR ノード（攻め方）の df-pn 閾値付き深さ優先ループ（末尾再帰）。
 */
type DfPnORLoop<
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
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Children extends readonly DfPnChildEntry[],
> = InspectORChildren<Children> extends infer Insp
  ? Insp extends {
      readonly status: "mate";
      readonly winChild: infer W;
    }
    ? W extends {
        readonly status: "mate";
        readonly witness: infer WinAND extends DfPnProvedANDWitness;
      }
      ? {
          readonly kind: "or-mate";
          readonly move: IncomingReply;
          readonly winChild: WinAND;
        } extends infer ORWit extends DfPnORMateWitness
        ? {
            readonly kind: "mate";
            readonly pn: 0;
            readonly dn: PNInf;
            readonly witness: ORWit;
            readonly cache: StoreDfPnCacheAtChildRem<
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
            >;
            readonly remainingBudget: Budget;
          }
        : never
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly cache: Cache;
          readonly remainingBudget: Budget;
        }
    : Insp extends {
          readonly status: infer CS extends "no-mate" | "depth-limit";
        }
      ? {
          readonly kind: CS;
          readonly pn: PNInf;
          readonly dn: 0;
          readonly cache: StoreDfPnCacheAtChildRem<
            Cache,
            PathKey,
            { readonly status: CS; readonly pn: PNInf; readonly dn: 0 },
            Strategy,
            ChildRemPly
          >;
          readonly remainingBudget: Budget;
        }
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
              }
            : Ex extends true
              ? {
                  readonly kind: "open";
                  readonly pn: CurPN;
                  readonly dn: CurDN;
                  readonly cache: StoreDfPnCacheAtChildRem<
                    Cache,
                    PathKey,
                    {
                      readonly status: "open";
                      readonly pn: CurPN;
                      readonly dn: CurDN;
                    },
                    Strategy,
                    ChildRemPly
                  >;
                  readonly remainingBudget: Budget;
                }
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
                      }
                    : [CThDN] extends [never]
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly cache: Cache;
                          readonly remainingBudget: Budget;
                        }
                      : ExtendPathKey<PathKey, Best["move"]> extends infer ChildKey extends
                            string
                        ? DfPnANDNode<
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
                            Cache,
                            Strategy
                          > extends infer ChildOut extends DfPnNodeOutcome
                          ? ChildOut extends {
                              readonly kind: "node-limit";
                              readonly cache: infer NC extends DfPnCache;
                              readonly remainingBudget: infer NB extends
                                NodeBudget;
                            }
                            ? {
                                readonly kind: "node-limit";
                                readonly cache: NC;
                                readonly remainingBudget: NB;
                              }
                            : ChildOut extends {
                                  readonly kind: "internal-error";
                                  readonly reason: infer R extends
                                    InternalErrorReason;
                                  readonly cache: infer NC extends DfPnCache;
                                  readonly remainingBudget: infer NB extends
                                    NodeBudget;
                                }
                              ? {
                                  readonly kind: "internal-error";
                                  readonly reason: R;
                                  readonly cache: NC;
                                  readonly remainingBudget: NB;
                                }
                              : OutcomeToChildEntry<
                                    Best["move"],
                                    ChildOut
                                  > extends infer UpdatedChild extends
                                    DfPnChildEntry
                                ? readonly [
                                    ...Left,
                                    UpdatedChild,
                                    ...Right,
                                  ] extends infer NextChildren extends
                                    readonly DfPnChildEntry[]
                                  ? DfPnORLoop<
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
                                      ChildOut["cache"],
                                      Strategy,
                                      NextChildren
                                    >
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
            ? {
                readonly kind: "open-dl";
                readonly pn: PNInf;
                readonly dn: CurDN;
                readonly cache: StoreDfPnCacheAtChildRem<
                  Cache,
                  PathKey,
                  {
                    readonly status: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                  },
                  Strategy,
                  ChildRemPly
                >;
                readonly remainingBudget: Budget;
              }
            : // 注意: open-dl 継続時は dn < ThDN のみで判定する（pn は既に ∞）
              (ThDN extends PNInf
                ? false
                : PNLt<CurDN, ThDN> extends true
                  ? false
                  : true) extends true
              ? {
                  readonly kind: "open-dl";
                  readonly pn: PNInf;
                  readonly dn: CurDN;
                  readonly cache: StoreDfPnCacheAtChildRem<
                    Cache,
                    PathKey,
                    {
                      readonly status: "open-dl";
                      readonly pn: PNInf;
                      readonly dn: CurDN;
                    },
                    Strategy,
                    ChildRemPly
                  >;
                  readonly remainingBudget: Budget;
                }
              : ComputeORChildThDN<ThDN, OtherDN> extends infer CThDN extends
                    ProofNumber
                ? ExtendPathKey<PathKey, Best["move"]> extends infer ChildKey extends
                      string
                  ? DfPnANDNode<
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
                      Cache,
                      Strategy
                    > extends infer ChildOut extends DfPnNodeOutcome
                    ? ChildOut extends {
                        readonly kind: "node-limit";
                        readonly cache: infer NC extends DfPnCache;
                        readonly remainingBudget: infer NB extends NodeBudget;
                      }
                      ? {
                          readonly kind: "node-limit";
                          readonly cache: NC;
                          readonly remainingBudget: NB;
                        }
                      : ChildOut extends {
                            readonly kind: "internal-error";
                            readonly reason: infer R extends
                              InternalErrorReason;
                            readonly cache: infer NC extends DfPnCache;
                            readonly remainingBudget: infer NB extends
                              NodeBudget;
                          }
                        ? {
                            readonly kind: "internal-error";
                            readonly reason: R;
                            readonly cache: NC;
                            readonly remainingBudget: NB;
                          }
                        : OutcomeToChildEntry<
                              Best["move"],
                              ChildOut
                            > extends infer UpdatedChild extends DfPnChildEntry
                          ? readonly [
                              ...Left,
                              UpdatedChild,
                              ...Right,
                            ] extends infer NextChildren extends
                              readonly DfPnChildEntry[]
                            ? DfPnORLoop<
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
                                ChildOut["cache"],
                                Strategy,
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
              readonly cache: Cache;
              readonly remainingBudget: Budget;
            }
  : never;

/**
 * 玉方（AND）ノードの df-pn 閾値付き深さ優先ループ（末尾再帰）。
 */
type DfPnANDLoop<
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
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Children extends readonly DfPnChildEntry[],
> = InspectANDChildren<Children> extends infer Insp
  ? Insp extends { readonly status: "no-mate" }
    ? {
        readonly kind: "no-mate";
        readonly pn: PNInf;
        readonly dn: 0;
        readonly cache: StoreDfPnCacheAtChildRem<
          Cache,
          PathKey,
          { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 },
          Strategy,
          ChildRemPly
        >;
        readonly remainingBudget: Budget;
      }
    : Insp extends { readonly status: "depth-limit" }
      ? {
          readonly kind: "depth-limit";
          readonly pn: PNInf;
          readonly dn: 0;
          readonly cache: StoreDfPnCacheAtChildRem<
            Cache,
            PathKey,
            {
              readonly status: "depth-limit";
              readonly pn: PNInf;
              readonly dn: 0;
            },
            Strategy,
            ChildRemPly
          >;
          readonly remainingBudget: Budget;
        }
      : Insp extends { readonly status: "mate" }
        ? CollectANDMateReplies<Children> extends infer Replies extends
            readonly DfPnORMateWitness[]
          ? {
              readonly kind: "and-mate";
              readonly move: IncomingMove;
              readonly replies: Replies;
            } extends infer ANDWit extends DfPnProvedANDWitness
            ? {
                readonly kind: "mate";
                readonly pn: 0;
                readonly dn: PNInf;
                readonly witness: ANDWit;
                readonly cache: StoreDfPnCacheAtChildRem<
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
                >;
                readonly remainingBudget: Budget;
              }
            : never
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly cache: Cache;
              readonly remainingBudget: Budget;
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
                }
              : Ex extends true
                ? {
                    readonly kind: "open";
                    readonly pn: CurPN;
                    readonly dn: CurDN;
                    readonly cache: StoreDfPnCacheAtChildRem<
                      Cache,
                      PathKey,
                      {
                        readonly status: "open";
                        readonly pn: CurPN;
                        readonly dn: CurDN;
                      },
                      Strategy,
                      ChildRemPly
                    >;
                    readonly remainingBudget: Budget;
                  }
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
                        }
                      : [CThDN] extends [never]
                        ? {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly cache: Cache;
                            readonly remainingBudget: Budget;
                          }
                        : ExtendPathKey<
                              PathKey,
                              Best["move"]
                            > extends infer ChildKey extends string
                          ? DfPnORNode<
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
                              Cache,
                              Strategy
                            > extends infer ChildOut extends DfPnNodeOutcome
                            ? ChildOut extends {
                                readonly kind: "node-limit";
                                readonly cache: infer NC extends DfPnCache;
                                readonly remainingBudget: infer NB extends
                                  NodeBudget;
                              }
                              ? {
                                  readonly kind: "node-limit";
                                  readonly cache: NC;
                                  readonly remainingBudget: NB;
                                }
                              : ChildOut extends {
                                    readonly kind: "internal-error";
                                    readonly reason: infer R extends
                                      InternalErrorReason;
                                    readonly cache: infer NC extends DfPnCache;
                                    readonly remainingBudget: infer NB extends
                                      NodeBudget;
                                  }
                                ? {
                                    readonly kind: "internal-error";
                                    readonly reason: R;
                                    readonly cache: NC;
                                    readonly remainingBudget: NB;
                                  }
                                : OutcomeToChildEntry<
                                      Best["move"],
                                      ChildOut
                                    > extends infer UpdatedChild extends
                                      DfPnChildEntry
                                  ? readonly [
                                      ...Left,
                                      UpdatedChild,
                                      ...Right,
                                    ] extends infer NextChildren extends
                                      readonly DfPnChildEntry[]
                                    ? DfPnANDLoop<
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
                                        ChildOut["cache"],
                                        Strategy,
                                        NextChildren
                                      >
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
              ? {
                  readonly kind: "open-dl";
                  readonly pn: PNInf;
                  readonly dn: CurDN;
                  readonly cache: StoreDfPnCacheAtChildRem<
                    Cache,
                    PathKey,
                    {
                      readonly status: "open-dl";
                      readonly pn: PNInf;
                      readonly dn: CurDN;
                    },
                    Strategy,
                    ChildRemPly
                  >;
                  readonly remainingBudget: Budget;
                }
              : (ThDN extends PNInf
                    ? false
                    : PNLt<CurDN, ThDN> extends true
                      ? false
                      : true) extends true
                ? {
                    readonly kind: "open-dl";
                    readonly pn: PNInf;
                    readonly dn: CurDN;
                    readonly cache: StoreDfPnCacheAtChildRem<
                      Cache,
                      PathKey,
                      {
                        readonly status: "open-dl";
                        readonly pn: PNInf;
                        readonly dn: CurDN;
                      },
                      Strategy,
                      ChildRemPly
                    >;
                    readonly remainingBudget: Budget;
                  }
                : ComputeANDChildThDN<ThDN, SecDN> extends infer CThDN extends
                      ProofNumber
                  ? ExtendPathKey<
                        PathKey,
                        Best["move"]
                      > extends infer ChildKey extends string
                    ? DfPnORNode<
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
                        Cache,
                        Strategy
                      > extends infer ChildOut extends DfPnNodeOutcome
                      ? ChildOut extends {
                          readonly kind: "node-limit";
                          readonly cache: infer NC extends DfPnCache;
                          readonly remainingBudget: infer NB extends NodeBudget;
                        }
                        ? {
                            readonly kind: "node-limit";
                            readonly cache: NC;
                            readonly remainingBudget: NB;
                          }
                        : ChildOut extends {
                              readonly kind: "internal-error";
                              readonly reason: infer R extends
                                InternalErrorReason;
                              readonly cache: infer NC extends DfPnCache;
                              readonly remainingBudget: infer NB extends
                                NodeBudget;
                            }
                          ? {
                              readonly kind: "internal-error";
                              readonly reason: R;
                              readonly cache: NC;
                              readonly remainingBudget: NB;
                            }
                          : OutcomeToChildEntry<
                                Best["move"],
                                ChildOut
                              > extends infer UpdatedChild extends
                                DfPnChildEntry
                            ? readonly [
                                ...Left,
                                UpdatedChild,
                                ...Right,
                              ] extends infer NextChildren extends
                                readonly DfPnChildEntry[]
                              ? DfPnANDLoop<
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
                                  ChildOut["cache"],
                                  Strategy,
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
                readonly cache: Cache;
                readonly remainingBudget: Budget;
              }
  : never;

/**
 * 攻め方（OR）ノードの df-pn 評価エントリ。
 * - ノード予算を 1 消費し、`IncomingReply` を適用、連続王手の千日手判定、王手候補生成を行う。
 */
export type DfPnORNode<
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
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly kind: "node-limit";
      readonly cache: Cache;
      readonly remainingBudget: Budget;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? ApplyMoveUnchecked<ParentPos, IncomingReply> extends infer Pos extends
        Position
      ? [Pos] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
          }
        : IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
          ? {
              readonly kind: "no-mate";
              readonly pn: PNInf;
              readonly dn: 0;
              readonly cache: StoreDfPnCache<
                Cache,
                PathKey,
                {
                  readonly status: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                },
                Strategy,
                RemPly
              >;
              readonly remainingBudget: NextBudget;
            }
          : DispatchDfPnAttackMoves<
              Pos,
              IncomingReply,
              RemPly,
              ThPN,
              ThDN,
              NextBudget,
              Rules,
              History,
              AllowOpenDL,
              PathKey,
              Cache,
              Strategy,
              GenerateAttackMovesTupleUnchecked<Pos>
            >
      : {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly cache: Cache;
          readonly remainingBudget: NextBudget;
        }
    : never;

export type DispatchDfPnAttackMoves<
  Pos extends Position,
  IncomingReply extends Move,
  RemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  RawMoves extends readonly Move[],
> = [RawMoves] extends [never]
  ? {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly cache: Cache;
      readonly remainingBudget: NextBudget;
    }
  : [RawMoves] extends [readonly []]
    ? {
        readonly kind: "no-mate";
        readonly pn: PNInf;
        readonly dn: 0;
        readonly cache: StoreDfPnCache<
          Cache,
          PathKey,
          { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 },
          Strategy,
          RemPly
        >;
        readonly remainingBudget: NextBudget;
      }
    : [RemPly] extends [0]
      ? {
          readonly kind: "depth-limit";
          readonly pn: PNInf;
          readonly dn: 0;
          readonly cache: Cache;
          readonly remainingBudget: NextBudget;
        }
      : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
            readonly Move[]
        ? [Ordered] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly cache: Cache;
              readonly remainingBudget: NextBudget;
            }
          : Dec<RemPly> extends infer ChildRem extends number
            ? InitChildren<
                Ordered,
                PathKey,
                Cache,
                Strategy,
                ChildRem
              > extends infer Children extends readonly DfPnChildEntry[]
              ? DfPnORLoop<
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
                  Cache,
                  Strategy,
                  Children
                >
              : never
            : never
        : {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
          };

/**
 * 玉方（AND）ノードの df-pn 評価エントリ。
 * - ノード予算を 1 消費し、`IncomingMove` を適用、王手確認、葉詰み判定または有効応手生成を行う。
 */
export type DfPnANDNode<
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
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly kind: "node-limit";
      readonly cache: Cache;
      readonly remainingBudget: Budget;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? ApplyMoveUnchecked<ParentPos, IncomingMove> extends infer Pos extends
        Position
      ? [Pos] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
          }
        : IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
          ? {
              readonly kind: "no-mate";
              readonly pn: PNInf;
              readonly dn: 0;
              readonly cache: StoreDfPnCache<
                Cache,
                PathKey,
                {
                  readonly status: "no-mate";
                  readonly pn: PNInf;
                  readonly dn: 0;
                },
                Strategy,
                RemPly
              >;
              readonly remainingBudget: NextBudget;
            }
          : [RemPly] extends [0]
            ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer Out
              ? [Out] extends [never]
                ? {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly cache: Cache;
                    readonly remainingBudget: NextBudget;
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
                    }
                  : Out extends { status: "not-checkmate" }
                    ? {
                        readonly kind: "depth-limit";
                        readonly pn: PNInf;
                        readonly dn: 0;
                        readonly cache: Cache;
                        readonly remainingBudget: NextBudget;
                      }
                    : {
                        readonly kind: "internal-error";
                        readonly reason: "move-generation-failed";
                        readonly cache: Cache;
                        readonly remainingBudget: NextBudget;
                      }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly cache: Cache;
                  readonly remainingBudget: NextBudget;
                }
            : DispatchDfPnDefenseMoves<
                Pos,
                IncomingMove,
                RemPly,
                ThPN,
                ThDN,
                NextBudget,
                Rules,
                History,
                AllowOpenDL,
                PathKey,
                Cache,
                Strategy,
                EffectiveDefenseMovesForRulesUnchecked<Pos, Rules>
              >
      : {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly cache: Cache;
          readonly remainingBudget: NextBudget;
        }
    : never;

export type DispatchDfPnDefenseMoves<
  Pos extends Position,
  IncomingMove extends Move,
  RemPly extends number,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  AllowOpenDL extends boolean,
  PathKey extends string,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  RawReplies extends readonly Move[],
> = [RawReplies] extends [never]
  ? {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly cache: Cache;
      readonly remainingBudget: NextBudget;
    }
  : [RawReplies] extends [readonly []]
    ? {
        readonly kind: "terminal-mate";
        readonly move: IncomingMove;
        readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
      } extends infer TW extends DfPnProvedANDWitness
      ? {
          readonly kind: "mate";
          readonly pn: 0;
          readonly dn: PNInf;
          readonly witness: TW;
          readonly cache: StoreDfPnCache<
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
          >;
          readonly remainingBudget: NextBudget;
        }
      : never
    : OrderDefenseMoves<Pos, RawReplies> extends infer Ordered extends
          readonly Move[]
      ? [Ordered] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly cache: Cache;
            readonly remainingBudget: NextBudget;
          }
        : Dec<RemPly> extends infer ChildRem extends number
          ? InitChildren<
              Ordered,
              PathKey,
              Cache,
              Strategy,
              ChildRem
            > extends infer Children extends readonly DfPnChildEntry[]
            ? DfPnANDLoop<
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
                Cache,
                Strategy,
                Children
              >
            : never
          : never
      : {
          readonly kind: "internal-error";
          readonly reason: "move-generation-failed";
          readonly cache: Cache;
          readonly remainingBudget: NextBudget;
        };

export type DfPnRootORLoopOutcome =
  | {
      readonly kind: "mate";
      readonly children: readonly DfPnChildEntry[];
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "no-mate";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "depth-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * ルート OR ノード専用の df-pn ループ（閾値 `thPN = ∞, thDN = ∞`）。
 * 最初に詰み証明が成立した時点で、残りの初手候補要約 `Children` と `Cache` をそのまま返す。
 */
export type DfPnRootORLoop<
  RootPos extends Position,
  ChildRemPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootHistory extends PositionHistory,
  AllowOpenDL extends boolean,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Children extends readonly DfPnChildEntry[],
> = InspectORChildren<Children> extends infer Insp
  ? Insp extends { readonly status: "mate" }
    ? {
        readonly kind: "mate";
        readonly children: Children;
        readonly cache: Cache;
        readonly remainingBudget: Budget;
      }
    : Insp extends { readonly status: "no-mate" }
      ? { readonly kind: "no-mate"; readonly remainingBudget: Budget }
      : Insp extends { readonly status: "depth-limit" }
        ? { readonly kind: "depth-limit"; readonly remainingBudget: Budget }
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
              ? DfPnANDNode<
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
                  Cache,
                  Strategy
                > extends infer ChildOut extends DfPnNodeOutcome
                ? ChildOut extends {
                    readonly kind: "node-limit";
                    readonly remainingBudget: infer NB extends NodeBudget;
                  }
                  ? { readonly kind: "node-limit"; readonly remainingBudget: NB }
                  : ChildOut extends {
                        readonly kind: "internal-error";
                        readonly reason: infer R extends InternalErrorReason;
                        readonly remainingBudget: infer NB extends NodeBudget;
                      }
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: R;
                        readonly remainingBudget: NB;
                      }
                    : OutcomeToChildEntry<
                          Best["move"],
                          ChildOut
                        > extends infer UpdatedChild extends DfPnChildEntry
                      ? readonly [
                          ...Left,
                          UpdatedChild,
                          ...Right,
                        ] extends infer NextChildren extends
                          readonly DfPnChildEntry[]
                        ? DfPnRootORLoop<
                            RootPos,
                            ChildRemPly,
                            ChildOut["remainingBudget"],
                            Rules,
                            RootHistory,
                            AllowOpenDL,
                            ChildOut["cache"],
                            Strategy,
                            NextChildren
                          >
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
                }
              : ExtendPathKey<"", Best["move"]> extends infer ChildKey extends
                    string
                ? DfPnANDNode<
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
                    Cache,
                    Strategy
                  > extends infer ChildOut extends DfPnNodeOutcome
                  ? ChildOut extends {
                      readonly kind: "node-limit";
                      readonly remainingBudget: infer NB extends NodeBudget;
                    }
                    ? {
                        readonly kind: "node-limit";
                        readonly remainingBudget: NB;
                      }
                    : ChildOut extends {
                          readonly kind: "internal-error";
                          readonly reason: infer R extends InternalErrorReason;
                          readonly remainingBudget: infer NB extends NodeBudget;
                        }
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: R;
                          readonly remainingBudget: NB;
                        }
                      : OutcomeToChildEntry<
                            Best["move"],
                            ChildOut
                          > extends infer UpdatedChild extends DfPnChildEntry
                        ? readonly [
                            ...Left,
                            UpdatedChild,
                            ...Right,
                          ] extends infer NextChildren extends
                            readonly DfPnChildEntry[]
                          ? DfPnRootORLoop<
                              RootPos,
                              ChildRemPly,
                              ChildOut["remainingBudget"],
                              Rules,
                              RootHistory,
                              true,
                              ChildOut["cache"],
                              Strategy,
                              NextChildren
                            >
                          : never
                        : never
                  : never
                : never
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
              }
  : never;

export type DfPnVerifyFirstMovesOutcome =
  | {
      readonly kind: "ok";
      readonly provedWitnesses: readonly DfPnProvedANDWitness[];
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * ルートで最初の詰み証明が成立した後に、残りのすべての初手候補を
 * 同一深さ・同一共有予算・同一キャッシュで df-pn 検証し、全最短初手の証明証を収集する。
 */
export type VerifyDfPnRootFirstMoves<
  RootPos extends Position,
  ChildRemPly extends number,
  Children extends readonly DfPnChildEntry[],
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  RootHistory extends PositionHistory,
  Cache extends DfPnCache,
  Strategy extends DfPnCacheStrategy,
  Acc extends readonly DfPnProvedANDWitness[] = readonly [],
> = Children extends readonly [
  infer Child extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? Child["status"] extends "mate"
    ? Child extends { readonly witness: infer W extends DfPnProvedANDWitness }
      ? VerifyDfPnRootFirstMoves<
          RootPos,
          ChildRemPly,
          Rest,
          Budget,
          Rules,
          RootHistory,
          Cache,
          Strategy,
          readonly [...Acc, W]
        >
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        }
    : Child["status"] extends "open"
      ? ExtendPathKey<"", Child["move"]> extends infer ChildKey extends string
        ? DfPnANDNode<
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
            Cache,
            Strategy
          > extends infer Sub extends DfPnNodeOutcome
          ? Sub extends {
              readonly kind: "mate";
              readonly witness: infer W extends DfPnProvedANDWitness;
              readonly cache: infer NC extends DfPnCache;
              readonly remainingBudget: infer NB extends NodeBudget;
            }
            ? VerifyDfPnRootFirstMoves<
                RootPos,
                ChildRemPly,
                Rest,
                NB,
                Rules,
                RootHistory,
                NC,
                Strategy,
                readonly [...Acc, W]
              >
            : Sub extends {
                  readonly kind: "node-limit";
                  readonly remainingBudget: infer NB extends NodeBudget;
                }
              ? { readonly kind: "node-limit"; readonly remainingBudget: NB }
              : Sub extends {
                    readonly kind: "internal-error";
                    readonly reason: infer R extends InternalErrorReason;
                    readonly remainingBudget: infer NB extends NodeBudget;
                  }
                ? {
                    readonly kind: "internal-error";
                    readonly reason: R;
                    readonly remainingBudget: NB;
                  }
                : VerifyDfPnRootFirstMoves<
                    RootPos,
                    ChildRemPly,
                    Rest,
                    Sub["remainingBudget"],
                    Rules,
                    RootHistory,
                    Sub["cache"],
                    Strategy,
                    Acc
                  >
          : never
        : never
      : // "no-mate" | "depth-limit" | "open-dl": pn = ∞ なのでこの深さでは詰まない
        VerifyDfPnRootFirstMoves<
          RootPos,
          ChildRemPly,
          Rest,
          Budget,
          Rules,
          RootHistory,
          Cache,
          Strategy,
          Acc
        >
  : {
      readonly kind: "ok";
      readonly provedWitnesses: Acc;
      readonly remainingBudget: Budget;
    };

type FindFirstProvedWitness<Children extends readonly DfPnChildEntry[]> =
  Children extends readonly [
    infer C extends DfPnChildEntry,
    ...infer Rest extends readonly DfPnChildEntry[],
  ]
    ? C extends {
        readonly status: "mate";
        readonly witness: infer W extends DfPnProvedANDWitness;
      }
      ? W
      : FindFirstProvedWitness<Rest>
    : never;

export type DfPnSubtreeProveOutcome =
  | {
      readonly kind: "mate";
      readonly depth: number;
      readonly winChild: DfPnProvedANDWitness;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "not-found";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * 5 手詰以上の内側攻め方ノードに対する最短性検証（純粋 df-pn のみで実行）。
 */
type DfPnSubtreeIDLoop<
  Pos extends Position,
  OrderedMoves extends readonly Move[],
  CurrentDepth extends number,
  MaxSubDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Strategy extends DfPnCacheStrategy,
> = Gt<CurrentDepth, MaxSubDepth> extends true
  ? { readonly kind: "not-found"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly kind: "node-limit"; readonly remainingBudget: Budget }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? Dec<CurrentDepth> extends infer ChildRem extends number
        ? InitFreshChildren<OrderedMoves> extends infer InitCs extends
            readonly DfPnChildEntry[]
          ? DfPnRootORLoop<
              Pos,
              ChildRem,
              AfterRoot,
              Rules,
              readonly [Pos, ...History],
              false,
              EmptyDfPnCache,
              Strategy,
              InitCs
            > extends infer Res extends DfPnRootORLoopOutcome
            ? Res extends {
                readonly kind: "mate";
                readonly children: infer DoneCs extends
                  readonly DfPnChildEntry[];
                readonly remainingBudget: infer NB extends NodeBudget;
              }
              ? FindFirstProvedWitness<DoneCs> extends infer Win extends
                  DfPnProvedANDWitness
                ? [Win] extends [never]
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: "unexpected-search-state";
                      readonly remainingBudget: NB;
                    }
                  : {
                      readonly kind: "mate";
                      readonly depth: CurrentDepth;
                      readonly winChild: Win;
                      readonly remainingBudget: NB;
                    }
                : {
                    readonly kind: "internal-error";
                    readonly reason: "unexpected-search-state";
                    readonly remainingBudget: NB;
                  }
              : Res extends {
                    readonly kind: "no-mate";
                    readonly remainingBudget: infer NB extends NodeBudget;
                  }
                ? { readonly kind: "not-found"; readonly remainingBudget: NB }
                : Res extends {
                      readonly kind: "node-limit";
                      readonly remainingBudget: infer NB extends NodeBudget;
                    }
                  ? { readonly kind: "node-limit"; readonly remainingBudget: NB }
                  : Res extends {
                        readonly kind: "internal-error";
                        readonly reason: infer R extends InternalErrorReason;
                        readonly remainingBudget: infer NB extends NodeBudget;
                      }
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: R;
                        readonly remainingBudget: NB;
                      }
                    : Add<CurrentDepth, 2> extends infer NextD extends number
                      ? DfPnSubtreeIDLoop<
                          Pos,
                          OrderedMoves,
                          NextD,
                          MaxSubDepth,
                          Res["remainingBudget"],
                          Rules,
                          History,
                          Strategy
                        >
                      : never
            : never
          : never
        : never
      : never;

export type DfPnProveShorterSubtree<
  Pos extends Position,
  MaxSubDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Strategy extends DfPnCacheStrategy,
> = GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
  readonly Move[]
  ? [RawMoves] extends [never]
    ? {
        readonly kind: "internal-error";
        readonly reason: "move-generation-failed";
        readonly remainingBudget: Budget;
      }
    : [RawMoves] extends [readonly []]
      ? { readonly kind: "not-found"; readonly remainingBudget: Budget }
      : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
            readonly Move[]
        ? [Ordered] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: Budget;
            }
          : DfPnSubtreeIDLoop<
              Pos,
              Ordered,
              1,
              MaxSubDepth,
              Budget,
              Rules,
              History,
              Strategy
            >
        : {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: Budget;
          }
  : {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly remainingBudget: Budget;
    };

export type { InitFreshChildren };

// =============================================================================
// 将棋ルールから独立した人工 AND/OR 木用の純粋 df-pn 単体検証エンジン（Section 11.2）
// =============================================================================

type ArtChild = {
  readonly id: string;
  readonly status: "open" | "open-dl" | "mate" | "no-mate" | "depth-limit";
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

type ArtCacheEntry = {
  readonly status: "open" | "open-dl" | "mate" | "no-mate" | "depth-limit";
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

type ArtCache = readonly (readonly [string, ArtCacheEntry])[];

type ArtLookup<C extends ArtCache, Id extends string> = C extends readonly [
  readonly [infer K extends string, infer V extends ArtCacheEntry],
  ...infer Rest extends ArtCache,
]
  ? [K] extends [Id]
    ? [Id] extends [K]
      ? { readonly hit: true; readonly entry: V }
      : ArtLookup<Rest, Id>
    : ArtLookup<Rest, Id>
  : { readonly hit: false };

type ArtUpsert<
  C extends ArtCache,
  Id extends string,
  E extends ArtCacheEntry,
  Acc extends ArtCache = readonly [],
> = C extends readonly [
  infer Item extends readonly [string, ArtCacheEntry],
  ...infer Rest extends ArtCache,
]
  ? Item[0] extends Id
    ? Id extends Item[0]
      ? readonly [readonly [Id, E], ...Acc, ...Rest]
      : ArtUpsert<Rest, Id, E, readonly [...Acc, Item]>
    : ArtUpsert<Rest, Id, E, readonly [...Acc, Item]>
  : readonly [readonly [Id, E], ...Acc];

type ArtInitChildren<
  Ids extends readonly string[],
  Cache extends ArtCache,
  UseCache extends boolean,
  Acc extends readonly ArtChild[] = readonly [],
> = Ids extends readonly [
  infer Id extends string,
  ...infer Rest extends readonly string[],
]
  ? UseCache extends true
    ? ArtLookup<Cache, Id> extends {
        readonly hit: true;
        readonly entry: infer E extends ArtCacheEntry;
      }
      ? ArtInitChildren<
          Rest,
          Cache,
          UseCache,
          readonly [
            ...Acc,
            { readonly id: Id; readonly status: E["status"]; readonly pn: E["pn"]; readonly dn: E["dn"] },
          ]
        >
      : ArtInitChildren<
          Rest,
          Cache,
          UseCache,
          readonly [...Acc, { readonly id: Id; readonly status: "open"; readonly pn: 1; readonly dn: 1 }]
        >
    : ArtInitChildren<
        Rest,
        Cache,
        UseCache,
        readonly [...Acc, { readonly id: Id; readonly status: "open"; readonly pn: 1; readonly dn: 1 }]
      >
  : Acc;

type ArtInspectOR<
  Cs extends readonly ArtChild[],
  Seen extends readonly ArtChild[] = readonly [],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  BestL extends readonly ArtChild[] = readonly [],
  Best extends ArtChild = never,
  BestR extends readonly ArtChild[] = readonly [],
  MinPN extends ProofNumber = PNInf,
  SecPN extends ProofNumber = PNInf,
  TotDN extends ProofNumber = 0,
  OtherDN extends ProofNumber = 0,
> = Cs extends readonly [
  infer C extends ArtChild,
  ...infer Rest extends readonly ArtChild[],
]
  ? C["status"] extends "mate"
    ? { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf }
    : C["status"] extends "open"
      ? PNAdd<TotDN, C["dn"]> extends infer NextTot extends ProofNumber
        ? HasOpen extends false
          ? ArtInspectOR<Rest, readonly [...Seen, C], true, HasOpenDL, HasDL, Seen, C, readonly [], C["pn"], PNInf, NextTot, TotDN>
          : PNLt<C["pn"], MinPN> extends true
            ? ArtInspectOR<Rest, readonly [...Seen, C], true, HasOpenDL, HasDL, Seen, C, readonly [], C["pn"], MinPN, NextTot, TotDN>
            : PNMin<SecPN, C["pn"]> extends infer NS extends ProofNumber
              ? PNAdd<OtherDN, C["dn"]> extends infer NO extends ProofNumber
                ? ArtInspectOR<Rest, readonly [...Seen, C], true, HasOpenDL, HasDL, BestL, Best, readonly [...BestR, C], MinPN, NS, NextTot, NO>
                : never
              : never
        : never
      : C["status"] extends "open-dl"
        ? PNAdd<TotDN, C["dn"]> extends infer NextTot extends ProofNumber
          ? PNAdd<OtherDN, C["dn"]> extends infer NO extends ProofNumber
            ? ArtInspectOR<Rest, readonly [...Seen, C], HasOpen, true, HasDL, BestL, Best, HasOpen extends true ? readonly [...BestR, C] : BestR, MinPN, SecPN, NextTot, NO>
            : never
          : never
        : C["status"] extends "depth-limit"
          ? ArtInspectOR<Rest, readonly [...Seen, C], HasOpen, HasOpenDL, true, BestL, Best, HasOpen extends true ? readonly [...BestR, C] : BestR, MinPN, SecPN, TotDN, OtherDN>
          : ArtInspectOR<Rest, readonly [...Seen, C], HasOpen, HasOpenDL, HasDL, BestL, Best, HasOpen extends true ? readonly [...BestR, C] : BestR, MinPN, SecPN, TotDN, OtherDN>
  : HasOpen extends true
    ? { readonly status: "open"; readonly pn: MinPN; readonly dn: TotDN; readonly best: Best; readonly left: BestL; readonly right: BestR; readonly sec: SecPN; readonly other: OtherDN }
    : HasDL extends true
      ? { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
      : HasOpenDL extends true
        ? ArtPickOpenDLOR<Seen>
        : { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 };

type ArtPickOpenDLOR<
  Cs extends readonly ArtChild[],
  Seen extends readonly ArtChild[] = readonly [],
  HasBest extends boolean = false,
  BestL extends readonly ArtChild[] = readonly [],
  Best extends ArtChild = never,
  BestR extends readonly ArtChild[] = readonly [],
  MinDN extends ProofNumber = PNInf,
  TotDN extends ProofNumber = 0,
  OtherDN extends ProofNumber = 0,
> = Cs extends readonly [
  infer C extends ArtChild,
  ...infer Rest extends readonly ArtChild[],
]
  ? C["status"] extends "open-dl"
    ? PNAdd<TotDN, C["dn"]> extends infer NT extends ProofNumber
      ? HasBest extends false
        ? ArtPickOpenDLOR<Rest, readonly [...Seen, C], true, Seen, C, readonly [], C["dn"], NT, TotDN>
        : PNLt<C["dn"], MinDN> extends true
          ? ArtPickOpenDLOR<Rest, readonly [...Seen, C], true, Seen, C, readonly [], C["dn"], NT, TotDN>
          : PNAdd<OtherDN, C["dn"]> extends infer NO extends ProofNumber
            ? ArtPickOpenDLOR<Rest, readonly [...Seen, C], true, BestL, Best, readonly [...BestR, C], MinDN, NT, NO>
            : never
      : never
    : ArtPickOpenDLOR<Rest, readonly [...Seen, C], HasBest, BestL, Best, HasBest extends true ? readonly [...BestR, C] : BestR, MinDN, TotDN, OtherDN>
  : { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: TotDN; readonly best: Best; readonly left: BestL; readonly right: BestR; readonly other: OtherDN };

type ArtInspectAND<
  Cs extends readonly ArtChild[],
  Seen extends readonly ArtChild[] = readonly [],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  HasBest extends boolean = false,
  BestL extends readonly ArtChild[] = readonly [],
  Best extends ArtChild = never,
  BestR extends readonly ArtChild[] = readonly [],
  MinDN extends ProofNumber = PNInf,
  SecDN extends ProofNumber = PNInf,
  TotPN extends ProofNumber = 0,
  OtherPN extends ProofNumber = 0,
> = Cs extends readonly [
  infer C extends ArtChild,
  ...infer Rest extends readonly ArtChild[],
]
  ? C["status"] extends "no-mate"
    ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 }
    : C["status"] extends "mate"
      ? ArtInspectAND<Rest, readonly [...Seen, C], HasOpen, HasOpenDL, HasDL, HasBest, BestL, Best, HasBest extends true ? readonly [...BestR, C] : BestR, MinDN, SecDN, TotPN, OtherPN>
      : C["status"] extends "open" | "open-dl"
        ? PNAdd<TotPN, C["pn"]> extends infer NT extends ProofNumber
          ? (C["status"] extends "open" ? true : HasOpen) extends infer NHO extends boolean
            ? (C["status"] extends "open-dl" ? true : HasOpenDL) extends infer NHDL extends boolean
              ? HasBest extends false
                ? ArtInspectAND<Rest, readonly [...Seen, C], NHO, NHDL, HasDL, true, Seen, C, readonly [], C["dn"], PNInf, NT, TotPN>
                : PNLt<C["dn"], MinDN> extends true
                  ? ArtInspectAND<Rest, readonly [...Seen, C], NHO, NHDL, HasDL, true, Seen, C, readonly [], C["dn"], MinDN, NT, TotPN>
                  : PNMin<SecDN, C["dn"]> extends infer NS extends ProofNumber
                    ? PNAdd<OtherPN, C["pn"]> extends infer NO extends ProofNumber
                      ? ArtInspectAND<Rest, readonly [...Seen, C], NHO, NHDL, HasDL, true, BestL, Best, readonly [...BestR, C], MinDN, NS, NT, NO>
                      : never
                    : never
              : never
            : never
          : never
        : ArtInspectAND<Rest, readonly [...Seen, C], HasOpen, HasOpenDL, true, HasBest, BestL, Best, HasBest extends true ? readonly [...BestR, C] : BestR, MinDN, SecDN, PNInf, PNInf>
  : HasDL extends true
    ? HasBest extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: MinDN; readonly best: Best; readonly left: BestL; readonly right: BestR; readonly sec: SecDN; readonly other: PNInf }
      : { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
    : HasOpenDL extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: MinDN; readonly best: Best; readonly left: BestL; readonly right: BestR; readonly sec: SecDN; readonly other: PNInf }
      : HasOpen extends true
        ? { readonly status: "open"; readonly pn: TotPN; readonly dn: MinDN; readonly best: Best; readonly left: BestL; readonly right: BestR; readonly sec: SecDN; readonly other: OtherPN }
        : { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf };

type ArtStore<
  Cache extends ArtCache,
  Id extends string,
  E extends ArtCacheEntry,
  UseCache extends boolean,
> = UseCache extends true ? ArtUpsert<Cache, Id, E> : Cache;

type ArtORLoop<
  Spec extends ArtificialDfPnSpec,
  Id extends string,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean,
  UseCache extends boolean,
  Cache extends ArtCache,
  Trace extends readonly string[],
  Cutoffs extends readonly 1[],
  Cs extends readonly ArtChild[],
> = ArtInspectOR<Cs> extends infer I
  ? I extends { readonly status: infer S extends "mate" | "no-mate" | "depth-limit"; readonly pn: infer P extends ProofNumber; readonly dn: infer D extends ProofNumber }
    ? { readonly status: S; readonly pn: P; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: S; readonly pn: P; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
    : I extends { readonly status: "open"; readonly pn: infer P extends ProofNumber; readonly dn: infer D extends ProofNumber; readonly best: infer B extends ArtChild; readonly left: infer L extends readonly ArtChild[]; readonly right: infer R extends readonly ArtChild[]; readonly sec: infer Sec extends ProofNumber; readonly other: infer Oth extends ProofNumber }
      ? IsThresholdExceeded<P, D, ThPN, ThDN> extends true
        ? { readonly status: "open"; readonly pn: P; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open"; readonly pn: P; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: readonly [...Cutoffs, 1] }
        : ArtSearchNode<Spec, B["id"], ComputeORChildThPN<ThPN, Sec>, ComputeORChildThDN<ThDN, Oth>, Budget, AllowOpenDL, UseCache, Cache, Trace, Cutoffs> extends infer Sub
          ? Sub extends { readonly status: "node-limit" | "internal-error" }
            ? Sub
            : Sub extends { readonly status: infer CS extends ArtChild["status"]; readonly pn: infer CP extends ProofNumber; readonly dn: infer CD extends ProofNumber; readonly cache: infer NC extends ArtCache; readonly remainingBudget: infer NB extends NodeBudget; readonly expandedOrder: infer NT extends readonly string[]; readonly thresholdCutoffs: infer NK extends readonly 1[] }
              ? ArtORLoop<Spec, Id, ThPN, ThDN, NB, AllowOpenDL, UseCache, NC, NT, NK, readonly [...L, { readonly id: B["id"]; readonly status: CS; readonly pn: CP; readonly dn: CD }, ...R]>
              : never
          : never
      : I extends { readonly status: "open-dl"; readonly dn: infer D extends ProofNumber; readonly best: infer B extends ArtChild; readonly left: infer L extends readonly ArtChild[]; readonly right: infer R extends readonly ArtChild[]; readonly other: infer Oth extends ProofNumber }
        ? AllowOpenDL extends false
          ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
          : (ThDN extends PNInf ? false : PNLt<D, ThDN> extends true ? false : true) extends true
            ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: readonly [...Cutoffs, 1] }
            : ArtSearchNode<Spec, B["id"], PNInf, ComputeORChildThDN<ThDN, Oth>, Budget, true, UseCache, Cache, Trace, Cutoffs> extends infer Sub
              ? Sub extends { readonly status: "node-limit" | "internal-error" }
                ? Sub
                : Sub extends { readonly status: infer CS extends ArtChild["status"]; readonly pn: infer CP extends ProofNumber; readonly dn: infer CD extends ProofNumber; readonly cache: infer NC extends ArtCache; readonly remainingBudget: infer NB extends NodeBudget; readonly expandedOrder: infer NT extends readonly string[]; readonly thresholdCutoffs: infer NK extends readonly 1[] }
                  ? ArtORLoop<Spec, Id, ThPN, ThDN, NB, true, UseCache, NC, NT, NK, readonly [...L, { readonly id: B["id"]; readonly status: CS; readonly pn: CP; readonly dn: CD }, ...R]>
                  : never
              : never
        : never
  : never;

type ArtANDLoop<
  Spec extends ArtificialDfPnSpec,
  Id extends string,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean,
  UseCache extends boolean,
  Cache extends ArtCache,
  Trace extends readonly string[],
  Cutoffs extends readonly 1[],
  Cs extends readonly ArtChild[],
> = ArtInspectAND<Cs> extends infer I
  ? I extends { readonly status: infer S extends "mate" | "no-mate" | "depth-limit"; readonly pn: infer P extends ProofNumber; readonly dn: infer D extends ProofNumber }
    ? { readonly status: S; readonly pn: P; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: S; readonly pn: P; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
    : I extends { readonly status: "open"; readonly pn: infer P extends ProofNumber; readonly dn: infer D extends ProofNumber; readonly best: infer B extends ArtChild; readonly left: infer L extends readonly ArtChild[]; readonly right: infer R extends readonly ArtChild[]; readonly sec: infer Sec extends ProofNumber; readonly other: infer Oth extends ProofNumber }
      ? IsThresholdExceeded<P, D, ThPN, ThDN> extends true
        ? { readonly status: "open"; readonly pn: P; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open"; readonly pn: P; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: readonly [...Cutoffs, 1] }
        : ArtSearchNode<Spec, B["id"], ComputeANDChildThPN<ThPN, Oth>, ComputeANDChildThDN<ThDN, Sec>, Budget, AllowOpenDL, UseCache, Cache, Trace, Cutoffs> extends infer Sub
          ? Sub extends { readonly status: "node-limit" | "internal-error" }
            ? Sub
            : Sub extends { readonly status: infer CS extends ArtChild["status"]; readonly pn: infer CP extends ProofNumber; readonly dn: infer CD extends ProofNumber; readonly cache: infer NC extends ArtCache; readonly remainingBudget: infer NB extends NodeBudget; readonly expandedOrder: infer NT extends readonly string[]; readonly thresholdCutoffs: infer NK extends readonly 1[] }
              ? ArtANDLoop<Spec, Id, ThPN, ThDN, NB, AllowOpenDL, UseCache, NC, NT, NK, readonly [...L, { readonly id: B["id"]; readonly status: CS; readonly pn: CP; readonly dn: CD }, ...R]>
              : never
          : never
      : I extends { readonly status: "open-dl"; readonly dn: infer D extends ProofNumber; readonly best: infer B extends ArtChild; readonly left: infer L extends readonly ArtChild[]; readonly right: infer R extends readonly ArtChild[]; readonly sec: infer Sec extends ProofNumber }
        ? AllowOpenDL extends false
          ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
          : (ThDN extends PNInf ? false : PNLt<D, ThDN> extends true ? false : true) extends true
            ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D; readonly cache: ArtStore<Cache, Id, { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: D }, UseCache>; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: readonly [...Cutoffs, 1] }
            : ArtSearchNode<Spec, B["id"], PNInf, ComputeANDChildThDN<ThDN, Sec>, Budget, true, UseCache, Cache, Trace, Cutoffs> extends infer Sub
              ? Sub extends { readonly status: "node-limit" | "internal-error" }
                ? Sub
                : Sub extends { readonly status: infer CS extends ArtChild["status"]; readonly pn: infer CP extends ProofNumber; readonly dn: infer CD extends ProofNumber; readonly cache: infer NC extends ArtCache; readonly remainingBudget: infer NB extends NodeBudget; readonly expandedOrder: infer NT extends readonly string[]; readonly thresholdCutoffs: infer NK extends readonly 1[] }
                  ? ArtANDLoop<Spec, Id, ThPN, ThDN, NB, true, UseCache, NC, NT, NK, readonly [...L, { readonly id: B["id"]; readonly status: CS; readonly pn: CP; readonly dn: CD }, ...R]>
                  : never
              : never
        : never
  : never;

type ArtSearchNode<
  Spec extends ArtificialDfPnSpec,
  Id extends string,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean,
  UseCache extends boolean,
  Cache extends ArtCache,
  Trace extends readonly string[],
  Cutoffs extends readonly 1[],
> = IsBudgetExhausted<Budget> extends true
  ? { readonly status: "node-limit"; readonly remainingBudget: Budget; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
  : ConsumeNode<Budget> extends infer NB extends NodeBudget
    ? Id extends keyof Spec
      ? Spec[Id] extends infer S extends ArtificialDfPnSpecNode
        ? S extends { readonly kind: "mate" }
          ? { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf; readonly cache: ArtStore<Cache, Id, { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf }, UseCache>; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
          : S extends { readonly kind: "no-mate" }
            ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0; readonly cache: ArtStore<Cache, Id, { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 }, UseCache>; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
            : S extends { readonly kind: "depth-limit" }
              ? { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0; readonly cache: ArtStore<Cache, Id, { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }, UseCache>; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
              : S extends { readonly kind: "internal-error"; readonly reason: infer R extends InternalErrorReason }
                ? { readonly status: "internal-error"; readonly reason: R; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
                : S extends { readonly kind: "expand"; readonly role: infer Role extends "or" | "and"; readonly children: infer CIds extends readonly string[] }
                  ? [CIds] extends [readonly []]
                    ? Role extends "or"
                      ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0; readonly cache: Cache; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
                      : { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf; readonly cache: Cache; readonly remainingBudget: NB; readonly expandedOrder: readonly [...Trace, Id]; readonly thresholdCutoffs: Cutoffs }
                    : ArtInitChildren<CIds, Cache, UseCache> extends infer Cs extends readonly ArtChild[]
                      ? Role extends "or"
                        ? ArtORLoop<Spec, Id, ThPN, ThDN, NB, AllowOpenDL, UseCache, Cache, readonly [...Trace, Id], Cutoffs, Cs>
                        : ArtANDLoop<Spec, Id, ThPN, ThDN, NB, AllowOpenDL, UseCache, Cache, readonly [...Trace, Id], Cutoffs, Cs>
                      : never
                  : never
        : never
      : { readonly status: "internal-error"; readonly reason: "unexpected-search-state"; readonly remainingBudget: NB; readonly expandedOrder: Trace; readonly thresholdCutoffs: Cutoffs }
    : never;

/**
 * 将棋ルールから独立した人工 AND/OR 木に対する df-pn 実行器（単体テスト用）。
 * `expandedOrder`（訪問・再展開列）と `thresholdCutoffs["length"]`（閾値中断回数）を返し、
 * PN-search との結果一致・キャッシュ有無による挙動比較・閾値切り替えを厳密検証できる。
 */
export type RunArtificialDfPn<
  Spec extends ArtificialDfPnSpec,
  RootId extends string,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean = true,
  UseCache extends boolean = true,
  ThPN extends ProofNumber = PNInf,
  ThDN extends ProofNumber = PNInf,
> = ArtSearchNode<
  Spec,
  RootId,
  ThPN,
  ThDN,
  Budget,
  AllowOpenDL,
  UseCache,
  readonly [],
  readonly [],
  readonly []
>;
