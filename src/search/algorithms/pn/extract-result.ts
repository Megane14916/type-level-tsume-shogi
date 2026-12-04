import type {
  Gt,
  Gte,
  Inc,
  IsPositive,
  Max,
  Sub,
} from "../../../core/arithmetic";
import type { TotalHandCount } from "../../../position/hand";
import type { Move, Position } from "../../../position/position";
import type { ApplyMoveUnchecked } from "../../../rules/apply";
import type { PositionHistory } from "../../../rules/repetition";
import type { NodeBudget } from "../../budget";
import type {
  AlgorithmSearchResult,
  DefenseVariation,
  InternalErrorReason,
  SearchRulesMode,
  SolutionEntry,
} from "../../types";
import type { PNProveShorterSubtree } from "./search";
import type {
  PNExtractedLine,
  PNExtractOutcome,
  PNProvedANDInternalNode,
  PNProvedANDNode,
  PNProvedORNode,
  PNRootMateOutcome,
  PNRootSearchOutcome,
  PNTerminalMateNode,
} from "./types";

/**
 * 証明済み AND 部分木に含まれる手順の最大手数（木上の構造手数）を計算する。
 * `PNTerminalMateNode` は `1`（攻め方の最終着手 1 手）、
 * `PNProvedANDInternalNode` は `1 + max(1 + childORLen)`。
 */
type ProofTreeANDLength<Node extends PNProvedANDNode> =
  Node extends PNTerminalMateNode
    ? 1
    : Node extends PNProvedANDInternalNode
      ? ProofTreeRepliesMaxLen<Node["children"], 0> extends infer MaxRep extends
          number
        ? Inc<MaxRep>
        : never
      : never;

type ProofTreeRepliesMaxLen<
  Replies extends readonly PNProvedORNode[],
  Acc extends number,
> = Replies extends readonly [
  infer R extends PNProvedORNode,
  ...infer Rest extends readonly PNProvedORNode[],
]
  ? ProofTreeANDLength<R["winChild"]> extends infer SubLen extends number
    ? Inc<SubLen> extends infer WithReply extends number
      ? Max<Acc, WithReply> extends infer NextAcc extends number
        ? ProofTreeRepliesMaxLen<Rest, NextAcc>
        : never
      : never
    : never
  : Acc;

type PickLongerExtracted<
  Current extends PNExtractedLine | never,
  Candidate extends PNExtractedLine,
> = [Current] extends [never]
  ? Candidate
  : Gt<Candidate["length"], Current["length"]> extends true
    ? Candidate
    : Current;

/**
 * 証明済み OR ノード（玉方の応手 `ReplyNode["move"]` の直後の攻め方局面）から、
 * 攻め方最短・玉方最長の厳密なミニマックス手順を復元する。
 *
 * - 証明木上の手数 `TreeLen` が `1` ならそれより短い詰みは原理的に存在しないため即確定。
 * - `TreeLen >= 3` の場合:
 *   - 親 AND ノードの応手が 1 つだけで、かつ親 OR ノードの真の最短手数が既に確定している（`SkipShorterCheck = true`）
 *     場合は、より短い詰みは存在し得ないため追加検証を省略。
 *   - それ以外は共有 `NodeBudget` を使って `PNProveShorterSubtree` で `Sub<TreeLen, 2>` 以下の
 *     より短い詰みが存在しないかを純粋な PN-search で確認し、見つかればそちらから復元する。
 */
type ExtractORNodeMinimax<
  Node extends PNProvedORNode,
  AfterDefensePos extends Position,
  History extends PositionHistory,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  SkipShorterCheck extends boolean,
> = ProofTreeANDLength<Node["winChild"]> extends infer TreeLen extends number
  ? [TreeLen] extends [1]
    ? Node["winChild"] extends PNTerminalMateNode
      ? {
          readonly kind: "ok";
          readonly result: {
            readonly length: 1;
            readonly line: readonly [Node["winChild"]["move"]];
            readonly remainingAttackerHand: Node["winChild"]["remainingAttackerHand"];
          };
          readonly remainingBudget: Budget;
        }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        }
    : SkipShorterCheck extends true
      ? ExtractANDNodeMinimax<
          Node["winChild"],
          AfterDefensePos,
          readonly [AfterDefensePos, ...History],
          TreeLen,
          Budget,
          Rules,
          false
        >
      : Sub<TreeLen, 2> extends infer MaxShorter extends number
        ? PNProveShorterSubtree<
            AfterDefensePos,
            MaxShorter,
            Budget,
            Rules,
            History
          > extends infer SubProof
          ? SubProof extends {
              readonly kind: "mate";
              readonly depth: infer ShorterLen extends number;
              readonly winChild: infer ShorterWin extends PNProvedANDNode;
              readonly remainingBudget: infer NextBudget extends NodeBudget;
            }
            ? ExtractANDNodeMinimax<
                ShorterWin,
                AfterDefensePos,
                readonly [AfterDefensePos, ...History],
                ShorterLen,
                NextBudget,
                Rules,
                false
              >
            : SubProof extends {
                  readonly kind: "not-found";
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                }
              ? ExtractANDNodeMinimax<
                  Node["winChild"],
                  AfterDefensePos,
                  readonly [AfterDefensePos, ...History],
                  TreeLen,
                  NextBudget,
                  Rules,
                  false
                >
              : SubProof extends {
                    readonly kind: "node-limit";
                    readonly remainingBudget: infer NextBudget extends NodeBudget;
                  }
                ? {
                    readonly kind: "node-limit";
                    readonly remainingBudget: NextBudget;
                  }
                : SubProof extends {
                      readonly kind: "internal-error";
                      readonly reason: infer Reason extends InternalErrorReason;
                      readonly remainingBudget: infer NextBudget extends NodeBudget;
                    }
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: Reason;
                      readonly remainingBudget: NextBudget;
                    }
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
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: Budget;
          }
  : {
      readonly kind: "internal-error";
      readonly reason: "unexpected-search-state";
      readonly remainingBudget: Budget;
    };

type ExtractANDRepliesLoop<
  Replies extends readonly PNProvedORNode[],
  AfterAttackPos extends Position,
  History extends PositionHistory,
  MaxPossibleReplyLen extends number,
  SingleReply extends boolean,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  Best extends PNExtractedLine | never = never,
  Vars extends readonly DefenseVariation[] = readonly [],
> = Replies extends readonly [
  infer R extends PNProvedORNode,
  ...infer Rest extends readonly PNProvedORNode[],
]
  ? ApplyMoveUnchecked<AfterAttackPos, R["move"]> extends infer AfterDefPos extends
      Position
    ? [AfterDefPos] extends [never]
      ? {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        }
      : ExtractORNodeMinimax<
          R,
          AfterDefPos,
          History,
          Budget,
          Rules,
          SingleReply
        > extends infer SubOut
        ? SubOut extends {
            readonly kind: "ok";
            readonly result: infer SubLine extends PNExtractedLine;
            readonly remainingBudget: infer NextBudget extends NodeBudget;
          }
          ? Inc<SubLine["length"]> extends infer WithReplyLen extends number
            ? {
                readonly length: WithReplyLen;
                readonly line: readonly [R["move"], ...SubLine["line"]];
                readonly remainingAttackerHand: SubLine["remainingAttackerHand"];
              } extends infer Cand extends PNExtractedLine
              ? PickLongerExtracted<Best, Cand> extends infer NextBest extends
                  PNExtractedLine
                ? [IncludeVariations] extends [true]
                  ? ExtractANDRepliesLoop<
                      Rest,
                      AfterAttackPos,
                      History,
                      MaxPossibleReplyLen,
                      SingleReply,
                      NextBudget,
                      Rules,
                      true,
                      NextBest,
                      readonly [
                        ...Vars,
                        {
                          readonly reply: R["move"];
                          readonly mateIn: Inc<Cand["length"]>;
                          readonly line: Cand["line"];
                          readonly remainingAttackerHand: Cand["remainingAttackerHand"];
                        },
                      ]
                    >
                  : // `variations: false`: 理論最大抵抗長に到達した最初の応手が見つかれば早期確定可能
                    [SubLine["length"]] extends [MaxPossibleReplyLen]
                    ? {
                        readonly kind: "ok";
                        readonly best: NextBest;
                        readonly variations: readonly [];
                        readonly remainingBudget: NextBudget;
                      }
                    : ExtractANDRepliesLoop<
                        Rest,
                        AfterAttackPos,
                        History,
                        MaxPossibleReplyLen,
                        SingleReply,
                        NextBudget,
                        Rules,
                        false,
                        NextBest,
                        readonly []
                      >
                : {
                    readonly kind: "internal-error";
                    readonly reason: "unexpected-search-state";
                    readonly remainingBudget: NextBudget;
                  }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                }
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: NextBudget;
              }
          : SubOut extends {
                readonly kind: "node-limit";
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
            ? {
                readonly kind: "node-limit";
                readonly remainingBudget: NextBudget;
              }
            : SubOut extends {
                  readonly kind: "internal-error";
                  readonly reason: infer Reason extends InternalErrorReason;
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                }
              ? {
                  readonly kind: "internal-error";
                  readonly reason: Reason;
                  readonly remainingBudget: NextBudget;
                }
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
  : [Best] extends [never]
    ? {
        readonly kind: "internal-error";
        readonly reason: "unexpected-search-state";
        readonly remainingBudget: Budget;
      }
    : {
        readonly kind: "ok";
        readonly best: Best;
        readonly variations: Vars;
        readonly remainingBudget: Budget;
      };

type PrefixDefenseVariations<
  FirstMove extends Move,
  Vars extends readonly DefenseVariation[],
  Acc extends readonly DefenseVariation[] = readonly [],
> = Vars extends readonly [
  infer V extends DefenseVariation,
  ...infer Rest extends readonly DefenseVariation[],
]
  ? PrefixDefenseVariations<
      FirstMove,
      Rest,
      readonly [
        ...Acc,
        {
          readonly reply: V["reply"];
          readonly mateIn: V["mateIn"];
          readonly line: readonly [FirstMove, ...V["line"]];
          readonly remainingAttackerHand: V["remainingAttackerHand"];
        },
      ]
    >
  : Acc;

/**
 * 証明済み AND ノード（攻め方の着手 `Node["move"]` の直後の玉方局面）から
 * 厳密なミニマックス手順（および要求時の `variations`）を復元する。
 */
export type ExtractANDNodeMinimax<
  Node extends PNProvedANDNode,
  BeforeAttackPos extends Position,
  History extends PositionHistory,
  KnownTotalLen extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
> = Node extends PNTerminalMateNode
  ? {
      readonly kind: "ok";
      readonly result: {
        readonly length: 1;
        readonly line: readonly [Node["move"]];
        readonly remainingAttackerHand: Node["remainingAttackerHand"];
      };
      readonly variations: readonly [];
      readonly remainingBudget: Budget;
    }
  : Node extends PNProvedANDInternalNode
    ? ApplyMoveUnchecked<BeforeAttackPos, Node["move"]> extends infer AfterAtk extends
        Position
      ? [AfterAtk] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly remainingBudget: Budget;
          }
        : Sub<KnownTotalLen, 2> extends infer MaxReplyLen extends number
          ? ExtractANDRepliesLoop<
              Node["children"],
              AfterAtk,
              History,
              MaxReplyLen,
              Node["children"]["length"] extends 1 ? true : false,
              Budget,
              Rules,
              IncludeVariations
            > extends infer RepOut
            ? RepOut extends {
                readonly kind: "ok";
                readonly best: infer Best extends PNExtractedLine;
                readonly variations: infer RawVars extends
                  readonly DefenseVariation[];
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
              ? {
                  readonly kind: "ok";
                  readonly result: {
                    readonly length: Inc<Best["length"]>;
                    readonly line: readonly [Node["move"], ...Best["line"]];
                    readonly remainingAttackerHand: Best["remainingAttackerHand"];
                  };
                  readonly variations: [IncludeVariations] extends [true]
                    ? PrefixDefenseVariations<Node["move"], RawVars>
                    : readonly [];
                  readonly remainingBudget: NextBudget;
                }
              : RepOut extends {
                    readonly kind: "node-limit";
                    readonly remainingBudget: infer NextBudget extends NodeBudget;
                  }
                ? {
                    readonly kind: "node-limit";
                    readonly remainingBudget: NextBudget;
                  }
                : RepOut extends {
                      readonly kind: "internal-error";
                      readonly reason: infer Reason extends InternalErrorReason;
                      readonly remainingBudget: infer NextBudget extends NodeBudget;
                    }
                  ? {
                      readonly kind: "internal-error";
                      readonly reason: Reason;
                      readonly remainingBudget: NextBudget;
                    }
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
              readonly reason: "unexpected-search-state";
              readonly remainingBudget: Budget;
            }
      : {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        }
    : {
        readonly kind: "internal-error";
        readonly reason: "unexpected-search-state";
        readonly remainingBudget: Budget;
      };

type CollectFirstMoves<
  Nodes extends readonly PNProvedANDNode[],
  Acc extends readonly Move[] = readonly [],
> = Nodes extends readonly [
  infer H extends PNProvedANDNode,
  ...infer Rest extends readonly PNProvedANDNode[],
]
  ? CollectFirstMoves<Rest, readonly [...Acc, H["move"]]>
  : Acc;

type BuildSolutionsLoop<
  Nodes extends readonly PNProvedANDNode[],
  RootPos extends Position,
  MateIn extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Acc extends readonly SolutionEntry[] = readonly [],
> = Nodes extends readonly [
  infer H extends PNProvedANDNode,
  ...infer Rest extends readonly PNProvedANDNode[],
]
  ? ExtractANDNodeMinimax<
      H,
      RootPos,
      readonly [RootPos],
      MateIn,
      Budget,
      Rules,
      false
    > extends infer Out
    ? Out extends {
        readonly kind: "ok";
        readonly result: infer Line extends PNExtractedLine;
        readonly remainingBudget: infer NextBudget extends NodeBudget;
      }
      ? IsPositive<
          TotalHandCount<Line["remainingAttackerHand"]>
        > extends infer Extra extends boolean
        ? BuildSolutionsLoop<
            Rest,
            RootPos,
            MateIn,
            NextBudget,
            Rules,
            readonly [
              ...Acc,
              {
                readonly firstMove: H["move"];
                readonly mateIn: Line["length"];
                readonly line: Line["line"];
                readonly remainingAttackerHand: Line["remainingAttackerHand"];
                readonly hasExtraPieces: Extra;
              },
            ]
          >
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: NextBudget;
          }
      : Out extends {
            readonly kind: "node-limit";
            readonly remainingBudget: infer NextBudget extends NodeBudget;
          }
        ? {
            readonly kind: "node-limit";
            readonly remainingBudget: NextBudget;
          }
        : Out extends {
              readonly kind: "internal-error";
              readonly reason: infer Reason extends InternalErrorReason;
              readonly remainingBudget: infer NextBudget extends NodeBudget;
            }
          ? {
              readonly kind: "internal-error";
              readonly reason: Reason;
              readonly remainingBudget: NextBudget;
            }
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
      readonly kind: "ok";
      readonly solutions: Acc;
      readonly remainingBudget: Budget;
    };

/**
 * 全最短初手の証明済み AND 部分木群から、`PNRootMateOutcome` を復元・組み立てる。
 * - `IncludeVariations = false` のときは先頭初手のみの代表手順を復元し、不要な `solutions` / `variations` を構築しない。
 * - `IncludeVariations = true` のときは代表初手の全応手変化 `variations` と全最短初手の `solutions` を構築する。
 */
export type ExtractRootMateOutcome<
  ProvedChildren extends readonly PNProvedANDNode[],
  RootPos extends Position,
  MateIn extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
> = ProvedChildren extends readonly [
  infer First extends PNProvedANDNode,
  ...infer Rest extends readonly PNProvedANDNode[],
]
  ? ExtractANDNodeMinimax<
      First,
      RootPos,
      readonly [RootPos],
      MateIn,
      Budget,
      Rules,
      IncludeVariations
    > extends infer FirstOut
    ? FirstOut extends {
        readonly kind: "ok";
        readonly result: infer RepLine extends PNExtractedLine;
        readonly variations: infer RepVars extends readonly DefenseVariation[];
        readonly remainingBudget: infer AfterFirst extends NodeBudget;
      }
      ? CollectFirstMoves<ProvedChildren> extends infer FirstMoves extends
          readonly Move[]
        ? [IncludeVariations] extends [true]
          ? IsPositive<
              TotalHandCount<RepLine["remainingAttackerHand"]>
            > extends infer FirstExtra extends boolean
            ? BuildSolutionsLoop<
                Rest,
                RootPos,
                MateIn,
                AfterFirst,
                Rules,
                readonly [
                  {
                    readonly firstMove: First["move"];
                    readonly mateIn: RepLine["length"];
                    readonly line: RepLine["line"];
                    readonly remainingAttackerHand: RepLine["remainingAttackerHand"];
                    readonly hasExtraPieces: FirstExtra;
                  },
                ]
              > extends infer SolOut
              ? SolOut extends {
                  readonly kind: "ok";
                  readonly solutions: infer Solutions extends
                    readonly SolutionEntry[];
                  readonly remainingBudget: infer FinalBudget extends NodeBudget;
                }
                ? {
                    readonly kind: "mate";
                    readonly length: RepLine["length"];
                    readonly line: RepLine["line"];
                    readonly firstMoves: FirstMoves;
                    readonly solutions: Solutions;
                    readonly variations: RepVars;
                    readonly remainingBudget: FinalBudget;
                    readonly remainingAttackerHand: RepLine["remainingAttackerHand"];
                  }
                : SolOut extends {
                      readonly kind: "node-limit";
                      readonly remainingBudget: infer FinalBudget extends
                        NodeBudget;
                    }
                  ? {
                      readonly kind: "node-limit";
                      readonly remainingBudget: FinalBudget;
                    }
                  : SolOut extends {
                        readonly kind: "internal-error";
                        readonly reason: infer Reason extends
                          InternalErrorReason;
                        readonly remainingBudget: infer FinalBudget extends
                          NodeBudget;
                      }
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: Reason;
                        readonly remainingBudget: FinalBudget;
                      }
                    : {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: AfterFirst;
                      }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: AfterFirst;
                }
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly remainingBudget: AfterFirst;
              }
          : {
              readonly kind: "mate";
              readonly length: RepLine["length"];
              readonly line: RepLine["line"];
              readonly firstMoves: FirstMoves;
              readonly solutions: readonly [];
              readonly variations: readonly [];
              readonly remainingBudget: AfterFirst;
              readonly remainingAttackerHand: RepLine["remainingAttackerHand"];
            }
        : {
            readonly kind: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly remainingBudget: AfterFirst;
          }
      : FirstOut extends {
            readonly kind: "node-limit";
            readonly remainingBudget: infer AfterFirst extends NodeBudget;
          }
        ? {
            readonly kind: "node-limit";
            readonly remainingBudget: AfterFirst;
          }
        : FirstOut extends {
              readonly kind: "internal-error";
              readonly reason: infer Reason extends InternalErrorReason;
              readonly remainingBudget: infer AfterFirst extends NodeBudget;
            }
          ? {
              readonly kind: "internal-error";
              readonly reason: Reason;
              readonly remainingBudget: AfterFirst;
            }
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
      readonly reason: "unexpected-search-state";
      readonly remainingBudget: Budget;
    };

/**
 * `PNRootMateOutcome` を公開 `AlgorithmSearchResult` へ整形する。
 */
export type FormatPNSolvedResult<
  Res extends PNRootMateOutcome,
  IncludeVariations extends boolean,
> = Gte<Res["firstMoves"]["length"], 2> extends infer MultiFirst extends boolean
  ? [MultiFirst] extends [never]
    ? { status: "internal-error"; reason: "unexpected-search-state" }
    : IsPositive<
          TotalHandCount<Res["remainingAttackerHand"]>
        > extends infer Extra extends boolean
      ? [Extra] extends [never]
        ? { status: "internal-error"; reason: "unexpected-search-state" }
        : [IncludeVariations] extends [true]
          ? {
              status: "solved";
              mateIn: Res["length"];
              solution: Res["line"];
              firstMoves: Res["firstMoves"];
              remainingAttackerHand: Res["remainingAttackerHand"];
              hasExtraPieces: Extra;
              hasMultipleShortestFirstMoves: MultiFirst;
              hasMultipleSolutions: MultiFirst;
              solutions: Res["solutions"];
              variations: Res["variations"];
            }
          : {
              status: "solved";
              mateIn: Res["length"];
              solution: Res["line"];
              firstMoves: Res["firstMoves"];
              remainingAttackerHand: Res["remainingAttackerHand"];
              hasExtraPieces: Extra;
              hasMultipleShortestFirstMoves: MultiFirst;
              hasMultipleSolutions: MultiFirst;
            }
      : { status: "internal-error"; reason: "unexpected-search-state" }
  : { status: "internal-error"; reason: "unexpected-search-state" };

/**
 * `PNRootSearchOutcome` を公開 `AlgorithmSearchResult` へ変換する。
 */
export type HandlePNRootOutcome<
  IncludeVariations extends boolean,
  Res extends PNRootSearchOutcome,
> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends {
        readonly kind: "internal-error";
        readonly reason: infer Reason extends InternalErrorReason;
      }
    ? { status: "internal-error"; reason: Reason }
    : Res extends PNRootMateOutcome
      ? FormatPNSolvedResult<Res, IncludeVariations>
      : Res extends { readonly kind: "no-mate" }
        ? { status: "no-mate" }
        : Res extends { readonly kind: "node-limit" }
          ? { status: "node-limit" }
          : Res extends { readonly kind: "depth-limit" }
            ? { status: "depth-limit" }
            : { status: "internal-error"; reason: "unexpected-search-state" };
