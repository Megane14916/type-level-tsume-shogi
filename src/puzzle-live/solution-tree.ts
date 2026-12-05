import type { Add, Dec, Inc, Lt, Lte, Max } from "../core/arithmetic";
import type { Move, Position } from "../position/position";
import type { ApplyMoveUnchecked } from "../rules/apply";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  IsPerpetualCheckRepetitionUnchecked,
  PositionHistory,
} from "../rules/repetition";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
  ZeroBudget,
} from "../search/budget";
import type { OrderAttackMoves, OrderDefenseMoves } from "../search/ordering";
import type { GenerateAttackMovesTupleUnchecked } from "../tsume/attack-moves";
import type {
  EffectiveDefenseMovesForRulesUnchecked,
  EvaluateCheckmateInCheckUnchecked,
} from "../tsume/mate";
import type {
  LiveBoardInternalErrorReason,
  LivePuzzleRulesMode,
  SolutionBranch,
  SolutionTreeNode,
} from "./types";

type EvenDigit = "0" | "2" | "4" | "6" | "8";

/**
 * `maxDepth` 以下の最大奇数（`0` は `0` のまま）へ正規化する。
 */
export type NormalizeLiveMaxDepth<N extends number> = [N] extends [0]
  ? 0
  : `${N}` extends `${string}${EvenDigit}`
    ? Dec<N>
    : N;

type TreeMateOutcome = {
  readonly kind: "mate";
  readonly length: number;
  readonly tree: SolutionTreeNode;
  readonly remainingBudget: NodeBudget;
};

type TreeNoMateOutcome = {
  readonly kind: "no-mate";
  readonly remainingBudget: NodeBudget;
};

type TreeUnknownOutcome = {
  readonly kind: "unknown";
  readonly reason: "depth-limit" | "node-limit";
  readonly remainingBudget: NodeBudget;
};

type TreeInternalErrorOutcome = {
  readonly kind: "internal-error";
  readonly reason: LiveBoardInternalErrorReason;
  readonly remainingBudget: NodeBudget;
};

type TreeSearchOutcome =
  | TreeMateOutcome
  | TreeNoMateOutcome
  | TreeUnknownOutcome
  | TreeInternalErrorOutcome;

export type SolutionTreeSearchResult =
  | {
      readonly status: "solved";
      readonly mateIn: number;
      readonly tree: SolutionTreeNode;
    }
  | { readonly status: "no-mate" }
  | { readonly status: "depth-limit" }
  | { readonly status: "node-limit" }
  | {
      readonly status: "internal-error";
      readonly reason: LiveBoardInternalErrorReason;
    };

type UpdateBestAttackBranches<
  Pos extends Position,
  M extends Move,
  ChildLength extends number,
  ChildTree extends SolutionTreeNode,
  NextBudget extends NodeBudget,
  Rest extends readonly Move[],
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  EffectivePly extends number,
  ParentCutoff extends boolean,
  BestLen extends number | never,
  BestBranches extends readonly SolutionBranch[],
  UnknownAcc extends "depth-limit" | never,
> = Inc<ChildLength> extends infer CandLen extends number
  ? [BestLen] extends [never]
    ? TreeAttackLoop<
        Pos,
        CandLen,
        NextBudget,
        Rules,
        History,
        Rest,
        ParentCutoff,
        CandLen,
        readonly [{ readonly move: M; readonly child: ChildTree }],
        UnknownAcc
      >
    : Lt<CandLen, BestLen> extends true
      ? TreeAttackLoop<
          Pos,
          CandLen,
          NextBudget,
          Rules,
          History,
          Rest,
          ParentCutoff,
          CandLen,
          readonly [{ readonly move: M; readonly child: ChildTree }],
          UnknownAcc
        >
      : [CandLen] extends [BestLen]
        ? TreeAttackLoop<
            Pos,
            EffectivePly,
            NextBudget,
            Rules,
            History,
            Rest,
            ParentCutoff,
            BestLen,
            readonly [
              ...BestBranches,
              { readonly move: M; readonly child: ChildTree },
            ],
            UnknownAcc
          >
        : TreeAttackLoop<
            Pos,
            EffectivePly,
            NextBudget,
            Rules,
            History,
            Rest,
            ParentCutoff,
            BestLen,
            BestBranches,
            UnknownAcc
          >
  : {
      readonly kind: "internal-error";
      readonly reason: "unexpected-search-state";
      readonly remainingBudget: NextBudget;
    };

/**
 * 攻め方（OR ノード）の全最短詰み枝収集ループ。
 * 既に最短詰み `BestLen` を発見した後は上限を `BestLen` に引き締め、
 * 同手数の別解も取りこぼさず、かつより長い手数の枝は `CutoffOnDepthLimit` で早期枝刈りする。
 */
export type TreeAttackLoop<
  Pos extends Position,
  EffectivePly extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
  ParentCutoff extends boolean,
  BestLen extends number | never = never,
  BestBranches extends readonly SolutionBranch[] = readonly [],
  UnknownAcc extends "depth-limit" | never = never,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        }
      : TreeDefendNode<
            NextPos,
            Dec<EffectivePly>,
            Budget,
            Rules,
            History,
            [BestLen] extends [never] ? ParentCutoff : true
          > extends infer Res extends TreeSearchOutcome
        ? [Res] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            }
          : Res extends TreeInternalErrorOutcome
            ? Res
            : Res extends {
                  readonly kind: "unknown";
                  readonly reason: "node-limit";
                }
              ? {
                  readonly kind: "unknown";
                  readonly reason: "node-limit";
                  readonly remainingBudget: ZeroBudget;
                }
              : Res extends {
                    readonly kind: "unknown";
                    readonly reason: "depth-limit";
                  }
                ? TreeAttackLoop<
                    Pos,
                    EffectivePly,
                    Res["remainingBudget"],
                    Rules,
                    History,
                    Rest,
                    ParentCutoff,
                    BestLen,
                    BestBranches,
                    "depth-limit"
                  >
                : Res extends TreeNoMateOutcome
                  ? TreeAttackLoop<
                      Pos,
                      EffectivePly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
                      ParentCutoff,
                      BestLen,
                      BestBranches,
                      UnknownAcc
                    >
                  : Res extends TreeMateOutcome
                    ? UpdateBestAttackBranches<
                        Pos,
                        M,
                        Res["length"],
                        Res["tree"],
                        Res["remainingBudget"],
                        Rest,
                        Rules,
                        History,
                        EffectivePly,
                        ParentCutoff,
                        BestLen,
                        BestBranches,
                        UnknownAcc
                      >
                    : {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: Budget;
                      }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: Budget;
          }
    : {
        readonly kind: "internal-error";
        readonly reason: "move-application-failed";
        readonly remainingBudget: Budget;
      }
  : [BestLen] extends [never]
    ? [UnknownAcc] extends [never]
      ? { readonly kind: "no-mate"; readonly remainingBudget: Budget }
      : {
          readonly kind: "unknown";
          readonly reason: UnknownAcc;
          readonly remainingBudget: Budget;
        }
    : {
        readonly kind: "mate";
        readonly length: BestLen;
        readonly tree: {
          readonly pos: Pos;
          readonly remMate: BestLen;
          readonly branches: BestBranches;
        };
        readonly remainingBudget: Budget;
      };

type DispatchTreeAttackMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
  ParentCutoff extends boolean,
> = [Moves] extends [never]
  ? {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly remainingBudget: NextBudget;
    }
  : [Moves] extends [readonly []]
    ? { readonly kind: "no-mate"; readonly remainingBudget: NextBudget }
    : [RemainingPly] extends [0]
      ? {
          readonly kind: "unknown";
          readonly reason: "depth-limit";
          readonly remainingBudget: NextBudget;
        }
      : TreeAttackLoop<
          Pos,
          RemainingPly,
          NextBudget,
          Rules,
          readonly [Pos, ...History],
          Moves,
          ParentCutoff
        >;

/**
 * 攻め方（OR ノード）の評価。連続王手の千日手を先に検出し、予算消費後に王手生成・展開を行う。
 */
export type TreeAttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  ParentCutoff extends boolean,
> = IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
  ? { readonly kind: "no-mate"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
          readonly Move[]
        ? [RawMoves] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: NextBudget;
            }
          : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends
                readonly Move[]
            ? DispatchTreeAttackMoves<
                Pos,
                RemainingPly,
                NextBudget,
                Rules,
                History,
                Moves,
                ParentCutoff
              >
            : {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              }
        : {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: NextBudget;
          }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };

/**
 * 玉方（AND ノード）の全有効応手ループ。
 * すべての有効応手（より早く詰む応手を含む）を収集する。
 */
export type TreeDefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
  CutoffOnDepthLimit extends boolean,
  WorstLen extends number | never = never,
  DefBranches extends readonly SolutionBranch[] = readonly [],
  UnknownAcc extends "depth-limit" | never = never,
> = Replies extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        }
      : TreeAttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            CutoffOnDepthLimit
          > extends infer Res extends TreeSearchOutcome
        ? [Res] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            }
          : Res extends TreeInternalErrorOutcome
            ? Res
            : Res extends TreeNoMateOutcome
              ? {
                  readonly kind: "no-mate";
                  readonly remainingBudget: Res["remainingBudget"];
                }
              : Res extends {
                    readonly kind: "unknown";
                    readonly reason: "node-limit";
                  }
                ? {
                    readonly kind: "unknown";
                    readonly reason: "node-limit";
                    readonly remainingBudget: ZeroBudget;
                  }
                : Res extends {
                      readonly kind: "unknown";
                      readonly reason: "depth-limit";
                    }
                  ? [CutoffOnDepthLimit] extends [true]
                    ? {
                        readonly kind: "unknown";
                        readonly reason: "depth-limit";
                        readonly remainingBudget: Res["remainingBudget"];
                      }
                    : TreeDefendLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
                        CutoffOnDepthLimit,
                        WorstLen,
                        DefBranches,
                        "depth-limit"
                      >
                  : Res extends TreeMateOutcome
                    ? [UnknownAcc] extends [never]
                      ? Inc<Res["length"]> extends infer CandLen extends number
                        ? ([WorstLen] extends [never]
                            ? CandLen
                            : Max<WorstLen, CandLen>) extends infer NextWorst extends
                            number
                          ? TreeDefendLoop<
                              Pos,
                              RemainingPly,
                              Res["remainingBudget"],
                              Rules,
                              History,
                              Rest,
                              CutoffOnDepthLimit,
                              NextWorst,
                              readonly [
                                ...DefBranches,
                                {
                                  readonly move: M;
                                  readonly child: Res["tree"];
                                },
                              ],
                              UnknownAcc
                            >
                          : {
                              readonly kind: "internal-error";
                              readonly reason: "unexpected-search-state";
                              readonly remainingBudget: Res["remainingBudget"];
                            }
                        : {
                            readonly kind: "internal-error";
                            readonly reason: "unexpected-search-state";
                            readonly remainingBudget: Res["remainingBudget"];
                          }
                      : TreeDefendLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          History,
                          Rest,
                          CutoffOnDepthLimit,
                          WorstLen,
                          DefBranches,
                          UnknownAcc
                        >
                    : {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: Budget;
                      }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: Budget;
          }
    : {
        readonly kind: "internal-error";
        readonly reason: "move-application-failed";
        readonly remainingBudget: Budget;
      }
  : [UnknownAcc] extends [never]
    ? [WorstLen] extends [never]
      ? { readonly kind: "no-mate"; readonly remainingBudget: Budget }
      : {
          readonly kind: "mate";
          readonly length: WorstLen;
          readonly tree: {
            readonly pos: Pos;
            readonly remMate: WorstLen;
            readonly branches: DefBranches;
          };
          readonly remainingBudget: Budget;
        }
    : {
        readonly kind: "unknown";
        readonly reason: UnknownAcc;
        readonly remainingBudget: Budget;
      };

type DispatchTreeDefenseMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
  CutoffOnDepthLimit extends boolean,
> = [Replies] extends [never]
  ? {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly remainingBudget: NextBudget;
    }
  : [Replies] extends [readonly []]
    ? {
        readonly kind: "mate";
        readonly length: 0;
        readonly tree: {
          readonly pos: Pos;
          readonly remMate: 0;
          readonly branches: readonly [];
        };
        readonly remainingBudget: NextBudget;
      }
    : TreeDefendLoop<
        Pos,
        RemainingPly,
        NextBudget,
        Rules,
        History,
        Replies,
        CutoffOnDepthLimit
      >;

/**
 * 玉方（AND ノード）の評価。深さ 0 葉ノードは共通詰み判定 `EvaluateCheckmateInCheckUnchecked` で高速処理する。
 */
export type TreeDefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
  History extends PositionHistory,
  CutoffOnDepthLimit extends boolean,
> = IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
  ? { readonly kind: "no-mate"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly kind: "unknown";
        readonly reason: "node-limit";
        readonly remainingBudget: ZeroBudget;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? [RemainingPly] extends [0]
        ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
          ? [LeafOutcome] extends [never]
            ? {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              }
            : LeafOutcome extends { status: "checkmate" }
              ? {
                  readonly kind: "mate";
                  readonly length: 0;
                  readonly tree: {
                    readonly pos: Pos;
                    readonly remMate: 0;
                    readonly branches: readonly [];
                  };
                  readonly remainingBudget: NextBudget;
                }
              : LeafOutcome extends { status: "not-checkmate" }
                ? {
                    readonly kind: "unknown";
                    readonly reason: "depth-limit";
                    readonly remainingBudget: NextBudget;
                  }
                : {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                    readonly remainingBudget: NextBudget;
                  }
          : {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: NextBudget;
            }
        : EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends
              readonly Move[]
          ? [RawReplies] extends [never]
            ? {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
                readonly remainingBudget: NextBudget;
              }
            : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends
                  readonly Move[]
              ? DispatchTreeDefenseMoves<
                  Pos,
                  RemainingPly,
                  NextBudget,
                  Rules,
                  History,
                  Replies,
                  CutoffOnDepthLimit
                >
              : {
                  readonly kind: "internal-error";
                  readonly reason: "move-generation-failed";
                  readonly remainingBudget: NextBudget;
                }
          : {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: NextBudget;
            }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };

type HandleLiveDepthOutcome<
  InitPos extends Position,
  RootMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  Rules extends LivePuzzleRulesMode,
  Res extends TreeSearchOutcome,
> = [Res] extends [never]
  ? {
      readonly status: "internal-error";
      readonly reason: "unexpected-search-state";
    }
  : Res extends TreeInternalErrorOutcome
    ? { readonly status: "internal-error"; readonly reason: Res["reason"] }
    : Res extends TreeMateOutcome
      ? {
          readonly status: "solved";
          readonly mateIn: Res["length"];
          readonly tree: Res["tree"];
        }
      : Res extends TreeNoMateOutcome
        ? { readonly status: "no-mate" }
        : Res extends {
              readonly kind: "unknown";
              readonly reason: "node-limit";
            }
          ? { readonly status: "node-limit" }
          : Res extends {
                readonly kind: "unknown";
                readonly reason: "depth-limit";
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
            ? Add<CurrentDepth, 2> extends infer NextDepth extends number
              ? [NextDepth] extends [never]
                ? { readonly status: "depth-limit" }
                : LiveIDDFSLoop<
                    InitPos,
                    RootMoves,
                    NextDepth,
                    OddMaxDepth,
                    NextBudget,
                    Rules
                  >
              : { readonly status: "depth-limit" }
            : {
                readonly status: "internal-error";
                readonly reason: "unexpected-search-state";
              };

type LiveIDDFSLoop<
  InitPos extends Position,
  RootMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
> = Lte<CurrentDepth, OddMaxDepth> extends true
  ? IsBudgetExhausted<Budget> extends true
    ? { readonly status: "node-limit" }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? TreeAttackLoop<
          InitPos,
          CurrentDepth,
          NextBudget,
          Rules,
          readonly [InitPos],
          RootMoves,
          false
        > extends infer Res extends TreeSearchOutcome
        ? HandleLiveDepthOutcome<
            InitPos,
            RootMoves,
            CurrentDepth,
            OddMaxDepth,
            Rules,
            Res
          >
        : {
            readonly status: "internal-error";
            readonly reason: "unexpected-search-state";
          }
      : {
          readonly status: "internal-error";
          readonly reason: "unexpected-search-state";
        }
  : { readonly status: "depth-limit" };

/**
 * 初期局面に対する全最適詰み木（攻め方最短・複数最短手・玉方全有効応手）を構築する。
 * ルート王手生成は反復深化ループ外で 1 回のみ実行し、1手詰の固定コストを削減する。
 */
export type BuildOptimalSolutionTree<
  InitPos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends LivePuzzleRulesMode,
> = IsBudgetExhausted<Budget> extends true
  ? { readonly status: "node-limit" }
  : GenerateAttackMovesTupleUnchecked<InitPos> extends infer RawMoves extends
        readonly Move[]
    ? [RawMoves] extends [never]
      ? {
          readonly status: "internal-error";
          readonly reason: "move-generation-failed";
        }
      : OrderAttackMoves<InitPos, RawMoves> extends infer RootMoves extends
            readonly Move[]
        ? [RootMoves] extends [never]
          ? {
              readonly status: "internal-error";
              readonly reason: "move-generation-failed";
            }
          : [RootMoves] extends [readonly []]
            ? { readonly status: "no-mate" }
            : NormalizeLiveMaxDepth<MaxDepth> extends infer OddMax extends number
              ? [OddMax] extends [never]
                ? { readonly status: "depth-limit" }
                : [OddMax] extends [0]
                  ? { readonly status: "depth-limit" }
                  : LiveIDDFSLoop<
                      InitPos,
                      RootMoves,
                      1,
                      OddMax,
                      Budget,
                      Rules
                    >
              : { readonly status: "depth-limit" }
        : {
            readonly status: "internal-error";
            readonly reason: "move-generation-failed";
          }
    : {
        readonly status: "internal-error";
        readonly reason: "move-generation-failed";
      };
