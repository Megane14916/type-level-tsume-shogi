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
  DefenseVariation,
  InternalErrorReason,
  SearchRulesMode,
  SolutionEntry,
} from "../../types";
import type { DfPnProveShorterSubtree } from "./search";
import type {
  DfPnANDInternalMateWitness,
  DfPnCacheStrategy,
  DfPnExtractedLine,
  DfPnORMateWitness,
  DfPnProvedANDWitness,
  DfPnRootMateOutcome,
  DfPnRootSearchOutcome,
  DfPnTerminalMateWitness,
} from "./types";

type WitnessANDLength<W extends DfPnProvedANDWitness> =
  W extends DfPnTerminalMateWitness
    ? 1
    : W extends DfPnANDInternalMateWitness
      ? WitnessRepliesMaxLen<W["replies"], 0> extends infer MaxRep extends
          number
        ? Inc<MaxRep>
        : never
      : never;

type WitnessRepliesMaxLen<
  Replies extends readonly DfPnORMateWitness[],
  Acc extends number,
> = Replies extends readonly [
  infer R extends DfPnORMateWitness,
  ...infer Rest extends readonly DfPnORMateWitness[],
]
  ? WitnessANDLength<R["winChild"]> extends infer SubLen extends number
    ? Inc<SubLen> extends infer WithReply extends number
      ? Max<Acc, WithReply> extends infer NextAcc extends number
        ? WitnessRepliesMaxLen<Rest, NextAcc>
        : never
      : never
    : never
  : Acc;

type PickLongerExtracted<
  Current extends DfPnExtractedLine | never,
  Candidate extends DfPnExtractedLine,
> = [Current] extends [never]
  ? Candidate
  : Gt<Candidate["length"], Current["length"]> extends true
    ? Candidate
    : Current;

/**
 * 証明証（`DfPnORMateWitness`）から厳密な攻め方最短・玉方最長手順を復元する。
 * `TreeLen >= 3` の内側ノードでは同一の df-pn エンジン（`DfPnProveShorterSubtree`）で
 * より短い詰みの有無を共有予算内で検証する（既存 IDDFS / PN-search へのフォールバックなし）。
 */
type ExtractORWitnessMinimax<
  W extends DfPnORMateWitness,
  AfterDefensePos extends Position,
  History extends PositionHistory,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Strategy extends DfPnCacheStrategy,
  SkipShorterCheck extends boolean,
> = WitnessANDLength<W["winChild"]> extends infer TreeLen extends number
  ? [TreeLen] extends [1]
    ? W["winChild"] extends DfPnTerminalMateWitness
      ? {
          readonly kind: "ok";
          readonly result: {
            readonly length: 1;
            readonly line: readonly [W["winChild"]["move"]];
            readonly remainingAttackerHand: W["winChild"]["remainingAttackerHand"];
          };
          readonly remainingBudget: Budget;
        }
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        }
    : SkipShorterCheck extends true
      ? ExtractANDWitnessMinimax<
          W["winChild"],
          AfterDefensePos,
          readonly [AfterDefensePos, ...History],
          TreeLen,
          Budget,
          Rules,
          Strategy,
          false
        >
      : Sub<TreeLen, 2> extends infer MaxShorter extends number
        ? DfPnProveShorterSubtree<
            AfterDefensePos,
            MaxShorter,
            Budget,
            Rules,
            History,
            Strategy
          > extends infer SubProof
          ? SubProof extends {
              readonly kind: "mate";
              readonly depth: infer ShorterLen extends number;
              readonly winChild: infer ShorterWin extends DfPnProvedANDWitness;
              readonly remainingBudget: infer NextBudget extends NodeBudget;
            }
            ? ExtractANDWitnessMinimax<
                ShorterWin,
                AfterDefensePos,
                readonly [AfterDefensePos, ...History],
                ShorterLen,
                NextBudget,
                Rules,
                Strategy,
                false
              >
            : SubProof extends {
                  readonly kind: "not-found";
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                }
              ? ExtractANDWitnessMinimax<
                  W["winChild"],
                  AfterDefensePos,
                  readonly [AfterDefensePos, ...History],
                  TreeLen,
                  NextBudget,
                  Rules,
                  Strategy,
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
  Replies extends readonly DfPnORMateWitness[],
  AfterAttackPos extends Position,
  History extends PositionHistory,
  MaxPossibleReplyLen extends number,
  SingleReply extends boolean,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Strategy extends DfPnCacheStrategy,
  IncludeVariations extends boolean,
  Best extends DfPnExtractedLine | never = never,
  Vars extends readonly DefenseVariation[] = readonly [],
> = Replies extends readonly [
  infer R extends DfPnORMateWitness,
  ...infer Rest extends readonly DfPnORMateWitness[],
]
  ? ApplyMoveUnchecked<AfterAttackPos, R["move"]> extends infer AfterDefPos extends
      Position
    ? [AfterDefPos] extends [never]
      ? {
          readonly kind: "internal-error";
          readonly reason: "move-application-failed";
          readonly remainingBudget: Budget;
        }
      : ExtractORWitnessMinimax<
          R,
          AfterDefPos,
          History,
          Budget,
          Rules,
          Strategy,
          SingleReply
        > extends infer SubOut
        ? SubOut extends {
            readonly kind: "ok";
            readonly result: infer SubLine extends DfPnExtractedLine;
            readonly remainingBudget: infer NextBudget extends NodeBudget;
          }
          ? Inc<SubLine["length"]> extends infer WithReplyLen extends number
            ? {
                readonly length: WithReplyLen;
                readonly line: readonly [R["move"], ...SubLine["line"]];
                readonly remainingAttackerHand: SubLine["remainingAttackerHand"];
              } extends infer Cand extends DfPnExtractedLine
              ? PickLongerExtracted<Best, Cand> extends infer NextBest extends
                  DfPnExtractedLine
                ? [IncludeVariations] extends [true]
                  ? ExtractANDRepliesLoop<
                      Rest,
                      AfterAttackPos,
                      History,
                      MaxPossibleReplyLen,
                      SingleReply,
                      NextBudget,
                      Rules,
                      Strategy,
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
                  : [SubLine["length"]] extends [MaxPossibleReplyLen]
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
                        Strategy,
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

export type ExtractANDWitnessMinimax<
  W extends DfPnProvedANDWitness,
  BeforeAttackPos extends Position,
  History extends PositionHistory,
  KnownTotalLen extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Strategy extends DfPnCacheStrategy,
  IncludeVariations extends boolean,
> = W extends DfPnTerminalMateWitness
  ? {
      readonly kind: "ok";
      readonly result: {
        readonly length: 1;
        readonly line: readonly [W["move"]];
        readonly remainingAttackerHand: W["remainingAttackerHand"];
      };
      readonly variations: readonly [];
      readonly remainingBudget: Budget;
    }
  : W extends DfPnANDInternalMateWitness
    ? ApplyMoveUnchecked<BeforeAttackPos, W["move"]> extends infer AfterAtk extends
        Position
      ? [AfterAtk] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-application-failed";
            readonly remainingBudget: Budget;
          }
        : Sub<KnownTotalLen, 2> extends infer MaxReplyLen extends number
          ? ExtractANDRepliesLoop<
              W["replies"],
              AfterAtk,
              History,
              MaxReplyLen,
              W["replies"]["length"] extends 1 ? true : false,
              Budget,
              Rules,
              Strategy,
              IncludeVariations
            > extends infer RepOut
            ? RepOut extends {
                readonly kind: "ok";
                readonly best: infer Best extends DfPnExtractedLine;
                readonly variations: infer RawVars extends
                  readonly DefenseVariation[];
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
              ? {
                  readonly kind: "ok";
                  readonly result: {
                    readonly length: Inc<Best["length"]>;
                    readonly line: readonly [W["move"], ...Best["line"]];
                    readonly remainingAttackerHand: Best["remainingAttackerHand"];
                  };
                  readonly variations: [IncludeVariations] extends [true]
                    ? PrefixDefenseVariations<W["move"], RawVars>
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
  Nodes extends readonly DfPnProvedANDWitness[],
  Acc extends readonly Move[] = readonly [],
> = Nodes extends readonly [
  infer H extends DfPnProvedANDWitness,
  ...infer Rest extends readonly DfPnProvedANDWitness[],
]
  ? CollectFirstMoves<Rest, readonly [...Acc, H["move"]]>
  : Acc;

type BuildSolutionsLoop<
  Nodes extends readonly DfPnProvedANDWitness[],
  RootPos extends Position,
  MateIn extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Strategy extends DfPnCacheStrategy,
  Acc extends readonly SolutionEntry[] = readonly [],
> = Nodes extends readonly [
  infer H extends DfPnProvedANDWitness,
  ...infer Rest extends readonly DfPnProvedANDWitness[],
]
  ? ExtractANDWitnessMinimax<
      H,
      RootPos,
      readonly [RootPos],
      MateIn,
      Budget,
      Rules,
      Strategy,
      false
    > extends infer Out
    ? Out extends {
        readonly kind: "ok";
        readonly result: infer Line extends DfPnExtractedLine;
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
            Strategy,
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

export type ExtractDfPnRootMateOutcome<
  ProvedWitnesses extends readonly DfPnProvedANDWitness[],
  RootPos extends Position,
  MateIn extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Strategy extends DfPnCacheStrategy,
  IncludeVariations extends boolean,
> = ProvedWitnesses extends readonly [
  infer First extends DfPnProvedANDWitness,
  ...infer Rest extends readonly DfPnProvedANDWitness[],
]
  ? ExtractANDWitnessMinimax<
      First,
      RootPos,
      readonly [RootPos],
      MateIn,
      Budget,
      Rules,
      Strategy,
      IncludeVariations
    > extends infer FirstOut
    ? FirstOut extends {
        readonly kind: "ok";
        readonly result: infer RepLine extends DfPnExtractedLine;
        readonly variations: infer RepVars extends readonly DefenseVariation[];
        readonly remainingBudget: infer AfterFirst extends NodeBudget;
      }
      ? CollectFirstMoves<ProvedWitnesses> extends infer FirstMoves extends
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
                Strategy,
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

export type FormatDfPnSolvedResult<
  Res extends DfPnRootMateOutcome,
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

export type HandleDfPnRootOutcome<
  IncludeVariations extends boolean,
  Res extends DfPnRootSearchOutcome,
> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends {
        readonly kind: "internal-error";
        readonly reason: infer Reason extends InternalErrorReason;
      }
    ? { status: "internal-error"; reason: Reason }
    : Res extends DfPnRootMateOutcome
      ? FormatDfPnSolvedResult<Res, IncludeVariations>
      : Res extends { readonly kind: "no-mate" }
        ? { status: "no-mate" }
        : Res extends { readonly kind: "node-limit" }
          ? { status: "node-limit" }
          : Res extends { readonly kind: "depth-limit" }
            ? { status: "depth-limit" }
            : { status: "internal-error"; reason: "unexpected-search-state" };
