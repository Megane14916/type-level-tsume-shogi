import type { Dec, Gt, Inc, IsPositive, Lt, Sub } from "../../../core/arithmetic";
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

/**
 * Bounded DFS におけるルートノード専用の探索結果。
 * 複数の最短初手・複数解答（`variations: true` 時）・代表初手の変化手順・内部エラーを保持する。
 */
export type BoundedRootMateOutcome = {
  kind: "mate";
  length: number;
  line: readonly Move[];
  firstMoves: readonly Move[];
  solutions: readonly SolutionEntry[];
  variations: readonly DefenseVariation[];
  remainingBudget: NodeBudget;
  remainingAttackerHand: Hand;
};

export type BoundedRootSearchOutcome =
  | BoundedRootMateOutcome
  | Exclude<SearchOutcome, MateSearchOutcome>;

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
 * 攻め方（OR ノード）で生成された王手候補タプルを評価する内部ディスパッチ。
 * `never` を空タプル（`no-mate`）と混同せず `move-generation-failed` として伝播させる。
 */
export type DispatchBoundedAttackMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
  CutoffOnDepthLimit extends boolean,
> = [Moves] extends [never]
  ? {
      kind: "internal-error";
      reason: "move-generation-failed";
      remainingBudget: NextBudget;
    }
  : [Moves] extends [readonly []]
    ? { kind: "no-mate"; remainingBudget: NextBudget }
    : [RemainingPly] extends [0]
      ? {
          kind: "unknown";
          reason: "depth-limit";
          remainingBudget: NextBudget;
        }
      : BoundedAttackLoop<
          Pos,
          RemainingPly,
          NextBudget,
          Rules,
          readonly [Pos, ...History],
          Moves,
          CutoffOnDepthLimit
        >;

/**
 * 玉方（AND ノード）で生成された応手候補タプルを評価する内部ディスパッチ。
 * `never` を空タプル（`mate`）と混同せず `move-generation-failed` として伝播させる。
 */
export type DispatchBoundedDefenseMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
  CutoffOnDepthLimit extends boolean,
> = [Replies] extends [never]
  ? {
      kind: "internal-error";
      reason: "move-generation-failed";
      remainingBudget: NextBudget;
    }
  : [Replies] extends [readonly []]
    ? {
        kind: "mate";
        length: 0;
        line: readonly [];
        remainingBudget: NextBudget;
        remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
      }
    : BoundedDefendLoop<
        Pos,
        RemainingPly,
        NextBudget,
        Rules,
        History,
        Replies,
        CutoffOnDepthLimit
      >;

/**
 * Bounded DFS の非ルート攻め方（OR ノード）候補手ループ。
 *
 * - 1 手詰（`length = 1`）を発見した場合はこれより短い詰みが存在しないため即座に無損失早期終了する。
 * - 長さ `L >= 3` の詰みを発見した場合は残り兄弟手の探索上限を `Sub<L, 2>` に狭め、
 *   かつ `CutoffOnDepthLimit = true` を有効化して最短手数を保証しつつ不要な探索を枝刈りする。
 * - 兄弟手が `depth-limit` を返しても、既に発見済みの `BestMate` より短い詰みは存在しないため
 *   `BestMate` の最短性は損なわれない。一方、`node-limit` や `internal-error` が発生した場合は
 *   最短性が未確定または内部計算失敗のため `BestMate` を返さず即座に伝播させる。
 */
export type BoundedAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
  CutoffOnDepthLimit extends boolean = false,
  BestMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          kind: "internal-error";
          reason: "move-application-failed";
          remainingBudget: Budget;
        }
      : BoundedDefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            CutoffOnDepthLimit
          > extends infer Res extends SearchOutcome
        ? [Res] extends [never]
          ? {
              kind: "internal-error";
              reason: "unexpected-search-state";
              remainingBudget: Budget;
            }
          : Res extends InternalErrorOutcome
            ? Res
            : Res extends MateSearchOutcome
              ? {
                  kind: "mate";
                  length: Inc<Res["length"]>;
                  line: readonly [M, ...Res["line"]];
                  remainingBudget: Res["remainingBudget"];
                  remainingAttackerHand: Res["remainingAttackerHand"];
                } extends infer Cand extends MateSearchOutcome
                ? [Cand["length"]] extends [1]
                  ? Cand
                  : PickShorterMate<BestMate, Cand> extends infer NextBest extends MateSearchOutcome
                    ? Sub<NextBest["length"], 2> extends infer TighterPly extends number
                      ? [TighterPly] extends [never]
                        ? NextBest
                        : BoundedAttackLoop<
                            Pos,
                            TighterPly,
                            Res["remainingBudget"],
                            Rules,
                            History,
                            Rest,
                            true,
                            NextBest,
                            UnknownAcc
                          >
                      : NextBest
                    : {
                        kind: "internal-error";
                        reason: "unexpected-search-state";
                        remainingBudget: Res["remainingBudget"];
                      }
                : {
                    kind: "internal-error";
                    reason: "unexpected-search-state";
                    remainingBudget: Res["remainingBudget"];
                  }
              : Res extends {
                    kind: "unknown";
                    reason: infer Reason extends UnknownReason;
                  }
                ? [Reason] extends ["node-limit"]
                  ? {
                      kind: "unknown";
                      reason: "node-limit";
                      remainingBudget: ZeroBudget;
                    }
                  : BoundedAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
                      CutoffOnDepthLimit,
                      BestMate,
                      MergeUnknownReason<UnknownAcc, Reason>
                    >
                : Res extends { kind: "no-mate" }
                  ? BoundedAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
                      CutoffOnDepthLimit,
                      BestMate,
                      UnknownAcc
                    >
                  : {
                      kind: "internal-error";
                      reason: "unexpected-search-state";
                      remainingBudget: Budget;
                    }
        : {
            kind: "internal-error";
            reason: "unexpected-search-state";
            remainingBudget: Budget;
          }
    : {
        kind: "internal-error";
        reason: "move-application-failed";
        remainingBudget: Budget;
      }
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? { kind: "no-mate"; remainingBudget: Budget }
      : { kind: "unknown"; reason: UnknownAcc; remainingBudget: Budget }
    : {
        kind: "mate";
        length: BestMate["length"];
        line: BestMate["line"];
        remainingBudget: Budget;
        remainingAttackerHand: BestMate["remainingAttackerHand"];
      };

/**
 * Bounded DFS の非ルート攻め方（OR ノード）の評価。
 * 連続王手の千日手検出・ノード予算消費・候補手順序付けの定義は IDDFS と揃える。
 */
export type BoundedAttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
  CutoffOnDepthLimit extends boolean = false,
> = IsPerpetualCheckRepetitionUnchecked<Pos, History> extends true
  ? { kind: "no-mate"; remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? { kind: "unknown"; reason: "node-limit"; remainingBudget: ZeroBudget }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends readonly Move[]
        ? [RawMoves] extends [never]
          ? {
              kind: "internal-error";
              reason: "move-generation-failed";
              remainingBudget: NextBudget;
            }
          : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
            ? DispatchBoundedAttackMoves<
                Pos,
                RemainingPly,
                NextBudget,
                Rules,
                History,
                Moves,
                CutoffOnDepthLimit
              >
            : {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
        : {
            kind: "internal-error";
            reason: "move-generation-failed";
            remainingBudget: NextBudget;
          }
      : {
          kind: "internal-error";
          reason: "unexpected-search-state";
          remainingBudget: Budget;
        };

/**
 * Bounded DFS の非ルート玉方（AND ノード）応手ループ。
 *
 * - いずれかの応手で `no-mate`（確定逃れ）が得られた場合は即座に早期終了する。
 * - 祖先 OR ノードに既に確定済み `BestMate` が存在する状態（`CutoffOnDepthLimit = true`）では、
 *   いずれかの応手が `depth-limit` に達した時点で現在の攻め筋は祖先の最短手数を更新・同率達成できないことが
 *   確定するため、残り応手を探索せず即座に `depth-limit` で枝刈り（fail-low cutoff）する。
 * - 祖先に `BestMate` が無い状態（`CutoffOnDepthLimit = false`）では、後続応手で `no-mate`（確定逃れ）を
 *   証明できる可能性があるため、`depth-limit` が出ても残り応手を継続検証する。
 */
export type BoundedDefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
  CutoffOnDepthLimit extends boolean = false,
  WorstMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
> = Replies extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          kind: "internal-error";
          reason: "move-application-failed";
          remainingBudget: Budget;
        }
      : BoundedAttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            CutoffOnDepthLimit
          > extends infer Res extends SearchOutcome
        ? [Res] extends [never]
          ? {
              kind: "internal-error";
              reason: "unexpected-search-state";
              remainingBudget: Budget;
            }
          : Res extends InternalErrorOutcome
            ? Res
            : Res extends { kind: "no-mate" }
              ? { kind: "no-mate"; remainingBudget: Res["remainingBudget"] }
              : Res extends {
                    kind: "unknown";
                    reason: infer Reason extends UnknownReason;
                  }
                ? [Reason] extends ["node-limit"]
                  ? {
                      kind: "unknown";
                      reason: "node-limit";
                      remainingBudget: ZeroBudget;
                    }
                  : [CutoffOnDepthLimit] extends [true]
                    ? {
                        kind: "unknown";
                        reason: Reason;
                        remainingBudget: Res["remainingBudget"];
                      }
                    : BoundedDefendLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
                        CutoffOnDepthLimit,
                        WorstMate,
                        MergeUnknownReason<UnknownAcc, Reason>
                      >
                : Res extends MateSearchOutcome
                  ? {
                      kind: "mate";
                      length: Inc<Res["length"]>;
                      line: readonly [M, ...Res["line"]];
                      remainingBudget: Res["remainingBudget"];
                      remainingAttackerHand: Res["remainingAttackerHand"];
                    } extends infer Cand extends MateSearchOutcome
                    ? BoundedDefendLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
                        CutoffOnDepthLimit,
                        PickLongerMate<WorstMate, Cand>,
                        UnknownAcc
                      >
                    : {
                        kind: "internal-error";
                        reason: "unexpected-search-state";
                        remainingBudget: Res["remainingBudget"];
                      }
                  : {
                      kind: "internal-error";
                      reason: "unexpected-search-state";
                      remainingBudget: Budget;
                    }
        : {
            kind: "internal-error";
            reason: "unexpected-search-state";
            remainingBudget: Budget;
          }
    : {
        kind: "internal-error";
        reason: "move-application-failed";
        remainingBudget: Budget;
      }
  : [UnknownAcc] extends [never]
    ? [WorstMate] extends [never]
      ? { kind: "no-mate"; remainingBudget: Budget }
      : {
          kind: "mate";
          length: WorstMate["length"];
          line: WorstMate["line"];
          remainingBudget: Budget;
          remainingAttackerHand: WorstMate["remainingAttackerHand"];
        }
    : { kind: "unknown"; reason: UnknownAcc; remainingBudget: Budget };

/**
 * Bounded DFS の非ルート玉方（AND ノード）の評価。
 * 共通詰み判定（`EvaluateCheckmateInCheckUnchecked`）および共通有効応手生成（`EffectiveDefenseMovesForRulesUnchecked`）を利用する。
 */
export type BoundedDefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
  CutoffOnDepthLimit extends boolean = false,
> = IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
  ? { kind: "no-mate"; remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? {
        kind: "unknown";
        reason: "node-limit";
        remainingBudget: ZeroBudget;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? [RemainingPly] extends [0]
        ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
          ? [LeafOutcome] extends [never]
            ? {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
            : LeafOutcome extends { status: "checkmate" }
              ? {
                  kind: "mate";
                  length: 0;
                  line: readonly [];
                  remainingBudget: NextBudget;
                  remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                }
              : LeafOutcome extends { status: "not-checkmate" }
                ? {
                    kind: "unknown";
                    reason: "depth-limit";
                    remainingBudget: NextBudget;
                  }
                : {
                    kind: "internal-error";
                    reason: "move-generation-failed";
                    remainingBudget: NextBudget;
                  }
          : {
              kind: "internal-error";
              reason: "move-generation-failed";
              remainingBudget: NextBudget;
            }
        : EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends readonly Move[]
          ? [RawReplies] extends [never]
            ? {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
            : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
              ? DispatchBoundedDefenseMoves<
                  Pos,
                  RemainingPly,
                  NextBudget,
                  Rules,
                  History,
                  Replies,
                  CutoffOnDepthLimit
                >
              : {
                  kind: "internal-error";
                  reason: "move-generation-failed";
                  remainingBudget: NextBudget;
                }
          : {
              kind: "internal-error";
              reason: "move-generation-failed";
              remainingBudget: NextBudget;
            }
      : {
          kind: "internal-error";
          reason: "unexpected-search-state";
          remainingBudget: Budget;
        };

type BoundedRootDefendOutcome =
  | (MateSearchOutcome & { variations: readonly DefenseVariation[] })
  | Exclude<SearchOutcome, MateSearchOutcome>;

/**
 * ルート直下の玉方（AND ノード）ループ（`IncludeVariations = true` 時専用）。
 * `IncludeVariations = false` のときは `BoundedDefendNode` を直接呼び出し、変化手順タプルを一切構築しない。
 */
export type BoundedRootDefendLoop<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
  CutoffOnDepthLimit extends boolean = false,
  WorstMate extends MateSearchOutcome | never = never,
  Variations extends readonly DefenseVariation[] = readonly [],
  UnknownAcc extends UnknownReason | never = never,
> = Replies extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          kind: "internal-error";
          reason: "move-application-failed";
          remainingBudget: Budget;
        }
      : BoundedAttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            CutoffOnDepthLimit
          > extends infer Res extends SearchOutcome
        ? [Res] extends [never]
          ? {
              kind: "internal-error";
              reason: "unexpected-search-state";
              remainingBudget: Budget;
            }
          : Res extends InternalErrorOutcome
            ? Res
            : Res extends { kind: "no-mate" }
              ? { kind: "no-mate"; remainingBudget: Res["remainingBudget"] }
              : Res extends {
                    kind: "unknown";
                    reason: infer Reason extends UnknownReason;
                  }
                ? [Reason] extends ["node-limit"]
                  ? {
                      kind: "unknown";
                      reason: "node-limit";
                      remainingBudget: ZeroBudget;
                    }
                  : [CutoffOnDepthLimit] extends [true]
                    ? {
                        kind: "unknown";
                        reason: Reason;
                        remainingBudget: Res["remainingBudget"];
                      }
                    : BoundedRootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
                        CutoffOnDepthLimit,
                        WorstMate,
                        Variations,
                        MergeUnknownReason<UnknownAcc, Reason>
                      >
                : Res extends MateSearchOutcome
                  ? {
                      kind: "mate";
                      length: Inc<Res["length"]>;
                      line: readonly [M, ...Res["line"]];
                      remainingBudget: Res["remainingBudget"];
                      remainingAttackerHand: Res["remainingAttackerHand"];
                    } extends infer Cand extends MateSearchOutcome
                    ? BoundedRootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
                        CutoffOnDepthLimit,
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
                        UnknownAcc
                      >
                    : {
                        kind: "internal-error";
                        reason: "unexpected-search-state";
                        remainingBudget: Res["remainingBudget"];
                      }
                  : {
                      kind: "internal-error";
                      reason: "unexpected-search-state";
                      remainingBudget: Budget;
                    }
        : {
            kind: "internal-error";
            reason: "unexpected-search-state";
            remainingBudget: Budget;
          }
    : {
        kind: "internal-error";
        reason: "move-application-failed";
        remainingBudget: Budget;
      }
  : [UnknownAcc] extends [never]
    ? [WorstMate] extends [never]
      ? { kind: "no-mate"; remainingBudget: Budget }
      : {
          kind: "mate";
          length: WorstMate["length"];
          line: WorstMate["line"];
          variations: Variations;
          remainingBudget: Budget;
          remainingAttackerHand: WorstMate["remainingAttackerHand"];
        }
    : { kind: "unknown"; reason: UnknownAcc; remainingBudget: Budget };

type BoundedRootDefendNode<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  IncludeVariations extends boolean,
  CutoffOnDepthLimit extends boolean,
> = [IncludeVariations] extends [false]
  ? BoundedDefendNode<
      Pos,
      RemainingPly,
      Budget,
      Rules,
      History,
      CutoffOnDepthLimit
    > extends infer Res extends SearchOutcome
    ? [Res] extends [never]
      ? {
          kind: "internal-error";
          reason: "unexpected-search-state";
          remainingBudget: Budget;
        }
      : Res extends MateSearchOutcome
        ? {
            kind: "mate";
            length: Res["length"];
            line: Res["line"];
            variations: readonly [];
            remainingBudget: Res["remainingBudget"];
            remainingAttackerHand: Res["remainingAttackerHand"];
          }
        : Res
    : {
        kind: "internal-error";
        reason: "unexpected-search-state";
        remainingBudget: Budget;
      }
  : IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
    ? { kind: "no-mate"; remainingBudget: Budget }
    : IsBudgetExhausted<Budget> extends true
      ? {
          kind: "unknown";
          reason: "node-limit";
          remainingBudget: ZeroBudget;
        }
      : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
        ? [RemainingPly] extends [0]
          ? EvaluateCheckmateInCheckUnchecked<Pos, Rules> extends infer LeafOutcome
            ? [LeafOutcome] extends [never]
              ? {
                  kind: "internal-error";
                  reason: "move-generation-failed";
                  remainingBudget: NextBudget;
                }
              : LeafOutcome extends { status: "checkmate" }
                ? {
                    kind: "mate";
                    length: 0;
                    line: readonly [];
                    variations: readonly [];
                    remainingBudget: NextBudget;
                    remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                  }
                : LeafOutcome extends { status: "not-checkmate" }
                  ? {
                      kind: "unknown";
                      reason: "depth-limit";
                      remainingBudget: NextBudget;
                    }
                  : {
                      kind: "internal-error";
                      reason: "move-generation-failed";
                      remainingBudget: NextBudget;
                    }
            : {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
          : EffectiveDefenseMovesForRulesUnchecked<Pos, Rules> extends infer RawReplies extends readonly Move[]
            ? [RawReplies] extends [never]
              ? {
                  kind: "internal-error";
                  reason: "move-generation-failed";
                  remainingBudget: NextBudget;
                }
              : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
                ? [Replies] extends [never]
                  ? {
                      kind: "internal-error";
                      reason: "move-generation-failed";
                      remainingBudget: NextBudget;
                    }
                  : [Replies] extends [readonly []]
                    ? {
                        kind: "mate";
                        length: 0;
                        line: readonly [];
                        variations: readonly [];
                        remainingBudget: NextBudget;
                        remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                      }
                    : BoundedRootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        NextBudget,
                        Rules,
                        History,
                        Replies,
                        CutoffOnDepthLimit
                      >
                : {
                    kind: "internal-error";
                    reason: "move-generation-failed";
                    remainingBudget: NextBudget;
                  }
            : {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
        : {
            kind: "internal-error";
            reason: "unexpected-search-state";
            remainingBudget: Budget;
          };

/**
 * Bounded DFS のルート攻め方（OR ノード）候補手ループ。
 *
 * - すべての初手候補を単一の上限付き探索で検証し、最短詰み手数 `L` を確定するとともに
 *   同じ最短手数 `L` を達成するすべての初手（`firstMoves`）を漏れなく収集する。
 * - 詰み（長さ `L`）を発見した時点で残り候補手の探索上限を `L`（非ルートのような `L - 2` ではなく `L`）へ
 *   更新し、かつ `CutoffOnDepthLimit = true` を有効化する。これにより `> L` の長い詰みは枝刈りしつつ、
 *   同手数 `L` の別解およびより短い詰み `< L` を確実に拾う。
 * - `IncludeVariations = false` の場合は `SolutionEntry` と `DefenseVariation` の構築を省略する。
 * - `node-limit` や `internal-error` が発生した場合は、既に `BestMate` を発見済みであっても
 *   最短性または全最短初手が未確定のため `solved` にせず即座に伝播させる。
 */
export type BoundedRootAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  History extends PositionHistory,
  Moves extends readonly Move[],
  CutoffOnDepthLimit extends boolean = false,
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
          kind: "internal-error";
          reason: "move-application-failed";
          remainingBudget: Budget;
        }
      : BoundedRootDefendNode<
            NextPos,
            M,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            IncludeVariations,
            CutoffOnDepthLimit
          > extends infer Res extends BoundedRootDefendOutcome
        ? [Res] extends [never]
          ? {
              kind: "internal-error";
              reason: "unexpected-search-state";
              remainingBudget: Budget;
            }
          : Res extends InternalErrorOutcome
            ? Res
            : Res extends MateSearchOutcome & {
                  variations: infer Vars extends readonly DefenseVariation[];
                }
              ? {
                  kind: "mate";
                  length: Inc<Res["length"]>;
                  line: readonly [M, ...Res["line"]];
                  remainingBudget: Res["remainingBudget"];
                  remainingAttackerHand: Res["remainingAttackerHand"];
                } extends infer Cand extends MateSearchOutcome
                ? [BestMate] extends [never]
                  ? BoundedRootAttackLoop<
                      Pos,
                      Cand["length"],
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
                      true,
                      Cand,
                      Vars,
                      readonly [M],
                      [IncludeVariations] extends [true]
                        ? readonly [BuildSolutionEntry<M, Cand>]
                        : readonly [],
                      UnknownAcc
                    >
                  : Lt<Cand["length"], BestMate["length"]> extends true
                    ? BoundedRootAttackLoop<
                        Pos,
                        Cand["length"],
                        Res["remainingBudget"],
                        Rules,
                        IncludeVariations,
                        History,
                        Rest,
                        true,
                        Cand,
                        Vars,
                        readonly [M],
                        [IncludeVariations] extends [true]
                          ? readonly [BuildSolutionEntry<M, Cand>]
                          : readonly [],
                        UnknownAcc
                      >
                    : [Cand["length"]] extends [BestMate["length"]]
                      ? BoundedRootAttackLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          IncludeVariations,
                          History,
                          Rest,
                          true,
                          BestMate,
                          BestVariations,
                          readonly [...FirstMoves, M],
                          [IncludeVariations] extends [true]
                            ? readonly [...Solutions, BuildSolutionEntry<M, Cand>]
                            : readonly [],
                          UnknownAcc
                        >
                      : BoundedRootAttackLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          IncludeVariations,
                          History,
                          Rest,
                          true,
                          BestMate,
                          BestVariations,
                          FirstMoves,
                          Solutions,
                          UnknownAcc
                        >
                : {
                    kind: "internal-error";
                    reason: "unexpected-search-state";
                    remainingBudget: Res["remainingBudget"];
                  }
              : Res extends {
                    kind: "unknown";
                    reason: infer Reason extends UnknownReason;
                  }
                ? [Reason] extends ["node-limit"]
                  ? {
                      kind: "unknown";
                      reason: "node-limit";
                      remainingBudget: ZeroBudget;
                    }
                  : BoundedRootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
                      CutoffOnDepthLimit,
                      BestMate,
                      BestVariations,
                      FirstMoves,
                      Solutions,
                      MergeUnknownReason<UnknownAcc, Reason>
                    >
                : Res extends { kind: "no-mate" }
                  ? BoundedRootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
                      CutoffOnDepthLimit,
                      BestMate,
                      BestVariations,
                      FirstMoves,
                      Solutions,
                      UnknownAcc
                    >
                  : {
                      kind: "internal-error";
                      reason: "unexpected-search-state";
                      remainingBudget: Budget;
                    }
        : {
            kind: "internal-error";
            reason: "unexpected-search-state";
            remainingBudget: Budget;
          }
    : {
        kind: "internal-error";
        reason: "move-application-failed";
        remainingBudget: Budget;
      }
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? { kind: "no-mate"; remainingBudget: Budget }
      : { kind: "unknown"; reason: UnknownAcc; remainingBudget: Budget }
    : {
        kind: "mate";
        length: BestMate["length"];
        line: BestMate["line"];
        firstMoves: FirstMoves;
        solutions: Solutions;
        variations: BestVariations;
        remainingBudget: Budget;
        remainingAttackerHand: BestMate["remainingAttackerHand"];
      };

/**
 * 指定された奇数最大深さ `OddMaxDepth` に対する 1 回の深さ制限付き AND/OR 探索（Bounded DFS）を実行する。
 * 反復深化（1, 3, 5, ... の反復）は一切行わない。
 */
export type BoundedSearchRoot<
  Pos extends Position,
  OddMaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = IsBudgetExhausted<Budget> extends true
  ? { kind: "unknown"; reason: "node-limit"; remainingBudget: ZeroBudget }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends readonly Move[]
      ? [RawMoves] extends [never]
        ? {
            kind: "internal-error";
            reason: "move-generation-failed";
            remainingBudget: NextBudget;
          }
        : OrderAttackMoves<Pos, RawMoves> extends infer Moves extends readonly Move[]
          ? [Moves] extends [never]
            ? {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
            : [Moves] extends [readonly []]
              ? { kind: "no-mate"; remainingBudget: NextBudget }
              : [OddMaxDepth] extends [0]
                ? {
                    kind: "unknown";
                    reason: "depth-limit";
                    remainingBudget: NextBudget;
                  }
                : BoundedRootAttackLoop<
                    Pos,
                    OddMaxDepth,
                    NextBudget,
                    Rules,
                    IncludeVariations,
                    readonly [Pos],
                    Moves
                  >
          : {
              kind: "internal-error";
              reason: "move-generation-failed";
              remainingBudget: NextBudget;
            }
      : {
          kind: "internal-error";
          reason: "move-generation-failed";
          remainingBudget: NextBudget;
        }
    : {
        kind: "internal-error";
        reason: "unexpected-search-state";
        remainingBudget: Budget;
      };
