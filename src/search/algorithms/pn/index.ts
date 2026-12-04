import type { Add, Dec, Gt } from "../../../core/arithmetic";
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
import type { InitPNRootFromMoves } from "./expansion";
import type {
  ExtractRootMateOutcome,
  HandlePNRootOutcome,
} from "./extract-result";
import type { PNSearchLoop, VerifyAllRootFirstMoves } from "./search";
import type {
  PNNodeHeader,
  PNProvedANDNode,
  PNRootSearchOutcome,
} from "./types";

type EvenDigit = "0" | "2" | "4" | "6" | "8";

/**
 * 正の偶数 `MaxDepth = 2k` を実効最大奇数手数 `2k - 1` へ正規化する（`0` は `0` のまま）。
 */
export type NormalizePNOddMaxDepth<MaxDepth extends number> = [
  MaxDepth,
] extends [0]
  ? 0
  : `${MaxDepth}` extends `${string}${EvenDigit}`
    ? Dec<MaxDepth>
    : MaxDepth;

/**
 * 深さ制限付き PN-search の反復深化ループ（方式 A: 深さ `1, 3, 5, ..., OddMaxDepth`）。
 *
 * - 深さ `CurrentDepth` で初めて強制詰みが証明された時点で最短手数 `CurrentDepth` が確定。
 * - 直後に `VerifyAllRootFirstMoves` で同一深さの残りのルート初手候補をすべて検証し、
 *   全最短初手が揃った場合のみ `ExtractRootMateOutcome` で攻め方最短・玉方最長の手順を復元する。
 * - `CurrentDepth === OddMaxDepth` の最終反復では `AllowOpenDL = true` として
 *   確定不詰（`no-mate`）と深さ制限（`depth-limit`）を厳密に判別する。
 */
export type PNIterativeDeepeningLoop<
  RootPos extends Position,
  OrderedRootMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
> = Gt<CurrentDepth, OddMaxDepth> extends true
  ? { readonly kind: "depth-limit"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly kind: "node-limit"; readonly remainingBudget: Budget }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? InitPNRootFromMoves<
          RootPos,
          CurrentDepth,
          OrderedRootMoves
        > extends infer RootTree extends PNNodeHeader
        ? ([CurrentDepth] extends [OddMaxDepth] ? true : false) extends infer IsFinalDepth extends
            boolean
          ? PNSearchLoop<
              RootTree,
              AfterRoot,
              Rules,
              IsFinalDepth
            > extends infer LoopRes
            ? LoopRes extends {
                readonly kind: "done";
                readonly tree: infer DoneTree extends PNNodeHeader;
                readonly remainingBudget: infer AfterProof extends NodeBudget;
              }
              ? DoneTree["status"] extends "mate"
                ? DoneTree extends {
                    readonly children: infer RootChildren extends
                      readonly PNNodeHeader[];
                  }
                  ? VerifyAllRootFirstMoves<
                      RootChildren,
                      AfterProof,
                      Rules
                    > extends infer VerifyRes
                    ? VerifyRes extends {
                        readonly kind: "ok";
                        readonly provedChildren: infer Proved extends
                          readonly PNProvedANDNode[];
                        readonly remainingBudget: infer AfterVerify extends
                          NodeBudget;
                      }
                      ? ExtractRootMateOutcome<
                          Proved,
                          RootPos,
                          CurrentDepth,
                          AfterVerify,
                          Rules,
                          IncludeVariations
                        >
                      : VerifyRes extends {
                            readonly kind: "node-limit";
                            readonly remainingBudget: infer AfterVerify extends
                              NodeBudget;
                          }
                        ? {
                            readonly kind: "node-limit";
                            readonly remainingBudget: AfterVerify;
                          }
                        : VerifyRes extends {
                              readonly kind: "internal-error";
                              readonly reason: infer Reason extends
                                InternalErrorReason;
                              readonly remainingBudget: infer AfterVerify extends
                                NodeBudget;
                            }
                          ? {
                              readonly kind: "internal-error";
                              readonly reason: Reason;
                              readonly remainingBudget: AfterVerify;
                            }
                          : {
                              readonly kind: "internal-error";
                              readonly reason: "unexpected-search-state";
                              readonly remainingBudget: AfterProof;
                            }
                    : {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: AfterProof;
                      }
                  : {
                      readonly kind: "internal-error";
                      readonly reason: "unexpected-search-state";
                      readonly remainingBudget: AfterProof;
                    }
                : DoneTree["status"] extends "no-mate"
                  ? {
                      readonly kind: "no-mate";
                      readonly remainingBudget: AfterProof;
                    }
                  : IsFinalDepth extends true
                    ? {
                        readonly kind: "depth-limit";
                        readonly remainingBudget: AfterProof;
                      }
                    : Add<CurrentDepth, 2> extends infer NextDepth extends number
                      ? PNIterativeDeepeningLoop<
                          RootPos,
                          OrderedRootMoves,
                          NextDepth,
                          OddMaxDepth,
                          AfterProof,
                          Rules,
                          IncludeVariations
                        >
                      : {
                          readonly kind: "internal-error";
                          readonly reason: "unexpected-search-state";
                          readonly remainingBudget: AfterProof;
                        }
              : LoopRes extends {
                    readonly kind: "node-limit";
                    readonly remainingBudget: infer AfterProof extends
                      NodeBudget;
                  }
                ? {
                    readonly kind: "node-limit";
                    readonly remainingBudget: AfterProof;
                  }
                : LoopRes extends {
                      readonly kind: "internal-error";
                      readonly reason: infer Reason extends InternalErrorReason;
                      readonly remainingBudget: infer AfterProof extends
                        NodeBudget;
                    }
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: Reason;
                      readonly remainingBudget: AfterProof;
                    }
                  : {
                      readonly kind: "internal-error";
                      readonly reason: "unexpected-search-state";
                      readonly remainingBudget: AfterRoot;
                    }
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: AfterRoot;
              }
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: AfterRoot;
            }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: AfterRoot;
          }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };

/**
 * PN-search（証明数探索、`"pn"`）のアルゴリズムエントリポイント。
 *
 * - 方式 A（深さ制限付き PN-search の反復深化）により、攻め方最短・玉方最長・全最短初手・
 *   変化手順（要求時）・確定不詰／深さ制限／ノード制限／内部エラーの区別をすべて満たす。
 */
export type RunPN<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = [MaxDepth] extends [0]
  ? { status: "depth-limit" }
  : IsBudgetExhausted<Budget> extends true
    ? { status: "node-limit" }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
          readonly Move[]
      ? [RawMoves] extends [never]
        ? { status: "internal-error"; reason: "move-generation-failed" }
        : [RawMoves] extends [readonly []]
          ? { status: "no-mate" }
          : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
                readonly Move[]
            ? [Ordered] extends [never]
              ? { status: "internal-error"; reason: "move-generation-failed" }
              : NormalizePNOddMaxDepth<MaxDepth> extends infer OddMax extends
                    number
                ? [OddMax] extends [never]
                  ? {
                      status: "internal-error";
                      reason: "unexpected-search-state";
                    }
                  : PNIterativeDeepeningLoop<
                      Pos,
                      Ordered,
                      1,
                      OddMax,
                      Budget,
                      Rules,
                      IncludeVariations
                    > extends infer Res extends PNRootSearchOutcome
                    ? HandlePNRootOutcome<IncludeVariations, Res>
                    : {
                        status: "internal-error";
                        reason: "unexpected-search-state";
                      }
                : {
                    status: "internal-error";
                    reason: "unexpected-search-state";
                  }
            : { status: "internal-error"; reason: "move-generation-failed" }
      : { status: "internal-error"; reason: "move-generation-failed" };

export type {
  ArtificialNodeSpec,
  ArtificialPNNode,
  ArtificialTreeSpec,
  PNClosedDisprovedNode,
  PNExtractedLine,
  PNExtractOutcome,
  PNInf,
  PNNode,
  PNNodeStatus,
  PNOpenANDNode,
  PNOpenORNode,
  PNProvedANDInternalNode,
  PNProvedANDNode,
  PNProvedORNode,
  PNProvedRootORNode,
  PNRootMateOutcome,
  PNRootSearchOutcome,
  PNStats,
  PNTerminalMateNode,
  PNUnexpandedANDNode,
  PNUnexpandedNode,
  PNUnexpandedORNode,
  PNZipperFrame,
  ProofNumber,
} from "./types";

export type {
  AggregateANDProofNumbers,
  AggregateORProofNumbers,
  PNAdd,
  PNCompare,
  PNIsInf,
  PNIsZero,
  PNLt,
  PNLte,
  PNMin,
  PNMinList,
  PNSumList,
} from "./proof-number";

export type {
  AscendZipper,
  BuildUnexpandedANDChildren,
  BuildUnexpandedORChildren,
  RecomputeANDNode,
  RecomputeORNode,
} from "./tree";

export type {
  DescendToMPN,
  SplitBestChildByDN,
  SplitBestORChildByPN,
  SplitChildResult,
} from "./selection";

export type {
  DispatchPNAttackMoves,
  DispatchPNDefenseMoves,
  ExpandPNLeaf,
  InitPNRootFromMoves,
  PNExpandOutcome,
} from "./expansion";

export type {
  FindFirstProvedChild,
  IsPNTreeDone,
  PNProveShorterSubtree,
  PNSearchLoop,
  PNSearchLoopOutcome,
  RunArtificialPNSearch,
  StepPNTree,
  VerifyAllRootFirstMoves,
} from "./search";

export type {
  ExtractANDNodeMinimax,
  ExtractRootMateOutcome,
  FormatPNSolvedResult,
  HandlePNRootOutcome,
} from "./extract-result";

export type { PNWithStatsResult, RunPNWithStats } from "./stats";
