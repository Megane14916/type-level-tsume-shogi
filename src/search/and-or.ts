import type { Dec, Gt, Inc, Lt } from "../core/arithmetic";
import type { Hand } from "../position/hand";
import type { Opponent } from "../position/piece";
import type { Move, Position } from "../position/position";
import type { ApplyMoveUnchecked } from "../rules/apply";
import type { IsInCheckUnchecked } from "../rules/check";
import type { GenerateAttackMovesTupleUnchecked } from "../tsume/attack-moves";
import type { GenerateDefenseMovesTupleUnchecked } from "../tsume/defense-moves";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
  ZeroBudget,
} from "./budget";
import type { OrderAttackMoves, OrderDefenseMoves } from "./ordering";
import type {
  MateSearchOutcome,
  SearchOutcome,
  UnknownReason,
} from "./types";

/**
 * 内部 AND/OR 探索におけるルートノード専用の探索結果（複数の最短初手を保持）。
 */
export type RootMateSearchOutcome = {
  kind: "mate";
  length: number;
  line: readonly Move[];
  firstMoves: readonly Move[];
  remainingBudget: NodeBudget;
  remainingAttackerHand: Hand;
};

export type RootSearchOutcome =
  | RootMateSearchOutcome
  | Exclude<SearchOutcome, MateSearchOutcome>;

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

/**
 * 攻め方（OR ノード）の子手ループ。
 * `EarlyExitOnMate = true` のときは詰み発見時点で即座に早期終了する。
 */
type AttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Moves extends readonly Move[],
  EarlyExitOnMate extends boolean,
  BestMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? AttackLoop<
          Pos,
          RemainingPly,
          Budget,
          Rest,
          EarlyExitOnMate,
          BestMate,
          UnknownAcc
        >
      : DefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            EarlyExitOnMate
          > extends infer Res extends SearchOutcome
        ? Res extends MateSearchOutcome
          ? {
              kind: "mate";
              length: Inc<Res["length"]>;
              line: readonly [M, ...Res["line"]];
              remainingBudget: Res["remainingBudget"];
              remainingAttackerHand: Res["remainingAttackerHand"];
            } extends infer Cand extends MateSearchOutcome
            ? EarlyExitOnMate extends true
              ? Cand
              : AttackLoop<
                  Pos,
                  RemainingPly,
                  Res["remainingBudget"],
                  Rest,
                  EarlyExitOnMate,
                  PickShorterMate<BestMate, Cand>,
                  UnknownAcc
                >
            : never
          : Res extends { kind: "unknown"; reason: infer Reason extends UnknownReason }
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
                  Rest,
                  EarlyExitOnMate,
                  BestMate,
                  MergeUnknownReason<UnknownAcc, Reason>
                >
            : // no-mate: 他の王手候補を試す
              AttackLoop<
                Pos,
                RemainingPly,
                Res["remainingBudget"],
                Rest,
                EarlyExitOnMate,
                BestMate,
                UnknownAcc
              >
        : never
    : never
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
 */
export type AttackNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  EarlyExitOnMate extends boolean = true,
> = IsBudgetExhausted<Budget> extends true
  ? { kind: "unknown"; reason: "node-limit"; remainingBudget: ZeroBudget }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? OrderAttackMoves<
        Pos,
        GenerateAttackMovesTupleUnchecked<Pos>
      > extends infer Moves extends readonly Move[]
      ? Moves extends readonly []
        ? { kind: "no-mate"; remainingBudget: NextBudget }
        : [RemainingPly] extends [0]
          ? {
              kind: "unknown";
              reason: "depth-limit";
              remainingBudget: NextBudget;
            }
          : AttackLoop<Pos, RemainingPly, NextBudget, Moves, EarlyExitOnMate>
      : { kind: "no-mate"; remainingBudget: NextBudget }
    : never;

/**
 * 玉方（AND ノード）の応手ループ。
 * 1つでも no-mate（不詰）となる応手が見つかれば即座に早期終了する。
 * すべての応手で詰みが証明された場合は最長手順を選択する。
 */
type DefendLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Replies extends readonly Move[],
  EarlyExitOnMate extends boolean,
  WorstMate extends MateSearchOutcome | never = never,
  UnknownAcc extends UnknownReason | never = never,
> = Replies extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? DefendLoop<
          Pos,
          RemainingPly,
          Budget,
          Rest,
          EarlyExitOnMate,
          WorstMate,
          UnknownAcc
        >
      : AttackNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            EarlyExitOnMate
          > extends infer Res extends SearchOutcome
        ? Res extends { kind: "no-mate" }
          ? { kind: "no-mate"; remainingBudget: Res["remainingBudget"] }
          : Res extends { kind: "unknown"; reason: infer Reason extends UnknownReason }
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
                  Rest,
                  EarlyExitOnMate,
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
                    Rest,
                    EarlyExitOnMate,
                    PickLongerMate<WorstMate, Cand>,
                    UnknownAcc
                  >
                : never
              : never
        : never
    : never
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
 * 終端（詰み）判定を深さ上限判定より先に行い、深さ 0 ちょうどでの詰みを正確に検出する。
 */
export type DefendNode<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  EarlyExitOnMate extends boolean = true,
> = IsInCheckUnchecked<Pos["board"], Pos["turn"]> extends false
  ? { kind: "no-mate"; remainingBudget: Budget }
  : OrderDefenseMoves<
      Pos,
      GenerateDefenseMovesTupleUnchecked<Pos>
    > extends infer Replies extends readonly Move[]
    ? Replies extends readonly []
      ? {
          kind: "mate";
          length: 0;
          line: readonly [];
          remainingBudget: Budget;
          remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
        }
      : [RemainingPly] extends [0]
        ? {
            kind: "unknown";
            reason: "depth-limit";
            remainingBudget: Budget;
          }
        : IsBudgetExhausted<Budget> extends true
          ? {
              kind: "unknown";
              reason: "node-limit";
              remainingBudget: ZeroBudget;
            }
          : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
            ? DefendLoop<
                Pos,
                RemainingPly,
                NextBudget,
                Replies,
                EarlyExitOnMate
              >
            : never
    : never;

/**
 * ルート攻め方ノードのループ。
 * すべての候補手を評価し、最短詰み手数となる初手をすべて `firstMoves` に収集する。
 */
type RootAttackLoop<
  Pos extends Position,
  RemainingPly extends number,
  Budget extends NodeBudget,
  Moves extends readonly Move[],
  BestMate extends MateSearchOutcome | never = never,
  FirstMoves extends readonly Move[] = readonly [],
  UnknownAcc extends UnknownReason | never = never,
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? ApplyMoveUnchecked<Pos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? RootAttackLoop<
          Pos,
          RemainingPly,
          Budget,
          Rest,
          BestMate,
          FirstMoves,
          UnknownAcc
        >
      : DefendNode<
            NextPos,
            Dec<RemainingPly>,
            Budget,
            true
          > extends infer Res extends SearchOutcome
        ? Res extends MateSearchOutcome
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
                  RemainingPly,
                  Res["remainingBudget"],
                  Rest,
                  Cand,
                  readonly [M],
                  UnknownAcc
                >
              : Lt<Cand["length"], BestMate["length"]> extends true
                ? RootAttackLoop<
                    Pos,
                    RemainingPly,
                    Res["remainingBudget"],
                    Rest,
                    Cand,
                    readonly [M],
                    UnknownAcc
                  >
                : [Cand["length"]] extends [BestMate["length"]]
                  ? RootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rest,
                      BestMate,
                      readonly [...FirstMoves, M],
                      UnknownAcc
                    >
                  : RootAttackLoop<
                      Pos,
                      RemainingPly,
                      Res["remainingBudget"],
                      Rest,
                      BestMate,
                      FirstMoves,
                      UnknownAcc
                    >
            : never
          : Res extends { kind: "unknown"; reason: infer Reason extends UnknownReason }
            ? [Reason] extends ["node-limit"]
              ? [BestMate] extends [never]
                ? {
                    kind: "unknown";
                    reason: "node-limit";
                    remainingBudget: ZeroBudget;
                  }
                : // 既に詰み証明済みの初手がある場合は既発見分を返す
                  {
                    kind: "mate";
                    length: BestMate["length"];
                    line: BestMate["line"];
                    firstMoves: FirstMoves;
                    remainingBudget: ZeroBudget;
                    remainingAttackerHand: BestMate["remainingAttackerHand"];
                  }
              : RootAttackLoop<
                  Pos,
                  RemainingPly,
                  Res["remainingBudget"],
                  Rest,
                  BestMate,
                  FirstMoves,
                  MergeUnknownReason<UnknownAcc, Reason>
                >
            : RootAttackLoop<
                Pos,
                RemainingPly,
                Res["remainingBudget"],
                Rest,
                BestMate,
                FirstMoves,
                UnknownAcc
              >
        : never
    : never
  : [BestMate] extends [never]
    ? [UnknownAcc] extends [never]
      ? { kind: "no-mate"; remainingBudget: Budget }
      : { kind: "unknown"; reason: UnknownAcc; remainingBudget: Budget }
    : {
        kind: "mate";
        length: BestMate["length"];
        line: BestMate["line"];
        firstMoves: FirstMoves;
        remainingBudget: Budget;
        remainingAttackerHand: BestMate["remainingAttackerHand"];
      };

/**
 * 指定深さ `Depth` でのルート AND/OR 探索を実行する。
 */
export type SearchAtDepth<
  Pos extends Position,
  Depth extends number,
  Budget extends NodeBudget,
> = IsBudgetExhausted<Budget> extends true
  ? { kind: "unknown"; reason: "node-limit"; remainingBudget: ZeroBudget }
  : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
    ? OrderAttackMoves<
        Pos,
        GenerateAttackMovesTupleUnchecked<Pos>
      > extends infer Moves extends readonly Move[]
      ? Moves extends readonly []
        ? { kind: "no-mate"; remainingBudget: NextBudget }
        : [Depth] extends [0]
          ? {
              kind: "unknown";
              reason: "depth-limit";
              remainingBudget: NextBudget;
            }
          : RootAttackLoop<Pos, Depth, NextBudget, Moves>
      : { kind: "no-mate"; remainingBudget: NextBudget }
    : never;
