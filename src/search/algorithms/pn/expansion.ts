import type { Dec } from "../../../core/arithmetic";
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
import type { OrderAttackMoves, OrderDefenseMoves } from "../../ordering";
import type { InternalErrorReason, SearchRulesMode } from "../../types";
import type {
  BuildUnexpandedANDChildren,
  BuildUnexpandedORChildren,
} from "./tree";
import type {
  PNInf,
  PNNodeHeader,
  PNUnexpandedANDNode,
  PNUnexpandedNode,
  PNUnexpandedORNode,
} from "./types";

export type PNExpandOutcome =
  | {
      readonly kind: "ok";
      readonly node: PNNodeHeader;
      readonly generatedCount: number;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
    };

/**
 * 展開済み攻め方候補手タプルから OR ノードを構築する内部ヘルパー。
 * `never` を空タプル（`no-mate`）と混同せず `move-generation-failed` として伝播する。
 */
export type DispatchPNAttackMoves<
  Pos extends Position,
  MoveArg extends Move | null,
  RemPly extends number,
  History extends PositionHistory,
  RawMoves extends readonly Move[],
> = [RawMoves] extends [never]
  ? { readonly kind: "internal-error"; readonly reason: "move-generation-failed" }
  : [RawMoves] extends [readonly []]
    ? {
        readonly kind: "ok";
        readonly node: {
          readonly kind: "closed";
          readonly status: "no-mate";
          readonly move: MoveArg;
          readonly pn: PNInf;
          readonly dn: 0;
        };
        readonly generatedCount: 0;
      }
    : [RemPly] extends [0]
      ? {
          readonly kind: "ok";
          readonly node: {
            readonly kind: "closed";
            readonly status: "depth-limit";
            readonly move: MoveArg;
            readonly pn: PNInf;
            readonly dn: 0;
          };
          readonly generatedCount: 0;
        }
      : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
            readonly Move[]
        ? [Ordered] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
            }
          : Dec<RemPly> extends infer ChildRem extends number
            ? BuildUnexpandedANDChildren<
                Ordered,
                Pos,
                ChildRem,
                readonly [Pos, ...History]
              > extends infer Children extends readonly PNNodeHeader[]
              ? {
                  readonly kind: "ok";
                  readonly node: {
                    readonly kind: "or";
                    readonly status: "open";
                    readonly move: MoveArg;
                    readonly children: Children;
                    readonly pn: 1;
                    readonly dn: Children["length"];
                  };
                  readonly generatedCount: Children["length"];
                }
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                }
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
              }
        : {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
          };

/**
 * 展開済み玉方有効応手タプルから AND ノードを構築する内部ヘルパー。
 * `never` を空タプル（`mate`）と混同せず `move-generation-failed` として伝播する。
 */
export type DispatchPNDefenseMoves<
  Pos extends Position,
  MoveArg extends Move,
  RemPly extends number,
  History extends PositionHistory,
  RawReplies extends readonly Move[],
> = [RawReplies] extends [never]
  ? { readonly kind: "internal-error"; readonly reason: "move-generation-failed" }
  : [RawReplies] extends [readonly []]
    ? {
        readonly kind: "ok";
        readonly node: {
          readonly kind: "terminal-mate";
          readonly status: "mate";
          readonly move: MoveArg;
          readonly remainingAttackerHand: Pos["hands"][Opponent<Pos["turn"]>];
          readonly pn: 0;
          readonly dn: PNInf;
        };
        readonly generatedCount: 0;
      }
    : OrderDefenseMoves<Pos, RawReplies> extends infer Ordered extends
          readonly Move[]
      ? [Ordered] extends [never]
        ? {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
          }
        : Dec<RemPly> extends infer ChildRem extends number
          ? BuildUnexpandedORChildren<
              Ordered,
              Pos,
              ChildRem,
              History
            > extends infer Children extends readonly PNNodeHeader[]
            ? {
                readonly kind: "ok";
                readonly node: {
                  readonly kind: "and";
                  readonly status: "open";
                  readonly move: MoveArg;
                  readonly children: Children;
                  readonly pn: Children["length"];
                  readonly dn: 1;
                };
                readonly generatedCount: Children["length"];
              }
            : {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
              }
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
            }
      : {
          readonly kind: "internal-error";
          readonly reason: "move-generation-failed";
        };

/**
 * 未展開の攻め方（OR）葉ノードを展開する。
 * 1. 直前の玉方応手 `Move` を遅延適用。
 * 2. 現在の到達経路 `History` に対する連続王手の千日手判定（成立時は `no-mate`）。
 * 3. 王手候補生成（`GenerateAttackMovesTupleUnchecked`）→ 未展開 AND 子ノード群を生成。
 */
type ExpandPNORLeaf<Leaf extends PNUnexpandedORNode> = ApplyMoveUnchecked<
  Leaf["parentPos"],
  Leaf["move"]
> extends infer NextPos extends Position
  ? [NextPos] extends [never]
    ? {
        readonly kind: "internal-error";
        readonly reason: "move-application-failed";
      }
    : IsPerpetualCheckRepetitionUnchecked<
          NextPos,
          Leaf["history"]
        > extends true
      ? {
          readonly kind: "ok";
          readonly node: {
            readonly kind: "closed";
            readonly status: "no-mate";
            readonly move: Leaf["move"];
            readonly pn: PNInf;
            readonly dn: 0;
          };
          readonly generatedCount: 0;
        }
      : DispatchPNAttackMoves<
          NextPos,
          Leaf["move"],
          Leaf["remPly"],
          Leaf["history"],
          GenerateAttackMovesTupleUnchecked<NextPos>
        >
  : {
      readonly kind: "internal-error";
      readonly reason: "move-application-failed";
    };

/**
 * 未展開の玉方（AND）葉ノードを展開する。
 * 1. 直前の攻め方手 `Move` を遅延適用。
 * 2. 王手判定（王手でなければ `no-mate`）。
 * 3. `remPly === 0` なら共通詰み判定コア `EvaluateCheckmateInCheckUnchecked` で即詰みか `depth-limit` を判定。
 * 4. `remPly > 0` なら共通有効応手生成 `EffectiveDefenseMovesForRulesUnchecked` で子ノード群を生成（0 件なら即詰み）。
 */
type ExpandPNANDLeaf<
  Leaf extends PNUnexpandedANDNode,
  Rules extends SearchRulesMode,
> = ApplyMoveUnchecked<
  Leaf["parentPos"],
  Leaf["move"]
> extends infer NextPos extends Position
  ? [NextPos] extends [never]
    ? {
        readonly kind: "internal-error";
        readonly reason: "move-application-failed";
      }
    : IsInCheckUnchecked<NextPos["board"], NextPos["turn"]> extends false
      ? {
          readonly kind: "ok";
          readonly node: {
            readonly kind: "closed";
            readonly status: "no-mate";
            readonly move: Leaf["move"];
            readonly pn: PNInf;
            readonly dn: 0;
          };
          readonly generatedCount: 0;
        }
      : [Leaf["remPly"]] extends [0]
        ? EvaluateCheckmateInCheckUnchecked<NextPos, Rules> extends infer Outcome
          ? [Outcome] extends [never]
            ? {
                readonly kind: "internal-error";
                readonly reason: "move-generation-failed";
              }
            : Outcome extends { status: "checkmate" }
              ? {
                  readonly kind: "ok";
                  readonly node: {
                    readonly kind: "terminal-mate";
                    readonly status: "mate";
                    readonly move: Leaf["move"];
                    readonly remainingAttackerHand: NextPos["hands"][Opponent<
                      NextPos["turn"]
                    >];
                    readonly pn: 0;
                    readonly dn: PNInf;
                  };
                  readonly generatedCount: 0;
                }
              : Outcome extends { status: "not-checkmate" }
                ? {
                    readonly kind: "ok";
                    readonly node: {
                      readonly kind: "closed";
                      readonly status: "depth-limit";
                      readonly move: Leaf["move"];
                      readonly pn: PNInf;
                      readonly dn: 0;
                    };
                    readonly generatedCount: 0;
                  }
                : {
                    readonly kind: "internal-error";
                    readonly reason: "move-generation-failed";
                  }
          : {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
            }
        : DispatchPNDefenseMoves<
            NextPos,
            Leaf["move"],
            Leaf["remPly"],
            Leaf["history"],
            EffectiveDefenseMovesForRulesUnchecked<NextPos, Rules>
          >
  : {
      readonly kind: "internal-error";
      readonly reason: "move-application-failed";
    };

/**
 * Most Proving Node（未展開葉ノード）を 1 ノード展開する統一エントリポイント。
 */
export type ExpandPNLeaf<
  Leaf extends PNUnexpandedNode,
  Rules extends SearchRulesMode,
> = Leaf extends PNUnexpandedORNode
  ? ExpandPNORLeaf<Leaf>
  : Leaf extends PNUnexpandedANDNode
    ? ExpandPNANDLeaf<Leaf, Rules>
    : {
        readonly kind: "internal-error";
        readonly reason: "unexpected-search-state";
      };

/**
 * 事前計算済みのルート攻め方候補手タプルから、指定深さ `Depth` 用の初期ルート OR ノードを構築する。
 */
export type InitPNRootFromMoves<
  RootPos extends Position,
  Depth extends number,
  OrderedMoves extends readonly Move[],
  History extends PositionHistory = readonly [],
> = Dec<Depth> extends infer ChildRem extends number
  ? BuildUnexpandedANDChildren<
      OrderedMoves,
      RootPos,
      ChildRem,
      readonly [RootPos, ...History]
    > extends infer Children extends readonly PNNodeHeader[]
    ? {
        readonly kind: "or";
        readonly status: "open";
        readonly move: null;
        readonly children: Children;
        readonly pn: 1;
        readonly dn: Children["length"];
      }
    : never
  : never;
