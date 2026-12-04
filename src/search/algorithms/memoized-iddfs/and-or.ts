import type { Dec, Gt, Inc, IsPositive, Lt, Sub } from "../../../core/arithmetic";
import type { Or } from "../../../core/boolean";
import type { Hand, TotalHandCount } from "../../../position/hand";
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
  DefenseVariation,
  InternalErrorOutcome,
  MateSearchOutcome,
  SearchOutcome,
  SearchRulesMode,
  SolutionEntry,
  UnknownReason,
} from "../../types";
import type { LookupCache, StoreCache } from "./cache";
import type {
  ExtendHistoryKey,
  GlobalCacheKey,
  PositionKey,
  ScopedCacheKey,
} from "./position-key";
import type {
  EmptyCache,
  MemoNodeResult,
  MemoRootDefendOutcome,
  MemoRootDefendResult,
  MemoRootResult,
  TranspositionTable,
} from "./types";

type HasExtraPiecesForHand<H extends Hand> = IsPositive<TotalHandCount<H>>;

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

type BuildSolutionEntry<
  FirstMove extends Move,
  Cand extends MateSearchOutcome,
> = {
  firstMove: FirstMove;
  mateIn: Cand["length"];
  line: Cand["line"];
  remainingAttackerHand: Cand["remainingAttackerHand"];
  hasExtraPieces: HasExtraPiecesForHand<Cand["remainingAttackerHand"]>;
};

/**
 * ノード計算結果を置換表へ安全登録しつつ `MemoNodeResult` を返すヘルパー。
 */
type FinishMemoNode<
  GKey extends string,
  HKey extends string,
  RemainingPly extends number,
  Res extends MemoNodeResult,
> = {
  readonly outcome: Res["outcome"];
  readonly hitRepetition: Res["hitRepetition"];
  readonly cache: StoreCache<
    Res["cache"],
    GKey,
    HKey,
    Res["outcome"],
    RemainingPly,
    Res["hitRepetition"]
  >;
};

/**
 * 攻め方（OR ノード）の王手候補タプル評価ディスパッチ。
 */
export type DispatchMemoAttackMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Moves extends readonly Move[],
  Cache extends TranspositionTable,
> = [Moves] extends [never]
  ? {
      readonly outcome: {
        readonly kind: "internal-error";
        readonly reason: "move-generation-failed";
        readonly remainingBudget: NextBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : [Moves] extends [readonly []]
    ? {
        readonly outcome: {
          readonly kind: "no-mate";
          readonly remainingBudget: NextBudget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      }
    : [RemainingPly] extends [0]
      ? {
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: "depth-limit";
            readonly remainingBudget: NextBudget;
          };
          readonly hitRepetition: false;
          readonly cache: Cache;
        }
      : MemoAttackLoop<
          Pos,
          RemainingPly,
          NextBudget,
          Rules,
          readonly [Pos, ...History],
          HistoryKey,
          Moves,
          Cache
        >;

/**
 * 玉方（AND ノード）の有効応手タプル評価ディスパッチ。
 */
export type DispatchMemoDefenseMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Replies extends readonly Move[],
  Cache extends TranspositionTable,
> = [Replies] extends [never]
  ? {
      readonly outcome: {
        readonly kind: "internal-error";
        readonly reason: "move-generation-failed";
        readonly remainingBudget: NextBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : [Replies] extends [readonly []]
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
      }
    : MemoDefendLoop<
        Pos,
        RemainingPly,
        NextBudget,
        Rules,
        History,
        HistoryKey,
        Replies,
        Cache
      >;

/**
 * メモ化付き非ルート攻め方（OR ノード）候補手ループ。
 * 子ノードで更新された置換表 `NextCache` を後続兄弟手へ逐次引き継ぐ。
 */
export type MemoAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Moves extends readonly Move[],
  Cache extends TranspositionTable,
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
        }
      : MemoDefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            HistoryKey,
            Cache
          > extends infer ChildRes extends MemoNodeResult
        ? ChildRes["outcome"] extends infer Res extends SearchOutcome
          ? [Res] extends [never]
            ? {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: Budget;
                };
                readonly hitRepetition: false;
                readonly cache: ChildRes["cache"];
              }
            : Res extends InternalErrorOutcome
              ? {
                  readonly outcome: Res;
                  readonly hitRepetition: false;
                  readonly cache: ChildRes["cache"];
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
                            }
                          : MemoAttackLoop<
                              Pos,
                              TighterPly,
                              Res["remainingBudget"],
                              Rules,
                              History,
                              HistoryKey,
                              Rest,
                              ChildRes["cache"],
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
                          }
                      : {
                          readonly outcome: {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly remainingBudget: Res["remainingBudget"];
                          };
                          readonly hitRepetition: false;
                          readonly cache: ChildRes["cache"];
                        }
                  : {
                      readonly outcome: {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: Res["remainingBudget"];
                      };
                      readonly hitRepetition: false;
                      readonly cache: ChildRes["cache"];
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
                      }
                    : MemoAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        BestMate,
                        MergeUnknownReason<UnknownAcc, Reason>,
                        Or<HitRepAcc, ChildRes["hitRepetition"]>
                      >
                  : Res extends { readonly kind: "no-mate" }
                    ? MemoAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        BestMate,
                        UnknownAcc,
                        Or<HitRepAcc, ChildRes["hitRepetition"]>
                      >
                    : {
                        readonly outcome: {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly remainingBudget: Budget;
                        };
                        readonly hitRepetition: false;
                        readonly cache: ChildRes["cache"];
                      }
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
              };
              readonly hitRepetition: false;
              readonly cache: ChildRes["cache"];
            }
        : {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      }
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
        }
      : {
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: UnknownAcc;
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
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
      };

type ExpandMemoAttackNode<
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
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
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
          }
        : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
          ? DispatchMemoAttackMoves<
              Pos,
              RemainingPly,
              NextBudget,
              Rules,
              History,
              ExtendHistoryKey<HistoryKey, PosKey>,
              Moves,
              Cache
            > extends infer EvalRes extends MemoNodeResult
            ? FinishMemoNode<GKey, HKey, RemainingPly, EvalRes>
            : {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                };
                readonly hitRepetition: false;
                readonly cache: Cache;
              }
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              };
              readonly hitRepetition: false;
              readonly cache: Cache;
            }
      : {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: NextBudget;
          };
          readonly hitRepetition: false;
          readonly cache: Cache;
        }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      };

/**
 * メモ化付き非ルート攻め方（OR ノード）の評価。
 * 1. 連続王手の千日手判定を最優先で行い、該当時はキャッシュ参照・予算消費せず `no-mate (hitRepetition: true)` を返す。
 * 2. 置換表（`GKey` → `HKey`）を参照し、安全なヒット時はノード予算を消費せず即座に再利用する。
 * 3. ミス時のみ 1 ノード消費して展開し、確定・安全な結果を置換表へ登録する。
 */
export type MemoAttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
  HistoryKey extends string = "",
  Cache extends TranspositionTable = EmptyCache,
> = IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
  ? {
      readonly outcome: {
        readonly kind: "no-mate";
        readonly remainingBudget: Budget;
      };
      readonly hitRepetition: true;
      readonly cache: Cache;
    }
  : PositionKey<Pos, Rules> extends infer PosKey extends string
    ? GlobalCacheKey<PosKey> extends infer GKey extends string
      ? ScopedCacheKey<HistoryKey, PosKey> extends infer HKey extends string
        ? LookupCache<Cache, GKey, HKey, RemainingPly, Budget> extends infer Hit
          ? Hit extends {
              readonly hit: true;
              readonly outcome: infer HitOutcome extends SearchOutcome;
              readonly hitRepetition: infer HitRep extends boolean;
            }
            ? {
                readonly outcome: HitOutcome;
                readonly hitRepetition: HitRep;
                readonly cache: Cache;
              }
            : ExpandMemoAttackNode<
                Pos,
                PosKey,
                GKey,
                HKey,
                RemainingPly,
                Budget,
                Rules,
                History,
                HistoryKey,
                Cache
              >
          : ExpandMemoAttackNode<
              Pos,
              PosKey,
              GKey,
              HKey,
              RemainingPly,
              Budget,
              Rules,
              History,
              HistoryKey,
              Cache
            >
        : never
      : never
    : never;

/**
 * メモ化付き非ルート玉方（AND ノード）の応手ループ。
 * - いずれかの応手が `no-mate` を返した場合、その応手の `hitRepetition` を保持したまま即座に早期終了する
 *   （千日手非依存の逃れが見つかれば、先行応手が千日手に触れていても逃れ自体は履歴非依存となる）。
 */
export type MemoDefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Replies extends readonly Move[],
  Cache extends TranspositionTable,
  WorstMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
  HitRepAcc extends boolean = false,
> = Replies extends readonly [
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
        }
      : MemoAttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            HistoryKey,
            Cache
          > extends infer ChildRes extends MemoNodeResult
        ? ChildRes["outcome"] extends infer Res extends SearchOutcome
          ? [Res] extends [never]
            ? {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: Budget;
                };
                readonly hitRepetition: false;
                readonly cache: ChildRes["cache"];
              }
            : Res extends InternalErrorOutcome
              ? {
                  readonly outcome: Res;
                  readonly hitRepetition: false;
                  readonly cache: ChildRes["cache"];
                }
              : Res extends { readonly kind: "no-mate" }
                ? {
                    readonly outcome: {
                      readonly kind: "no-mate";
                      readonly remainingBudget: Res["remainingBudget"];
                    };
                    readonly hitRepetition: ChildRes["hitRepetition"];
                    readonly cache: ChildRes["cache"];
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
                      }
                    : MemoDefendLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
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
                      ? MemoDefendLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          History,
                          HistoryKey,
                          Rest,
                          ChildRes["cache"],
                          PickLongerMate<WorstMate, Cand>,
                          UnknownAcc,
                          Or<HitRepAcc, ChildRes["hitRepetition"]>
                        >
                      : {
                          readonly outcome: {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly remainingBudget: Res["remainingBudget"];
                          };
                          readonly hitRepetition: false;
                          readonly cache: ChildRes["cache"];
                        }
                    : {
                        readonly outcome: {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly remainingBudget: Budget;
                        };
                        readonly hitRepetition: false;
                        readonly cache: ChildRes["cache"];
                      }
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
              };
              readonly hitRepetition: false;
              readonly cache: ChildRes["cache"];
            }
        : {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      }
  : [UnknownAcc] extends [never]
    ? [WorstMate] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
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
        }
    : {
        readonly outcome: {
          readonly kind: "unknown";
          readonly reason: UnknownAcc;
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: HitRepAcc;
        readonly cache: Cache;
      };

/**
 * 残深さ 0（葉ノード）の玉方終端判定。
 * 共通の高速詰み判定（`EvaluateCheckmateInCheckUnchecked`）を直接実行する。
 */
type EvaluateLeafDefendNode<
  Pos extends Position,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Cache extends TranspositionTable,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
      ? [LeafOutcome] extends [never]
        ? {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: NextBudget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          }
        : LeafOutcome extends { status: "checkmate" }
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
            }
          : LeafOutcome extends { status: "not-checkmate" }
            ? {
                readonly outcome: {
                  readonly kind: "unknown";
                  readonly reason: "depth-limit";
                  readonly remainingBudget: NextBudget;
                };
                readonly hitRepetition: false;
                readonly cache: Cache;
              }
            : {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly remainingBudget: NextBudget;
                };
                readonly hitRepetition: false;
                readonly cache: Cache;
              }
      : {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: NextBudget;
          };
          readonly hitRepetition: false;
          readonly cache: Cache;
        }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      };

/**
 * メモ化付き非ルート玉方（AND ノード）の評価。
 * - 王手がかかっていない場合は予算・キャッシュを使わず即 `no-mate`。
 * - `RemainingPly = 0` の葉ノードではキー生成・キャッシュ肥大化を避けるため軽量葉判定を直接行う。
 * - `RemainingPly >= 2` の内部玉方ノードでは置換表（`GKey` → `HKey`）を参照・更新する。
 */
type ExpandMemoDefendNodeDirect<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Cache extends TranspositionTable,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends readonly Move[]
      ? [RawReplies] extends [never]
        ? {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: NextBudget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          }
        : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
          ? DispatchMemoDefenseMoves<
              Pos,
              RemainingPly,
              NextBudget,
              Rules,
              History,
              HistoryKey,
              Replies,
              Cache
            >
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              };
              readonly hitRepetition: false;
              readonly cache: Cache;
            }
      : {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: NextBudget;
          };
          readonly hitRepetition: false;
          readonly cache: Cache;
        }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      };

export type MemoDefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
  HistoryKey extends string = "",
  Cache extends TranspositionTable = EmptyCache,
> = IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
  ? {
      readonly outcome: {
        readonly kind: "no-mate";
        readonly remainingBudget: Budget;
      };
      readonly hitRepetition: false;
      readonly cache: Cache;
    }
  : [RemainingPly] extends [0]
    ? EvaluateLeafDefendNode<Pos, Budget, Rules, Cache>
    : ExpandMemoDefendNodeDirect<
        Pos,
        RemainingPly,
        Budget,
        Rules,
        History,
        HistoryKey,
        Cache
      >;

/**
 * ルート直下玉方ノードの応手ループ（`IncludeVariations = true` 時専用）。
 * 各応手後の `MemoAttackNode` で置換表を共有・活用しつつ、全応手の変化手順を漏れなく収集する。
 */
export type MemoRootDefendLoop<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  Replies extends readonly Move[],
  Cache extends TranspositionTable,
  WorstMate extends MateSearchOutcome | never = never,
  Variations extends readonly DefenseVariation[] = readonly [],
  UnknownAcc extends UnknownReason | never = never,
  HitRepAcc extends boolean = false,
> = Replies extends readonly [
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
        }
      : MemoAttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            HistoryKey,
            Cache
          > extends infer ChildRes extends MemoNodeResult
        ? ChildRes["outcome"] extends infer Res extends SearchOutcome
          ? [Res] extends [never]
            ? {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: Budget;
                };
                readonly hitRepetition: false;
                readonly cache: ChildRes["cache"];
              }
            : Res extends InternalErrorOutcome
              ? {
                  readonly outcome: Res;
                  readonly hitRepetition: false;
                  readonly cache: ChildRes["cache"];
                }
              : Res extends { readonly kind: "no-mate" }
                ? {
                    readonly outcome: {
                      readonly kind: "no-mate";
                      readonly remainingBudget: Res["remainingBudget"];
                    };
                    readonly hitRepetition: ChildRes["hitRepetition"];
                    readonly cache: ChildRes["cache"];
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
                      }
                    : MemoRootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        WorstMate,
                        Variations,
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
                      ? MemoRootDefendLoop<
                          Pos,
                          FirstMove,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          History,
                          HistoryKey,
                          Rest,
                          ChildRes["cache"],
                          PickLongerMate<WorstMate, Cand>,
                          readonly [
                            ...Variations,
                            {
                              reply: M;
                              mateIn: Inc<Cand["length"]>;
                              line: readonly [FirstMove, M, ...Res["line"]];
                              remainingAttackerHand: Res["remainingAttackerHand"];
                            },
                          ],
                          UnknownAcc,
                          Or<HitRepAcc, ChildRes["hitRepetition"]>
                        >
                      : {
                          readonly outcome: {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly remainingBudget: Res["remainingBudget"];
                          };
                          readonly hitRepetition: false;
                          readonly cache: ChildRes["cache"];
                        }
                    : {
                        readonly outcome: {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly remainingBudget: Budget;
                        };
                        readonly hitRepetition: false;
                        readonly cache: ChildRes["cache"];
                      }
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
              };
              readonly hitRepetition: false;
              readonly cache: ChildRes["cache"];
            }
        : {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      }
  : [UnknownAcc] extends [never]
    ? [WorstMate] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
        }
      : {
          readonly outcome: {
            readonly kind: "mate";
            readonly length: WorstMate["length"];
            readonly line: WorstMate["line"];
            readonly variations: Variations;
            readonly remainingBudget: Budget;
            readonly remainingAttackerHand: WorstMate["remainingAttackerHand"];
          };
          readonly hitRepetition: HitRepAcc;
          readonly cache: Cache;
        }
    : {
        readonly outcome: {
          readonly kind: "unknown";
          readonly reason: UnknownAcc;
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: HitRepAcc;
        readonly cache: Cache;
      };

type MemoRootDefendNode<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  HistoryKey extends string,
  IncludeVariations extends boolean,
  Cache extends TranspositionTable,
> = [IncludeVariations] extends [false]
  ? MemoDefendNode<
      Pos,
      RemainingPly,
      Budget,
      Rules,
      History,
      HistoryKey,
      Cache
    > extends infer DefRes extends MemoNodeResult
    ? DefRes["outcome"] extends infer Res extends SearchOutcome
      ? [Res] extends [never]
        ? {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: false;
            readonly cache: DefRes["cache"];
          }
        : Res extends MateSearchOutcome
          ? {
              readonly outcome: {
                readonly kind: "mate";
                readonly length: Res["length"];
                readonly line: Res["line"];
                readonly variations: readonly [];
                readonly remainingBudget: Res["remainingBudget"];
                readonly remainingAttackerHand: Res["remainingAttackerHand"];
              };
              readonly hitRepetition: DefRes["hitRepetition"];
              readonly cache: DefRes["cache"];
            }
          : {
              readonly outcome: Res;
              readonly hitRepetition: DefRes["hitRepetition"];
              readonly cache: DefRes["cache"];
            }
      : {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: Budget;
          };
          readonly hitRepetition: false;
          readonly cache: DefRes["cache"];
        }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
      }
  : IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
    ? {
        readonly outcome: {
          readonly kind: "no-mate";
          readonly remainingBudget: Budget;
        };
        readonly hitRepetition: false;
        readonly cache: Cache;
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
        }
      : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
        ? [RemainingPly] extends [0]
          ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
            ? [LeafOutcome] extends [never]
              ? {
                  readonly outcome: {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly remainingBudget: NextBudget;
                  };
                  readonly hitRepetition: false;
                  readonly cache: Cache;
                }
              : LeafOutcome extends { status: "checkmate" }
                ? {
                    readonly outcome: {
                      readonly kind: "mate";
                      readonly length: 0;
                      readonly line: readonly [];
                      readonly variations: readonly [];
                      readonly remainingBudget: NextBudget;
                      readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                    };
                    readonly hitRepetition: false;
                    readonly cache: Cache;
                  }
                : LeafOutcome extends { status: "not-checkmate" }
                  ? {
                      readonly outcome: {
                        readonly kind: "unknown";
                        readonly reason: "depth-limit";
                        readonly remainingBudget: NextBudget;
                      };
                      readonly hitRepetition: false;
                      readonly cache: Cache;
                    }
                  : {
                      readonly outcome: {
                        readonly kind: "internal-error";
                        readonly reason: "move-generation-failed";
                        readonly remainingBudget: NextBudget;
                      };
                      readonly hitRepetition: false;
                      readonly cache: Cache;
                    }
            : {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly remainingBudget: NextBudget;
                };
                readonly hitRepetition: false;
                readonly cache: Cache;
              }
          : EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends readonly Move[]
            ? [RawReplies] extends [never]
              ? {
                  readonly outcome: {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly remainingBudget: NextBudget;
                  };
                  readonly hitRepetition: false;
                  readonly cache: Cache;
                }
              : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
                ? [Replies] extends [never]
                  ? {
                      readonly outcome: {
                        readonly kind: "internal-error";
                        readonly reason: "move-generation-failed";
                        readonly remainingBudget: NextBudget;
                      };
                      readonly hitRepetition: false;
                      readonly cache: Cache;
                    }
                  : [Replies] extends [readonly []]
                    ? {
                        readonly outcome: {
                          readonly kind: "mate";
                          readonly length: 0;
                          readonly line: readonly [];
                          readonly variations: readonly [];
                          readonly remainingBudget: NextBudget;
                          readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                        };
                        readonly hitRepetition: false;
                        readonly cache: Cache;
                      }
                    : MemoRootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        NextBudget,
                        Rules,
                        History,
                        HistoryKey,
                        Replies,
                        Cache
                      >
                : {
                    readonly outcome: {
                      readonly kind: "internal-error";
                      readonly reason: "move-generation-failed";
                      readonly remainingBudget: NextBudget;
                    };
                    readonly hitRepetition: false;
                    readonly cache: Cache;
                  }
            : {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly remainingBudget: NextBudget;
                };
                readonly hitRepetition: false;
                readonly cache: Cache;
              }
        : {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly hitRepetition: false;
            readonly cache: Cache;
          };

/**
 * メモ化付きルート攻め方ノードのループ。
 * すべての初手候補へ置換表を逐次引き継ぎ、最終的な更新済み置換表を反復深化の次段階へ返す。
 */
export type MemoRootAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  History extends PositionHistory,
  HistoryKey extends string,
  Moves extends readonly Move[],
  Cache extends TranspositionTable,
  BestMate extends MateSearchOutcome | never = never,
  BestVariations extends readonly DefenseVariation[] = readonly [],
  FirstMoves extends readonly Move[] = readonly [],
  Solutions extends readonly SolutionEntry[] = readonly [],
  UnknownAcc extends UnknownReason | never = never,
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
          readonly cache: Cache;
        }
      : MemoRootDefendNode<
            NextPos,
            M,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            HistoryKey,
            IncludeVariations,
            Cache
          > extends infer ChildRes extends MemoRootDefendResult
        ? ChildRes["outcome"] extends infer Res extends MemoRootDefendOutcome
          ? [Res] extends [never]
            ? {
                readonly outcome: {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: Budget;
                };
                readonly cache: ChildRes["cache"];
              }
            : Res extends InternalErrorOutcome
              ? {
                  readonly outcome: Res;
                  readonly cache: ChildRes["cache"];
                }
              : Res extends MateSearchOutcome & {
                    readonly variations: infer Vars extends readonly DefenseVariation[];
                  }
                ? {
                    readonly kind: "mate";
                    readonly length: Inc<Res["length"]>;
                    readonly line: readonly [M, ...Res["line"]];
                    readonly remainingBudget: Res["remainingBudget"];
                    readonly remainingAttackerHand: Res["remainingAttackerHand"];
                  } extends infer Cand extends MateSearchOutcome
                  ? [BestMate] extends [never]
                    ? MemoRootAttackLoop<
                        Pos,
                        Cand["length"],
                        Res["remainingBudget"],
                        Rules,
                        IncludeVariations,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        Cand,
                        Vars,
                        readonly [M],
                        [IncludeVariations] extends [true]
                          ? readonly [BuildSolutionEntry<M, Cand>]
                          : readonly [],
                        UnknownAcc
                      >
                    : Lt<Cand["length"], BestMate["length"]> extends true
                      ? MemoRootAttackLoop<
                          Pos,
                          Cand["length"],
                          Res["remainingBudget"],
                          Rules,
                          IncludeVariations,
                          History,
                          HistoryKey,
                          Rest,
                          ChildRes["cache"],
                          Cand,
                          Vars,
                          readonly [M],
                          [IncludeVariations] extends [true]
                            ? readonly [BuildSolutionEntry<M, Cand>]
                            : readonly [],
                          UnknownAcc
                        >
                      : [Cand["length"]] extends [BestMate["length"]]
                        ? MemoRootAttackLoop<
                            Pos,
                            RemainingPly,
                            Res["remainingBudget"],
                            Rules,
                            IncludeVariations,
                            History,
                            HistoryKey,
                            Rest,
                            ChildRes["cache"],
                            BestMate,
                            BestVariations,
                            readonly [...FirstMoves, M],
                            [IncludeVariations] extends [true]
                              ? readonly [
                                  ...Solutions,
                                  BuildSolutionEntry<M, Cand>,
                                ]
                              : readonly [],
                            UnknownAcc
                          >
                        : MemoRootAttackLoop<
                            Pos,
                            RemainingPly,
                            Res["remainingBudget"],
                            Rules,
                            IncludeVariations,
                            History,
                            HistoryKey,
                            Rest,
                            ChildRes["cache"],
                            BestMate,
                            BestVariations,
                            FirstMoves,
                            Solutions,
                            UnknownAcc
                          >
                  : {
                      readonly outcome: {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: Res["remainingBudget"];
                      };
                      readonly cache: ChildRes["cache"];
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
                        readonly cache: ChildRes["cache"];
                      }
                    : MemoRootAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        IncludeVariations,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        BestMate,
                        BestVariations,
                        FirstMoves,
                        Solutions,
                        MergeUnknownReason<UnknownAcc, Reason>
                      >
                  : Res extends { readonly kind: "no-mate" }
                    ? MemoRootAttackLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        IncludeVariations,
                        History,
                        HistoryKey,
                        Rest,
                        ChildRes["cache"],
                        BestMate,
                        BestVariations,
                        FirstMoves,
                        Solutions,
                        UnknownAcc
                      >
                    : {
                        readonly outcome: {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly remainingBudget: Budget;
                        };
                        readonly cache: ChildRes["cache"];
                      }
          : {
              readonly outcome: {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: Budget;
              };
              readonly cache: ChildRes["cache"];
            }
        : {
            readonly outcome: {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            };
            readonly cache: Cache;
          }
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        };
        readonly cache: Cache;
      }
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "no-mate";
            readonly remainingBudget: Budget;
          };
          readonly cache: Cache;
        }
      : {
          readonly outcome: {
            readonly kind: "unknown";
            readonly reason: UnknownAcc;
            readonly remainingBudget: Budget;
          };
          readonly cache: Cache;
        }
    : {
        readonly outcome: {
          readonly kind: "mate";
          readonly length: BestMate["length"];
          readonly line: BestMate["line"];
          readonly firstMoves: FirstMoves;
          readonly solutions: Solutions;
          readonly variations: BestVariations;
          readonly remainingBudget: Budget;
          readonly remainingAttackerHand: BestMate["remainingAttackerHand"];
        };
        readonly cache: Cache;
      };

/**
 * 指定深さ `Depth` でのメモ化付きルート AND/OR 探索を実行する。
 * ルートの候補手タプル `PrecomputedMoves` を反復深化ループ側から渡せるようにし、
 * 深さ 1 → 3 → 5 → 7 でルート王手生成・整列を繰り返さない構成とする。
 */
export type MemoSearchAtDepth<
  Pos extends Position,
  Depth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  RootKey extends string,
  RootMoves extends readonly Move[],
  Cache extends TranspositionTable = EmptyCache,
> = IsBudgetExhausted<Budget> extends true
  ? {
      readonly outcome: {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      };
      readonly cache: Cache;
    }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? [RootMoves] extends [never]
      ? {
          readonly outcome: {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: NextBudget;
          };
          readonly cache: Cache;
        }
      : [RootMoves] extends [readonly []]
        ? {
            readonly outcome: {
              readonly kind: "no-mate";
              readonly remainingBudget: NextBudget;
            };
            readonly cache: Cache;
          }
        : [Depth] extends [0]
          ? {
              readonly outcome: {
                readonly kind: "unknown";
                readonly reason: "depth-limit";
                readonly remainingBudget: NextBudget;
              };
              readonly cache: Cache;
            }
          : MemoRootAttackLoop<
              Pos,
              Depth,
              NextBudget,
              Rules,
              IncludeVariations,
              readonly [Pos],
              RootKey,
              RootMoves,
              Cache
            >
    : {
        readonly outcome: {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };
        readonly cache: Cache;
      };
