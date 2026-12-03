import type { Dec, Gt, Inc, IsPositive, Lt, Sub } from "../core/arithmetic";
import type { Hand, TotalHandCount } from "../position/hand";
import type { Opponent } from "../position/piece";
import type { BoardMove, Move, Position } from "../position/position";
import type { ApplyMoveUnchecked } from "../rules/apply";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  IsPerpetualCheckRepetitionUnchecked,
  PositionHistory,
} from "../rules/repetition";
import type { GenerateAttackMovesTupleUnchecked } from "../tsume/attack-moves";
import type { GenerateDefenseMovesTupleUnchecked } from "../tsume/defense-moves";
import type { FilterUselessInterpositionsUnchecked } from "../tsume/useless-interposition";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
  ZeroBudget,
} from "./budget";
import type { OrderAttackMoves, OrderDefenseMoves } from "./ordering";
import type {
  DefenseVariation,
  InternalErrorOutcome,
  MateSearchOutcome,
  SearchOutcome,
  SearchRulesMode,
  SolutionEntry,
  UnknownReason,
} from "./types";

/**
 * 内部 AND/OR 探索におけるルートノード専用の探索結果（複数の最短初手・複数解答・変化手順・内部エラーを保持）。
 */
export type RootMateSearchOutcome = {
  kind: "mate";
  length: number;
  line: readonly Move[];
  firstMoves: readonly Move[];
  solutions: readonly SolutionEntry[];
  variations: readonly DefenseVariation[];
  remainingBudget: NodeBudget;
  remainingAttackerHand: Hand;
};

export type RootSearchOutcome =
  | RootMateSearchOutcome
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

type GenerateDefenseMovesForRules<
  Pos extends Position,
  Rules extends SearchRulesMode,
> = GenerateDefenseMovesTupleUnchecked<Pos> extends infer Raw extends readonly Move[]
  ? [Raw] extends [never]
    ? never
    : [Rules] extends ["tsume"]
      ? FilterUselessInterpositionsUnchecked<Pos, Raw> extends infer Filtered extends readonly Move[]
        ? [Filtered] extends [never]
          ? never
          : Filtered
        : never
      : Raw
  : never;

/**
 * 深さ 0（葉ノード）での玉方終端判定専用ヘルパー（3 値: `"mate" | "has-defense" | "error"`）。
 * - 合法応手生成または無駄合除外が `never` になった場合は空タプルと区別し `"error"` を返す。
 * - 合法応手が空タプル `[]` なら `"mate"`（詰み）。
 * - 盤上応手（`BoardMove` は先頭に生成され無駄合除外の対象外）が 1 つでも存在すれば、
 *   無駄合判定や応手整列を行わずに即座に `"has-defense"` を返す。
 */
export type ClassifyLeafDefenseMoves<
  Pos extends Position,
  Rules extends SearchRulesMode,
  Raw extends readonly Move[],
> = [Raw] extends [never]
  ? "error"
  : [Raw] extends [readonly []]
    ? "mate"
    : [Rules] extends ["tsume"]
      ? Raw extends readonly [infer First extends Move, ...readonly Move[]]
        ? [First] extends [BoardMove]
          ? "has-defense"
          : FilterUselessInterpositionsUnchecked<Pos, Raw> extends infer Filtered extends readonly Move[]
            ? [Filtered] extends [never]
              ? "error"
              : [Filtered] extends [readonly []]
                ? "mate"
                : "has-defense"
            : "error"
        : "error"
      : "has-defense";

type HasNoEffectiveDefenseAtLeaf<
  Pos extends Position,
  Rules extends SearchRulesMode,
> = GenerateDefenseMovesTupleUnchecked<Pos> extends infer Raw extends readonly Move[]
  ? ClassifyLeafDefenseMoves<Pos, Rules, Raw>
  : "error";

/**
 * 攻め方ノードで生成された王手候補タプルを評価する内部ディスパッチ（`src/index.ts` 非公開）。
 * `never` を空タプル（`no-mate`）と混同せず `move-generation-failed` として伝播させる。
 */
export type DispatchAttackMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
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
      : AttackLoop<
          Pos,
          RemainingPly,
          NextBudget,
          Rules,
          readonly [Pos, ...History],
          Moves
        >;

/**
 * 玉方ノードで生成された応手候補タプルを評価する内部ディスパッチ（`src/index.ts` 非公開）。
 * `never` を空タプル（`mate`）と混同せず `move-generation-failed` として伝播させる。
 */
export type DispatchDefenseMoves<
  Pos extends Position,
  RemainingPly extends number,
  NextBudget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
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
    : DefendLoop<Pos, RemainingPly, NextBudget, Rules, History, Replies>;

/**
 * 攻め方（OR ノード）の子手ループ（内部用・`src/index.ts` 非公開）。
 * - 長さ 1 の詰みを見つけた場合のみ無損失早期終了する。
 * - 長さ L (> 1) の詰み発見時は上限を `Sub<L, 2>` に狭めて残り兄弟手を検証し、最短手数を保証する。
 * - 指し手の適用失敗や子ノードの内部エラーは `BestMate` や `no-mate` に変換せず、予算を保持したまま即座に伝播させる。
 */
export type AttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Moves extends readonly Move[],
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
      : DefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History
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
                        : AttackLoop<
                            Pos,
                            TighterPly,
                            Res["remainingBudget"],
                            Rules,
                            History,
                            Rest,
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
                  : AttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
                      BestMate,
                      MergeUnknownReason<UnknownAcc, Reason>
                    >
                : Res extends { kind: "no-mate" }
                  ? AttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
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
 * 攻め方（OR ノード）の評価。
 * - 連続王手の千日手（経路履歴への同一局面再出現）を最優先で検出し `no-mate` とする。
 * - `maxNodes`（`NodeBudget`）は展開された内部ノード数をカウントする。
 */
export type AttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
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
            ? DispatchAttackMoves<
                Pos,
                RemainingPly,
                NextBudget,
                Rules,
                History,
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

/**
 * 玉方（AND ノード）の応手ループ（内部用・`src/index.ts` 非公開）。
 * 指し手の適用失敗や子ノードの内部エラーは `no-mate` / `mate` に変換せず即座に伝播させる。
 */
export type DefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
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
      : AttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History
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
                  : DefendLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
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
                    ? DefendLoop<
                        Pos,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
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
 * 玉方（AND ノード）の評価。
 * - 王手がかかっていない場合は予算消費せず即 `no-mate`。
 * - 合法応手生成・無駄合判定の前に `IsBudgetExhausted` を確認し、予算枯渇時は不要な計算を行わず即 `node-limit` を返す。
 * - 予算消費後は終端（詰み）判定を深さ上限判定より先に行い、深さ 0 ちょうどでの詰みを正確に検出する。
 * - `RemainingPly = 0` の葉ノードでは、盤上応手が先頭にあれば無駄合判定・整列を省いて `depth-limit` を返す。
 */
export type DefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  History extends PositionHistory = readonly [],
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
        ? HasNoEffectiveDefenseAtLeaf<Pos, Rules> extends infer LeafState
          ? [LeafState] extends [never]
            ? {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
            : [LeafState] extends ["mate"]
              ? {
                  kind: "mate";
                  length: 0;
                  line: readonly [];
                  remainingBudget: NextBudget;
                  remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                }
              : [LeafState] extends ["has-defense"]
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
        : GenerateDefenseMovesForRules<Pos, Rules> extends infer RawReplies extends readonly Move[]
          ? [RawReplies] extends [never]
            ? {
                kind: "internal-error";
                reason: "move-generation-failed";
                remainingBudget: NextBudget;
              }
            : OrderDefenseMoves<Pos, RawReplies> extends infer Replies extends readonly Move[]
              ? DispatchDefenseMoves<
                  Pos,
                  RemainingPly,
                  NextBudget,
                  Rules,
                  History,
                  Replies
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

type RootDefendOutcome =
  | (MateSearchOutcome & { variations: readonly DefenseVariation[] })
  | Exclude<SearchOutcome, MateSearchOutcome>;

/**
 * ルート直下の玉方（AND ノード）ループ（内部用・`src/index.ts` 非公開）。
 * `IncludeVariations = true` のときは 1 パスで各応手の変化手順を同時に収集し、
 * 指し手適用失敗・内部エラーは予算を保持したまま即座に伝播させる。
 */
export type RootDefendLoop<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  Replies extends readonly Move[],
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
      : AttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History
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
                  : RootDefendLoop<
                      Pos,
                      FirstMove,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      History,
                      Rest,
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
                    ? RootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        Res["remainingBudget"],
                        Rules,
                        History,
                        Rest,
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

type RootDefendNode<
  Pos extends Position,
  FirstMove extends Move,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
  IncludeVariations extends boolean,
> = [IncludeVariations] extends [false]
  ? DefendNode<Pos, RemainingPly, Budget, Rules, History> extends infer Res extends SearchOutcome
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
          ? HasNoEffectiveDefenseAtLeaf<Pos, Rules> extends infer LeafState
            ? [LeafState] extends [never]
              ? {
                  kind: "internal-error";
                  reason: "move-generation-failed";
                  remainingBudget: NextBudget;
                }
              : [LeafState] extends ["mate"]
                ? {
                    kind: "mate";
                    length: 0;
                    line: readonly [];
                    variations: readonly [];
                    remainingBudget: NextBudget;
                    remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
                  }
                : [LeafState] extends ["has-defense"]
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
          : GenerateDefenseMovesForRules<Pos, Rules> extends infer RawReplies extends readonly Move[]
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
                    : RootDefendLoop<
                        Pos,
                        FirstMove,
                        RemainingPly,
                        NextBudget,
                        Rules,
                        History,
                        Replies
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
 * ルート攻め方ノードのループ（内部用・`src/index.ts` 非公開）。
 * すべての候補手を評価し、最短詰み手数となる初手・解答・代表初手の変化手順を単一予算内で収集する。
 * 指し手の適用失敗または子ノードの内部エラーが発生した場合は、`BestMate` 発見後であっても
 * 無視せず即座に内部エラーを伝播させる。
 */
export type RootAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  IncludeVariations extends boolean,
  History extends PositionHistory,
  Moves extends readonly Move[],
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
      : RootDefendNode<
            NextPos,
            M,
            Dec<RemainingPly>,
            Budget,
            Rules,
            History,
            IncludeVariations
          > extends infer Res extends RootDefendOutcome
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
                  ? RootAttackLoop<
                      Pos,
                      Cand["length"],
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
                      Cand,
                      Vars,
                      readonly [M],
                      readonly [BuildSolutionEntry<M, Cand>],
                      UnknownAcc
                    >
                  : Lt<Cand["length"], BestMate["length"]> extends true
                    ? RootAttackLoop<
                        Pos,
                        Cand["length"],
                        Res["remainingBudget"],
                        Rules,
                        IncludeVariations,
                        History,
                        Rest,
                        Cand,
                        Vars,
                        readonly [M],
                        readonly [BuildSolutionEntry<M, Cand>],
                        UnknownAcc
                      >
                    : [Cand["length"]] extends [BestMate["length"]]
                      ? RootAttackLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          IncludeVariations,
                          History,
                          Rest,
                          BestMate,
                          BestVariations,
                          readonly [...FirstMoves, M],
                          readonly [...Solutions, BuildSolutionEntry<M, Cand>],
                          UnknownAcc
                        >
                      : RootAttackLoop<
                          Pos,
                          RemainingPly,
                          Res["remainingBudget"],
                          Rules,
                          IncludeVariations,
                          History,
                          Rest,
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
                  : RootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
                      BestMate,
                      BestVariations,
                      FirstMoves,
                      Solutions,
                      MergeUnknownReason<UnknownAcc, Reason>
                    >
                : Res extends { kind: "no-mate" }
                  ? RootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rules,
                      IncludeVariations,
                      History,
                      Rest,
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
 * 指定深さ `Depth` でのルート AND/OR 探索を実行する（内部用）。
 */
export type SearchAtDepth<
  Pos extends Position,
  Depth extends number,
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
              : [Depth] extends [0]
                ? {
                    kind: "unknown";
                    reason: "depth-limit";
                    remainingBudget: NextBudget;
                  }
                : RootAttackLoop<
                    Pos,
                    Depth,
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
