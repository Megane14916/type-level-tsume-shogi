import type { Add, Dec, Gt } from "../../../core/arithmetic";
import type { Move, Position } from "../../../position/position";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
} from "../../budget";
import type { InternalErrorReason, SearchRulesMode } from "../../types";
import type { ExtractDfPnRootMateOutcome } from "./extract-result";
import type {
  DfPnRootORLoop,
  DfPnRootORLoopOutcome,
  InitFreshChildren,
  VerifyDfPnRootFirstMoves,
} from "./search";
import type {
  DfPnCache,
  DfPnCacheStrategy,
  DfPnChildEntry,
  DfPnProvedANDWitness,
  EmptyDfPnCache,
} from "./types";

type EvenDigit = "0" | "2" | "4" | "6" | "8";

/**
 * 正の偶数 `MaxDepth = 2k` を実効最大奇数手数 `2k - 1` へ正規化する（`0` は `0` のまま）。
 */
export type NormalizeDfPnOddMaxDepth<MaxDepth extends number> = [
  MaxDepth,
] extends [0]
  ? 0
  : `${MaxDepth}` extends `${string}${EvenDigit}`
    ? Dec<MaxDepth>
    : MaxDepth;

/**
 * 深さ制限付き df-pn の反復深化ループ（深さ `1, 3, 5, ..., OddMaxDepth`）。
 *
 * - 各深さ反復ごとにキャッシュを `EmptyDfPnCache` から開始することで、
 *   浅い深さの `depth-limit` 反証が深い探索へ誤混入するリスクを構造的に排除する。
 * - 最初に詰みが証明された深さ `CurrentDepth` で最短手数が確定し、
 *   直後に `VerifyDfPnRootFirstMoves` が全最短初手を同一共有予算・同一キャッシュで検証する。
 * - 最終深さ `CurrentDepth === OddMaxDepth` では `AllowOpenDL = true` として
 *   確定不詰（`no-mate`）と深さ制限（`depth-limit`）を厳密に判別する。
 */
export type DfPnIterativeDeepeningLoop<
  RootPos extends Position,
  OrderedRootMoves extends readonly Move[],
  CurrentDepth extends number,
  OddMaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  Strategy extends DfPnCacheStrategy,
> = Gt<CurrentDepth, OddMaxDepth> extends true
  ? { readonly kind: "depth-limit"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly kind: "node-limit"; readonly remainingBudget: Budget }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? Dec<CurrentDepth> extends infer ChildRem extends number
        ? InitFreshChildren<OrderedRootMoves> extends infer InitChildren extends
            readonly DfPnChildEntry[]
          ? ([CurrentDepth] extends [OddMaxDepth]
              ? true
              : false) extends infer IsFinalDepth extends boolean
            ? DfPnRootORLoop<
                RootPos,
                ChildRem,
                AfterRoot,
                Rules,
                readonly [RootPos],
                IsFinalDepth,
                EmptyDfPnCache,
                Strategy,
                InitChildren
              > extends infer LoopRes extends DfPnRootORLoopOutcome
              ? LoopRes extends {
                  readonly kind: "mate";
                  readonly children: infer DoneChildren extends
                    readonly DfPnChildEntry[];
                  readonly cache: infer ProofCache extends DfPnCache;
                  readonly remainingBudget: infer AfterProof extends NodeBudget;
                }
                ? VerifyDfPnRootFirstMoves<
                    RootPos,
                    ChildRem,
                    DoneChildren,
                    AfterProof,
                    Rules,
                    readonly [RootPos],
                    ProofCache,
                    Strategy
                  > extends infer VerifyRes
                  ? VerifyRes extends {
                      readonly kind: "ok";
                      readonly provedWitnesses: infer Proved extends
                        readonly DfPnProvedANDWitness[];
                      readonly remainingBudget: infer AfterVerify extends
                        NodeBudget;
                    }
                    ? ExtractDfPnRootMateOutcome<
                        Proved,
                        RootPos,
                        CurrentDepth,
                        AfterVerify,
                        Rules,
                        Strategy,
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
                : LoopRes extends {
                      readonly kind: "no-mate";
                      readonly remainingBudget: infer AfterProof extends
                        NodeBudget;
                    }
                  ? {
                      readonly kind: "no-mate";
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
                          readonly reason: infer Reason extends
                            InternalErrorReason;
                          readonly remainingBudget: infer AfterProof extends
                            NodeBudget;
                        }
                      ? {
                          readonly kind: "internal-error";
                          readonly reason: Reason;
                          readonly remainingBudget: AfterProof;
                        }
                      : IsFinalDepth extends true
                        ? {
                            readonly kind: "depth-limit";
                            readonly remainingBudget: LoopRes["remainingBudget"];
                          }
                        : Add<CurrentDepth, 2> extends infer NextDepth extends
                              number
                          ? DfPnIterativeDeepeningLoop<
                              RootPos,
                              OrderedRootMoves,
                              NextDepth,
                              OddMaxDepth,
                              LoopRes["remainingBudget"],
                              Rules,
                              IncludeVariations,
                              Strategy
                            >
                          : {
                              readonly kind: "internal-error";
                              readonly reason: "unexpected-search-state";
                              readonly remainingBudget: LoopRes["remainingBudget"];
                            }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: AfterRoot;
                }
            : never
          : never
        : never
      : never;
