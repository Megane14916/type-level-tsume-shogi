import type { Add, Gt, Inc, Max, Sub } from "../../../core/arithmetic";
import type { Move, Position } from "../../../position/position";
import type { GenerateAttackMovesTupleUnchecked } from "../../../tsume/attack-moves";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
} from "../../budget";
import type { OrderAttackMoves } from "../../ordering";
import type {
  AlgorithmSearchResult,
  InternalErrorReason,
  SearchRulesMode,
} from "../../types";
import type { ExpandPNLeaf, InitPNRootFromMoves } from "./expansion";
import type {
  ExtractRootMateOutcome,
  HandlePNRootOutcome,
} from "./extract-result";
import type { NormalizePNOddMaxDepth } from "./index";
import type { IsPNTreeDone } from "./search";
import type { DescendToMPN } from "./selection";
import type { AscendZipper } from "./tree";
import type {
  PNNodeHeader,
  PNProvedANDNode,
  PNRootSearchOutcome,
  PNStats,
  PNUnexpandedNode,
  PNZipperFrame,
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

type MutableStatsAcc = {
  readonly generatedNodes: number;
  readonly mpnSelections: number;
  readonly pnUpdates: number;
  readonly currentIterNodes: number;
  readonly maxTreeNodes: number;
  readonly maxDepthReached: number;
  readonly iterations: number;
};

type EmptyStatsAcc = {
  readonly generatedNodes: 0;
  readonly mpnSelections: 0;
  readonly pnUpdates: 0;
  readonly currentIterNodes: 0;
  readonly maxTreeNodes: 0;
  readonly maxDepthReached: 0;
  readonly iterations: 0;
};

type RecordStepStats<
  St extends MutableStatsAcc,
  GenCount extends number,
  FrameLen extends number,
  DepthOffset extends number,
> = Add<St["currentIterNodes"], GenCount> extends infer NextCur extends number
  ? Add<St["generatedNodes"], GenCount> extends infer NextGen extends number
    ? Inc<St["mpnSelections"]> extends infer NextMPN extends number
      ? Add<St["pnUpdates"], FrameLen> extends infer NextUpd extends number
        ? Max<St["maxTreeNodes"], NextCur> extends infer NextMaxTree extends number
          ? Add<FrameLen, DepthOffset> extends infer CurDepth extends number
            ? Max<St["maxDepthReached"], CurDepth> extends infer NextMaxDepth extends number
              ? {
                  readonly generatedNodes: NextGen;
                  readonly mpnSelections: NextMPN;
                  readonly pnUpdates: NextUpd;
                  readonly currentIterNodes: NextCur;
                  readonly maxTreeNodes: NextMaxTree;
                  readonly maxDepthReached: NextMaxDepth;
                  readonly iterations: St["iterations"];
                }
              : never
            : never
          : never
        : never
      : never
    : never
  : never;

type PNSearchLoopWithStats<
  Tree extends PNNodeHeader,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  AllowOpenDL extends boolean,
  DepthOffset extends number,
  St extends MutableStatsAcc,
> = IsPNTreeDone<Tree, AllowOpenDL> extends true
  ? {
      readonly kind: "done";
      readonly tree: Tree;
      readonly remainingBudget: Budget;
      readonly stats: St;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly kind: "node-limit";
        readonly tree: Tree;
        readonly remainingBudget: Budget;
        readonly stats: St;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? DescendToMPN<Tree> extends {
          readonly leaf: infer Leaf extends PNUnexpandedNode;
          readonly frames: infer Frames extends readonly PNZipperFrame[];
        }
        ? ExpandPNLeaf<Leaf, Rules> extends infer Exp
          ? Exp extends {
              readonly kind: "ok";
              readonly node: infer Expanded extends PNNodeHeader;
              readonly generatedCount: infer Gen extends number;
            }
            ? AscendZipper<Expanded, Frames> extends infer NextTree extends
                PNNodeHeader
              ? PNSearchLoopWithStats<
                  NextTree,
                  NextBudget,
                  Rules,
                  AllowOpenDL,
                  DepthOffset,
                  RecordStepStats<St, Gen, Frames["length"], DepthOffset>
                >
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                  readonly stats: St;
                }
            : Exp extends {
                  readonly kind: "internal-error";
                  readonly reason: infer Reason extends InternalErrorReason;
                }
              ? {
                  readonly kind: "internal-error";
                  readonly reason: Reason;
                  readonly remainingBudget: NextBudget;
                  readonly stats: St;
                }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                  readonly stats: St;
                }
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: NextBudget;
              readonly stats: St;
            }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: NextBudget;
            readonly stats: St;
          }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
          readonly stats: St;
        };

type VerifyFirstMovesWithStats<
  Children extends readonly PNNodeHeader[],
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  St extends MutableStatsAcc,
  Acc extends readonly PNProvedANDNode[] = readonly [],
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "mate"
    ? Child extends PNProvedANDNode
      ? VerifyFirstMovesWithStats<
          Rest,
          Budget,
          Rules,
          St,
          readonly [...Acc, Child]
        >
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
          readonly stats: St;
        }
    : Child["status"] extends "open"
      ? PNSearchLoopWithStats<Child, Budget, Rules, false, 1, St> extends infer Sub
        ? Sub extends {
            readonly kind: "done";
            readonly tree: infer Finished extends PNNodeHeader;
            readonly remainingBudget: infer NextBudget extends NodeBudget;
            readonly stats: infer NextSt extends MutableStatsAcc;
          }
          ? Finished["status"] extends "mate"
            ? Finished extends PNProvedANDNode
              ? VerifyFirstMovesWithStats<
                  Rest,
                  NextBudget,
                  Rules,
                  NextSt,
                  readonly [...Acc, Finished]
                >
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                  readonly stats: NextSt;
                }
            : VerifyFirstMovesWithStats<Rest, NextBudget, Rules, NextSt, Acc>
          : Sub extends {
                readonly kind: "node-limit";
                readonly remainingBudget: infer NextBudget extends NodeBudget;
                readonly stats: infer NextSt extends MutableStatsAcc;
              }
            ? {
                readonly kind: "node-limit";
                readonly remainingBudget: NextBudget;
                readonly stats: NextSt;
              }
            : Sub extends {
                  readonly kind: "internal-error";
                  readonly reason: infer Reason extends InternalErrorReason;
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                  readonly stats: infer NextSt extends MutableStatsAcc;
                }
              ? {
                  readonly kind: "internal-error";
                  readonly reason: Reason;
                  readonly remainingBudget: NextBudget;
                  readonly stats: NextSt;
                }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: Budget;
                  readonly stats: St;
                }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: Budget;
            readonly stats: St;
          }
      : VerifyFirstMovesWithStats<Rest, Budget, Rules, St, Acc>
  : {
      readonly kind: "ok";
      readonly provedChildren: Acc;
      readonly remainingBudget: Budget;
      readonly stats: St;
    };

type RecordIterStats<
  St extends MutableStatsAcc,
  InitTreeSize extends number,
> = Add<St["generatedNodes"], InitTreeSize> extends infer NextGen extends number
  ? Max<St["maxTreeNodes"], InitTreeSize> extends infer NextMaxTree extends number
    ? Inc<St["iterations"]> extends infer NextIter extends number
      ? {
          readonly generatedNodes: NextGen;
          readonly mpnSelections: St["mpnSelections"];
          readonly pnUpdates: St["pnUpdates"];
          readonly currentIterNodes: InitTreeSize;
          readonly maxTreeNodes: NextMaxTree;
          readonly maxDepthReached: St["maxDepthReached"];
          readonly iterations: NextIter;
        }
      : never
    : never
  : never;

type FinalizePNStats<
  St extends MutableStatsAcc,
  InitialNodes extends number,
  AfterProofNodes extends number,
  FinalNodes extends number,
> = {
  readonly expandedNodes: Sub<InitialNodes, FinalNodes>;
  readonly generatedNodes: St["generatedNodes"];
  readonly mpnSelections: St["mpnSelections"];
  readonly pnUpdates: St["pnUpdates"];
  readonly maxTreeNodes: St["maxTreeNodes"];
  readonly maxDepthReached: St["maxDepthReached"];
  readonly iterations: St["iterations"];
  readonly proofNodes: Sub<InitialNodes, AfterProofNodes>;
  readonly completionNodes: Sub<AfterProofNodes, FinalNodes>;
};

type PNIDWithStatsLoop<
  RootPos extends Position,
  OrderedMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  InitialNodes extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  St extends MutableStatsAcc,
> = Gt<CurrentDepth, OddMaxDepth> extends true
  ? {
      readonly outcome: {
        readonly kind: "depth-limit";
        readonly remainingBudget: Budget;
      };
      readonly stats: FinalizePNStats<
        St,
        InitialNodes,
        BudgetToNumber<Budget>,
        BudgetToNumber<Budget>
      >;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly outcome: {
          readonly kind: "node-limit";
          readonly remainingBudget: Budget;
        };
        readonly stats: FinalizePNStats<
          St,
          InitialNodes,
          BudgetToNumber<Budget>,
          BudgetToNumber<Budget>
        >;
      }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? InitPNRootFromMoves<
          RootPos,
          CurrentDepth,
          OrderedMoves
        > extends infer RootTree extends PNNodeHeader
        ? Inc<OrderedMoves["length"]> extends infer InitTreeSize extends number
          ? RecordIterStats<St, InitTreeSize> extends infer IterSt extends MutableStatsAcc
            ? ([CurrentDepth] extends [OddMaxDepth]
                ? true
                : false) extends infer IsFinalDepth extends boolean
              ? PNSearchLoopWithStats<
                  RootTree,
                  AfterRoot,
                  Rules,
                  IsFinalDepth,
                  0,
                  IterSt
                > extends infer LoopRes
                ? LoopRes extends {
                    readonly kind: "done";
                    readonly tree: infer DoneTree extends PNNodeHeader;
                    readonly remainingBudget: infer AfterProof extends
                      NodeBudget;
                    readonly stats: infer ProofSt extends MutableStatsAcc;
                  }
                  ? DoneTree["status"] extends "mate"
                    ? DoneTree extends {
                        readonly children: infer RootChildren extends
                          readonly PNNodeHeader[];
                      }
                      ? VerifyFirstMovesWithStats<
                          RootChildren,
                          AfterProof,
                          Rules,
                          ProofSt
                        > extends infer VerifyRes
                        ? VerifyRes extends {
                            readonly kind: "ok";
                            readonly provedChildren: infer Proved extends
                              readonly PNProvedANDNode[];
                            readonly remainingBudget: infer AfterVerify extends
                              NodeBudget;
                            readonly stats: infer VerifySt extends
                              MutableStatsAcc;
                          }
                          ? ExtractRootMateOutcome<
                              Proved,
                              RootPos,
                              CurrentDepth,
                              AfterVerify,
                              Rules,
                              IncludeVariations
                            > extends infer FinalOut extends PNRootSearchOutcome
                            ? {
                                readonly outcome: FinalOut;
                                readonly stats: FinalizePNStats<
                                  VerifySt,
                                  InitialNodes,
                                  BudgetToNumber<AfterProof>,
                                  BudgetToNumber<FinalOut["remainingBudget"]>
                                >;
                              }
                            : never
                          : VerifyRes extends {
                                readonly kind: "node-limit";
                                readonly remainingBudget: infer AfterVerify extends
                                  NodeBudget;
                                readonly stats: infer VerifySt extends
                                  MutableStatsAcc;
                              }
                            ? {
                                readonly outcome: {
                                  readonly kind: "node-limit";
                                  readonly remainingBudget: AfterVerify;
                                };
                                readonly stats: FinalizePNStats<
                                  VerifySt,
                                  InitialNodes,
                                  BudgetToNumber<AfterProof>,
                                  BudgetToNumber<AfterVerify>
                                >;
                              }
                            : VerifyRes extends {
                                  readonly kind: "internal-error";
                                  readonly reason: infer Reason extends
                                    InternalErrorReason;
                                  readonly remainingBudget: infer AfterVerify extends
                                    NodeBudget;
                                  readonly stats: infer VerifySt extends
                                    MutableStatsAcc;
                                }
                              ? {
                                  readonly outcome: {
                                    readonly kind: "internal-error";
                                    readonly reason: Reason;
                                    readonly remainingBudget: AfterVerify;
                                  };
                                  readonly stats: FinalizePNStats<
                                    VerifySt,
                                    InitialNodes,
                                    BudgetToNumber<AfterProof>,
                                    BudgetToNumber<AfterVerify>
                                  >;
                                }
                              : never
                        : never
                      : never
                    : DoneTree["status"] extends "no-mate"
                      ? {
                          readonly outcome: {
                            readonly kind: "no-mate";
                            readonly remainingBudget: AfterProof;
                          };
                          readonly stats: FinalizePNStats<
                            ProofSt,
                            InitialNodes,
                            BudgetToNumber<AfterProof>,
                            BudgetToNumber<AfterProof>
                          >;
                        }
                      : IsFinalDepth extends true
                        ? {
                            readonly outcome: {
                              readonly kind: "depth-limit";
                              readonly remainingBudget: AfterProof;
                            };
                            readonly stats: FinalizePNStats<
                              ProofSt,
                              InitialNodes,
                              BudgetToNumber<AfterProof>,
                              BudgetToNumber<AfterProof>
                            >;
                          }
                        : Add<CurrentDepth, 2> extends infer NextDepth extends
                              number
                          ? PNIDWithStatsLoop<
                              RootPos,
                              OrderedMoves,
                              NextDepth,
                              OddMaxDepth,
                              InitialNodes,
                              AfterProof,
                              Rules,
                              IncludeVariations,
                              ProofSt
                            >
                          : never
                  : LoopRes extends {
                        readonly kind: "node-limit";
                        readonly remainingBudget: infer AfterProof extends
                          NodeBudget;
                        readonly stats: infer ProofSt extends MutableStatsAcc;
                      }
                    ? {
                        readonly outcome: {
                          readonly kind: "node-limit";
                          readonly remainingBudget: AfterProof;
                        };
                        readonly stats: FinalizePNStats<
                          ProofSt,
                          InitialNodes,
                          BudgetToNumber<AfterProof>,
                          BudgetToNumber<AfterProof>
                        >;
                      }
                    : LoopRes extends {
                          readonly kind: "internal-error";
                          readonly reason: infer Reason extends
                            InternalErrorReason;
                          readonly remainingBudget: infer AfterProof extends
                            NodeBudget;
                          readonly stats: infer ProofSt extends MutableStatsAcc;
                        }
                      ? {
                          readonly outcome: {
                            readonly kind: "internal-error";
                            readonly reason: Reason;
                            readonly remainingBudget: AfterProof;
                          };
                          readonly stats: FinalizePNStats<
                            ProofSt,
                            InitialNodes,
                            BudgetToNumber<AfterProof>,
                            BudgetToNumber<AfterProof>
                          >;
                        }
                      : never
                : never
              : never
            : never
          : never
        : never
      : never;

export type PNWithStatsResult = {
  readonly result: AlgorithmSearchResult;
  readonly stats: PNStats;
};

type ZeroPNStats = {
  readonly expandedNodes: 0;
  readonly generatedNodes: 0;
  readonly mpnSelections: 0;
  readonly pnUpdates: 0;
  readonly maxTreeNodes: 0;
  readonly maxDepthReached: 0;
  readonly iterations: 0;
  readonly proofNodes: 0;
  readonly completionNodes: 0;
};

/**
 * PN-search の分離計測モード（通常求解 `RunPN` に一切の統計オーバーヘッドを持ち込まない）。
 * 通常求解と同一の探索ロジック・予算消費で実行し、`result` と 9 種類の `PNStats` を返す。
 */
export type RunPNWithStats<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = [MaxDepth] extends [0]
  ? { readonly result: { status: "depth-limit" }; readonly stats: ZeroPNStats }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly result: { status: "node-limit" }; readonly stats: ZeroPNStats }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
          readonly Move[]
      ? [RawMoves] extends [never]
        ? {
            readonly result: {
              status: "internal-error";
              reason: "move-generation-failed";
            };
            readonly stats: ZeroPNStats;
          }
        : [RawMoves] extends [readonly []]
          ? {
              readonly result: { status: "no-mate" };
              readonly stats: ZeroPNStats;
            }
          : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
                readonly Move[]
            ? [Ordered] extends [never]
              ? {
                  readonly result: {
                    status: "internal-error";
                    reason: "move-generation-failed";
                  };
                  readonly stats: ZeroPNStats;
                }
              : NormalizePNOddMaxDepth<MaxDepth> extends infer OddMax extends
                    number
                ? PNIDWithStatsLoop<
                    Pos,
                    Ordered,
                    1,
                    OddMax,
                    BudgetToNumber<Budget>,
                    Budget,
                    Rules,
                    IncludeVariations,
                    EmptyStatsAcc
                  > extends {
                    readonly outcome: infer Out extends PNRootSearchOutcome;
                    readonly stats: infer FinalSt extends PNStats;
                  }
                  ? {
                      readonly result: HandlePNRootOutcome<
                        IncludeVariations,
                        Out
                      >;
                      readonly stats: FinalSt;
                    }
                  : {
                      readonly result: {
                        status: "internal-error";
                        reason: "unexpected-search-state";
                      };
                      readonly stats: ZeroPNStats;
                    }
                : never
            : never
      : never;
