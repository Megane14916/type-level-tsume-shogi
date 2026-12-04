import type { Add, Gt } from "../../../core/arithmetic";
import type { Move, Position } from "../../../position/position";
import type { PositionHistory } from "../../../rules/repetition";
import type { GenerateAttackMovesTupleUnchecked } from "../../../tsume/attack-moves";
import type {
  ConsumeNode,
  IsBudgetExhausted,
  NodeBudget,
} from "../../budget";
import type { OrderAttackMoves } from "../../ordering";
import type { InternalErrorReason, SearchRulesMode } from "../../types";
import type { ExpandPNLeaf, InitPNRootFromMoves } from "./expansion";
import type { PNAdd, PNLt, PNMin } from "./proof-number";
import type { DescendToMPN } from "./selection";
import type { AscendZipper } from "./tree";
import type {
  ArtificialNodeSpec,
  ArtificialPNNode,
  ArtificialTreeSpec,
  PNInf,
  PNNodeHeader,
  PNProvedANDNode,
  PNUnexpandedNode,
  PNZipperFrame,
  ProofNumber,
} from "./types";

/**
 * PN-search ループの終了条件判定。
 * - `AllowOpenDL = false`（反復深化の中間深さ・部分木詰み検証時）:
 *   `status === "open"` 以外の任意状態（`mate` / `no-mate` / `depth-limit` / `open-dl`）で即終了。
 * - `AllowOpenDL = true`（最大深さ `MaxDepth` でのルート探索時）:
 *   `status === "open"` または `"open-dl"` の間継続し、確定 `no-mate` と `depth-limit` を厳密に判別する。
 */
export type IsPNTreeDone<
  Tree extends { readonly status: string },
  AllowOpenDL extends boolean,
> = Tree["status"] extends "open"
  ? false
  : AllowOpenDL extends true
    ? Tree["status"] extends "open-dl"
      ? false
      : true
    : true;

/**
 * 1 ステップの PN-search 更新:
 * 1. `DescendToMPN` で Most Proving Node（未展開葉）と Zipper 祖先フレームを取得。
 * 2. `ExpandPNLeaf` で葉を展開。
 * 3. `AscendZipper` で選択経路の祖先のみ証明数・反証数を更新して木を再構成。
 */
export type StepPNTree<
  Tree extends PNNodeHeader,
  Rules extends SearchRulesMode,
> = DescendToMPN<Tree> extends infer Desc
  ? Desc extends {
      readonly leaf: infer Leaf extends PNUnexpandedNode;
      readonly frames: infer Frames extends readonly PNZipperFrame[];
    }
    ? ExpandPNLeaf<Leaf, Rules> extends infer Exp
      ? Exp extends {
          readonly kind: "ok";
          readonly node: infer Expanded extends PNNodeHeader;
        }
        ? AscendZipper<Expanded, Frames> extends infer NextTree extends
            PNNodeHeader
          ? [NextTree] extends [never]
            ? {
                readonly kind: "internal-error";
                readonly reason: "unexpected-search-state";
              }
            : { readonly kind: "ok"; readonly tree: NextTree }
          : {
              readonly kind: "internal-error";
              readonly reason: "unexpected-search-state";
            }
        : Exp extends {
              readonly kind: "internal-error";
              readonly reason: infer Reason extends InternalErrorReason;
            }
          ? { readonly kind: "internal-error"; readonly reason: Reason }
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
        readonly reason: "unexpected-search-state";
      }
  : {
      readonly kind: "internal-error";
      readonly reason: "unexpected-search-state";
    };

export type PNSearchLoopOutcome =
  | {
      readonly kind: "done";
      readonly tree: PNNodeHeader;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly tree: PNNodeHeader;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * 末尾再帰の PN-search メインループ。
 * 1 回の MPN 展開ごとに共有 `NodeBudget` を 1 消費する。
 */
export type PNSearchLoop<
  Tree extends PNNodeHeader,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  AllowOpenDL extends boolean = false,
> = IsPNTreeDone<Tree, AllowOpenDL> extends true
  ? {
      readonly kind: "done";
      readonly tree: Tree;
      readonly remainingBudget: Budget;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly kind: "node-limit";
        readonly tree: Tree;
        readonly remainingBudget: Budget;
      }
    : ConsumeNode<Budget> extends infer NextBudget extends NodeBudget
      ? StepPNTree<Tree, Rules> extends infer Step
        ? Step extends {
            readonly kind: "ok";
            readonly tree: infer NextTree extends PNNodeHeader;
          }
          ? PNSearchLoop<NextTree, NextBudget, Rules, AllowOpenDL>
          : Step extends {
                readonly kind: "internal-error";
                readonly reason: infer Reason extends InternalErrorReason;
              }
            ? {
                readonly kind: "internal-error";
                readonly reason: Reason;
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
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        };

export type PNVerifyFirstMovesOutcome =
  | {
      readonly kind: "ok";
      readonly provedChildren: readonly PNProvedANDNode[];
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * ルート OR ノードで最初の詰み証明が成立した後に、
 * 残りのすべてのルート初手候補を同一深さ・同一共有予算の PN-search で検証し、
 * 全最短初手の証明済み AND 部分木を元の指し手順序を保って収集する（末尾再帰）。
 *
 * - 既に `"mate"` の子はそのまま収録（再探索なし）。
 * - 既に `"no-mate" | "depth-limit" | "open-dl"`（`pn = ∞`）の子は即座にスキップ。
 * - `"open"` の子は、初期探索中に展開された既存部分木を引き継いで `PNSearchLoop` を継続。
 * - 途中で予算枯渇した場合は不完全な `solved` を返さず即座に `node-limit` を返す。
 */
export type VerifyAllRootFirstMoves<
  Children extends readonly PNNodeHeader[],
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  Acc extends readonly PNProvedANDNode[] = readonly [],
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "mate"
    ? Child extends PNProvedANDNode
      ? VerifyAllRootFirstMoves<Rest, Budget, Rules, readonly [...Acc, Child]>
      : {
          readonly kind: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly remainingBudget: Budget;
        }
    : Child["status"] extends "open"
      ? PNSearchLoop<Child, Budget, Rules, false> extends infer Sub
        ? Sub extends {
            readonly kind: "done";
            readonly tree: infer Finished extends PNNodeHeader;
            readonly remainingBudget: infer NextBudget extends NodeBudget;
          }
          ? Finished["status"] extends "mate"
            ? Finished extends PNProvedANDNode
              ? VerifyAllRootFirstMoves<
                  Rest,
                  NextBudget,
                  Rules,
                  readonly [...Acc, Finished]
                >
              : {
                  readonly kind: "internal-error";
                  readonly reason: "unexpected-search-state";
                  readonly remainingBudget: NextBudget;
                }
            : VerifyAllRootFirstMoves<Rest, NextBudget, Rules, Acc>
          : Sub extends {
                readonly kind: "node-limit";
                readonly remainingBudget: infer NextBudget extends NodeBudget;
              }
            ? {
                readonly kind: "node-limit";
                readonly remainingBudget: NextBudget;
              }
            : Sub extends {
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
      : // "no-mate" | "depth-limit" | "open-dl": pn = ∞ なのでこの深さでは詰まない
        VerifyAllRootFirstMoves<Rest, Budget, Rules, Acc>
  : {
      readonly kind: "ok";
      readonly provedChildren: Acc;
      readonly remainingBudget: Budget;
    };

/**
 * 証明済み木から最初の詰み確定 AND 子ノードを取り出す（非ルート部分木証明用）。
 */
export type FindFirstProvedChild<Children extends readonly PNNodeHeader[]> =
  Children extends readonly [
    infer Child extends PNNodeHeader,
    ...infer Rest extends readonly PNNodeHeader[],
  ]
    ? Child["status"] extends "mate"
      ? Child extends PNProvedANDNode
        ? Child
        : never
      : FindFirstProvedChild<Rest>
    : never;

export type PNSubtreeProveOutcome =
  | {
      readonly kind: "mate";
      readonly depth: number;
      readonly winChild: PNProvedANDNode;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "not-found";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * 内側攻め方ノードの最短性検証（`D >= 5` の証明木から厳密なミニマックス手順を復元する際のみ使用）。
 * 同一の PN-search エンジンで深さ `1, 3, ..., MaxSubDepth` に短い詰みが存在しないかを検査する。
 * 既存 IDDFS へのフォールバックは一切行わない。
 */
type PNSubtreeIDLoop<
  Pos extends Position,
  OrderedMoves extends readonly Move[],
  CurrentDepth extends number,
  MaxSubDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
> = Gt<CurrentDepth, MaxSubDepth> extends true
  ? { readonly kind: "not-found"; readonly remainingBudget: Budget }
  : IsBudgetExhausted<Budget> extends true
    ? { readonly kind: "node-limit"; readonly remainingBudget: Budget }
    : ConsumeNode<Budget> extends infer AfterRoot extends NodeBudget
      ? InitPNRootFromMoves<
          Pos,
          CurrentDepth,
          OrderedMoves,
          History
        > extends infer RootTree extends PNNodeHeader
        ? PNSearchLoop<RootTree, AfterRoot, Rules, false> extends infer Res
          ? Res extends {
              readonly kind: "done";
              readonly tree: infer DoneTree extends PNNodeHeader;
              readonly remainingBudget: infer NextBudget extends NodeBudget;
            }
            ? DoneTree["status"] extends "mate"
              ? DoneTree extends { readonly children: infer Cs extends readonly PNNodeHeader[] }
                ? FindFirstProvedChild<Cs> extends infer Win extends
                    PNProvedANDNode
                  ? [Win] extends [never]
                    ? {
                        readonly kind: "internal-error";
                        readonly reason: "unexpected-search-state";
                        readonly remainingBudget: NextBudget;
                      }
                    : {
                        readonly kind: "mate";
                        readonly depth: CurrentDepth;
                        readonly winChild: Win;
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
              : DoneTree["status"] extends "no-mate"
                ? {
                    readonly kind: "not-found";
                    readonly remainingBudget: NextBudget;
                  }
                : Add<CurrentDepth, 2> extends infer NextDepth extends number
                  ? PNSubtreeIDLoop<
                      Pos,
                      OrderedMoves,
                      NextDepth,
                      MaxSubDepth,
                      NextBudget,
                      Rules,
                      History
                    >
                  : {
                      readonly kind: "internal-error";
                      readonly reason: "unexpected-search-state";
                      readonly remainingBudget: NextBudget;
                    }
            : Res extends {
                  readonly kind: "node-limit";
                  readonly remainingBudget: infer NextBudget extends NodeBudget;
                }
              ? {
                  readonly kind: "node-limit";
                  readonly remainingBudget: NextBudget;
                }
              : Res extends {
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

export type PNProveShorterSubtree<
  Pos extends Position,
  MaxSubDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode,
  History extends PositionHistory,
> = GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
  readonly Move[]
  ? [RawMoves] extends [never]
    ? {
        readonly kind: "internal-error";
        readonly reason: "move-generation-failed";
        readonly remainingBudget: Budget;
      }
    : [RawMoves] extends [readonly []]
      ? { readonly kind: "not-found"; readonly remainingBudget: Budget }
      : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
            readonly Move[]
        ? [Ordered] extends [never]
          ? {
              readonly kind: "internal-error";
              readonly reason: "move-generation-failed";
              readonly remainingBudget: Budget;
            }
          : PNSubtreeIDLoop<
              Pos,
              Ordered,
              1,
              MaxSubDepth,
              Budget,
              Rules,
              History
            >
        : {
            readonly kind: "internal-error";
            readonly reason: "move-generation-failed";
            readonly remainingBudget: Budget;
          }
  : {
      readonly kind: "internal-error";
      readonly reason: "move-generation-failed";
      readonly remainingBudget: Budget;
    };

// =============================================================================
// 将棋ルールから独立した人工 AND/OR 木用の純粋 PN-search 検証エンジン（Section 11）
// =============================================================================

type ArtificialZipperFrame = {
  readonly role: "or" | "and";
  readonly id: string;
  readonly left: readonly ArtificialPNNode[];
  readonly right: readonly ArtificialPNNode[];
};

type BuildArtificialChildren<
  Ids extends readonly string[],
  Acc extends readonly ArtificialPNNode[] = readonly [],
> = Ids extends readonly [
  infer Id extends string,
  ...infer Rest extends readonly string[],
]
  ? BuildArtificialChildren<
      Rest,
      readonly [
        ...Acc,
        {
          readonly kind: "unexpanded";
          readonly status: "open";
          readonly id: Id;
          readonly pn: 1;
          readonly dn: 1;
        },
      ]
    >
  : Acc;

type SplitArtificialByPN<
  Children extends readonly ArtificialPNNode[],
  Seen extends readonly ArtificialPNNode[] = readonly [],
  HasBest extends boolean = false,
  BestLeft extends readonly ArtificialPNNode[] = readonly [],
  BestNode extends ArtificialPNNode = never,
  BestPN extends ProofNumber = PNInf,
  BestRight extends readonly ArtificialPNNode[] = readonly [],
> = Children extends readonly [
  infer Child extends ArtificialPNNode,
  ...infer Rest extends readonly ArtificialPNNode[],
]
  ? Child["status"] extends "open"
    ? HasBest extends false
      ? SplitArtificialByPN<
          Rest,
          readonly [...Seen, Child],
          true,
          Seen,
          Child,
          Child["pn"],
          readonly []
        >
      : PNLt<Child["pn"], BestPN> extends true
        ? SplitArtificialByPN<
            Rest,
            readonly [...Seen, Child],
            true,
            Seen,
            Child,
            Child["pn"],
            readonly []
          >
        : SplitArtificialByPN<
            Rest,
            readonly [...Seen, Child],
            true,
            BestLeft,
            BestNode,
            BestPN,
            readonly [...BestRight, Child]
          >
    : HasBest extends true
      ? SplitArtificialByPN<
          Rest,
          readonly [...Seen, Child],
          true,
          BestLeft,
          BestNode,
          BestPN,
          readonly [...BestRight, Child]
        >
      : SplitArtificialByPN<
          Rest,
          readonly [...Seen, Child],
          false,
          BestLeft,
          BestNode,
          BestPN,
          BestRight
        >
  : HasBest extends true
    ? { readonly left: BestLeft; readonly chosen: BestNode; readonly right: BestRight }
    : never;

type SplitArtificialByDN<
  Children extends readonly ArtificialPNNode[],
  Seen extends readonly ArtificialPNNode[] = readonly [],
  HasBest extends boolean = false,
  BestLeft extends readonly ArtificialPNNode[] = readonly [],
  BestNode extends ArtificialPNNode = never,
  BestDN extends ProofNumber = PNInf,
  BestRight extends readonly ArtificialPNNode[] = readonly [],
> = Children extends readonly [
  infer Child extends ArtificialPNNode,
  ...infer Rest extends readonly ArtificialPNNode[],
]
  ? Child["status"] extends "open" | "open-dl"
    ? HasBest extends false
      ? SplitArtificialByDN<
          Rest,
          readonly [...Seen, Child],
          true,
          Seen,
          Child,
          Child["dn"],
          readonly []
        >
      : PNLt<Child["dn"], BestDN> extends true
        ? SplitArtificialByDN<
            Rest,
            readonly [...Seen, Child],
            true,
            Seen,
            Child,
            Child["dn"],
            readonly []
          >
        : SplitArtificialByDN<
            Rest,
            readonly [...Seen, Child],
            true,
            BestLeft,
            BestNode,
            BestDN,
            readonly [...BestRight, Child]
          >
    : HasBest extends true
      ? SplitArtificialByDN<
          Rest,
          readonly [...Seen, Child],
          true,
          BestLeft,
          BestNode,
          BestDN,
          readonly [...BestRight, Child]
        >
      : SplitArtificialByDN<
          Rest,
          readonly [...Seen, Child],
          false,
          BestLeft,
          BestNode,
          BestDN,
          BestRight
        >
  : HasBest extends true
    ? { readonly left: BestLeft; readonly chosen: BestNode; readonly right: BestRight }
    : never;

type DescendArtificialMPN<
  Node extends ArtificialPNNode,
  Frames extends readonly ArtificialZipperFrame[] = readonly [],
> = Node extends { readonly kind: "unexpanded"; readonly id: infer Id extends string }
  ? { readonly id: Id; readonly frames: Frames }
  : Node extends {
        readonly kind: "or";
        readonly status: infer S extends "open" | "open-dl";
        readonly id: infer Id extends string;
        readonly children: infer Cs extends readonly ArtificialPNNode[];
      }
    ? (S extends "open"
        ? SplitArtificialByPN<Cs>
        : SplitArtificialByDN<Cs>) extends {
        readonly left: infer L extends readonly ArtificialPNNode[];
        readonly chosen: infer C extends ArtificialPNNode;
        readonly right: infer R extends readonly ArtificialPNNode[];
      }
      ? DescendArtificialMPN<
          C,
          readonly [{ readonly role: "or"; readonly id: Id; readonly left: L; readonly right: R }, ...Frames]
        >
      : never
    : Node extends {
          readonly kind: "and";
          readonly id: infer Id extends string;
          readonly children: infer Cs extends readonly ArtificialPNNode[];
        }
      ? SplitArtificialByDN<Cs> extends {
          readonly left: infer L extends readonly ArtificialPNNode[];
          readonly chosen: infer C extends ArtificialPNNode;
          readonly right: infer R extends readonly ArtificialPNNode[];
        }
        ? DescendArtificialMPN<
            C,
            readonly [{ readonly role: "and"; readonly id: Id; readonly left: L; readonly right: R }, ...Frames]
          >
        : never
      : never;

type ScanArtificialOR<
  Children extends readonly ArtificialPNNode[],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  AccPN extends ProofNumber = PNInf,
  AccDN extends ProofNumber = 0,
  AccOpenDLDN extends ProofNumber = 0,
> = Children extends readonly [
  infer C extends ArtificialPNNode,
  ...infer Rest extends readonly ArtificialPNNode[],
]
  ? C["status"] extends "mate"
    ? { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf }
    : C["status"] extends "open"
      ? ScanArtificialOR<
          Rest,
          true,
          HasOpenDL,
          HasDL,
          PNMin<AccPN, C["pn"]>,
          PNAdd<AccDN, C["dn"]>,
          AccOpenDLDN
        >
      : C["status"] extends "open-dl"
        ? ScanArtificialOR<
            Rest,
            HasOpen,
            true,
            HasDL,
            AccPN,
            PNAdd<AccDN, C["dn"]>,
            PNAdd<AccOpenDLDN, C["dn"]>
          >
        : C["status"] extends "depth-limit"
          ? ScanArtificialOR<Rest, HasOpen, HasOpenDL, true, AccPN, AccDN, AccOpenDLDN>
          : ScanArtificialOR<Rest, HasOpen, HasOpenDL, HasDL, AccPN, AccDN, AccOpenDLDN>
  : HasOpen extends true
    ? { readonly status: "open"; readonly pn: AccPN; readonly dn: AccDN }
    : HasDL extends true
      ? { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
      : HasOpenDL extends true
        ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccOpenDLDN }
        : { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 };

type ScanArtificialAND<
  Children extends readonly ArtificialPNNode[],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  AccPN extends ProofNumber = 0,
  AccDN extends ProofNumber = PNInf,
> = Children extends readonly [
  infer C extends ArtificialPNNode,
  ...infer Rest extends readonly ArtificialPNNode[],
]
  ? C["status"] extends "no-mate"
    ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 }
    : C["status"] extends "mate"
      ? ScanArtificialAND<Rest, HasOpen, HasOpenDL, HasDL, AccPN, AccDN>
      : C["status"] extends "open"
        ? ScanArtificialAND<
            Rest,
            true,
            HasOpenDL,
            HasDL,
            PNAdd<AccPN, C["pn"]>,
            PNMin<AccDN, C["dn"]>
          >
        : C["status"] extends "open-dl"
          ? ScanArtificialAND<
              Rest,
              HasOpen,
              true,
              HasDL,
              PNInf,
              PNMin<AccDN, C["dn"]>
            >
          : ScanArtificialAND<Rest, HasOpen, HasOpenDL, true, PNInf, AccDN>
  : HasDL extends true
    ? HasOpen extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccDN }
      : HasOpenDL extends true
        ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccDN }
        : { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
    : HasOpenDL extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccDN }
      : HasOpen extends true
        ? { readonly status: "open"; readonly pn: AccPN; readonly dn: AccDN }
        : { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf };

type AscendArtificialZipper<
  Current extends ArtificialPNNode,
  Frames extends readonly ArtificialZipperFrame[],
> = Frames extends readonly [
  infer F extends ArtificialZipperFrame,
  ...infer Rest extends readonly ArtificialZipperFrame[],
]
  ? F["role"] extends "or"
    ? ScanArtificialOR<readonly [...F["left"], Current, ...F["right"]]> extends infer Agg
      ? Agg extends {
          readonly status: infer S extends "mate" | "no-mate" | "depth-limit";
          readonly pn: infer PN extends ProofNumber;
          readonly dn: infer DN extends ProofNumber;
        }
        ? AscendArtificialZipper<
            { readonly kind: "closed"; readonly status: S; readonly id: F["id"]; readonly pn: PN; readonly dn: DN },
            Rest
          >
        : Agg extends {
              readonly status: infer S extends "open" | "open-dl";
              readonly pn: infer PN extends ProofNumber;
              readonly dn: infer DN extends ProofNumber;
            }
          ? AscendArtificialZipper<
              {
                readonly kind: "or";
                readonly status: S;
                readonly id: F["id"];
                readonly children: readonly [...F["left"], Current, ...F["right"]];
                readonly pn: PN;
                readonly dn: DN;
              },
              Rest
            >
          : never
      : never
    : ScanArtificialAND<readonly [...F["left"], Current, ...F["right"]]> extends infer Agg
      ? Agg extends {
          readonly status: infer S extends "mate" | "no-mate" | "depth-limit";
          readonly pn: infer PN extends ProofNumber;
          readonly dn: infer DN extends ProofNumber;
        }
        ? AscendArtificialZipper<
            { readonly kind: "closed"; readonly status: S; readonly id: F["id"]; readonly pn: PN; readonly dn: DN },
            Rest
          >
        : Agg extends {
              readonly status: infer S extends "open" | "open-dl";
              readonly pn: infer PN extends ProofNumber;
              readonly dn: infer DN extends ProofNumber;
            }
          ? AscendArtificialZipper<
              {
                readonly kind: "and";
                readonly status: S;
                readonly id: F["id"];
                readonly children: readonly [...F["left"], Current, ...F["right"]];
                readonly pn: PN;
                readonly dn: DN;
              },
              Rest
            >
          : never
      : never
  : Current;

type ExpandArtificialNode<
  Spec extends ArtificialTreeSpec,
  Id extends string,
> = Id extends keyof Spec
  ? Spec[Id] extends infer S extends ArtificialNodeSpec
    ? S extends { readonly kind: "mate" }
      ? {
          readonly kind: "ok";
          readonly node: { readonly kind: "closed"; readonly status: "mate"; readonly id: Id; readonly pn: 0; readonly dn: PNInf };
        }
      : S extends { readonly kind: "no-mate" }
        ? {
            readonly kind: "ok";
            readonly node: { readonly kind: "closed"; readonly status: "no-mate"; readonly id: Id; readonly pn: PNInf; readonly dn: 0 };
          }
        : S extends { readonly kind: "depth-limit" }
          ? {
              readonly kind: "ok";
              readonly node: { readonly kind: "closed"; readonly status: "depth-limit"; readonly id: Id; readonly pn: PNInf; readonly dn: 0 };
            }
          : S extends {
                readonly kind: "internal-error";
                readonly reason: infer R extends InternalErrorReason;
              }
            ? { readonly kind: "internal-error"; readonly reason: R }
            : S extends {
                  readonly kind: "expand";
                  readonly role: infer Role extends "or" | "and";
                  readonly children: infer CIds extends readonly string[];
                }
              ? [CIds] extends [readonly []]
                ? Role extends "or"
                  ? {
                      readonly kind: "ok";
                      readonly node: { readonly kind: "closed"; readonly status: "no-mate"; readonly id: Id; readonly pn: PNInf; readonly dn: 0 };
                    }
                  : {
                      readonly kind: "ok";
                      readonly node: { readonly kind: "closed"; readonly status: "mate"; readonly id: Id; readonly pn: 0; readonly dn: PNInf };
                    }
                : BuildArtificialChildren<CIds> extends infer Cs extends readonly ArtificialPNNode[]
                  ? Role extends "or"
                    ? {
                        readonly kind: "ok";
                        readonly node: {
                          readonly kind: "or";
                          readonly status: "open";
                          readonly id: Id;
                          readonly children: Cs;
                          readonly pn: 1;
                          readonly dn: Cs["length"];
                        };
                      }
                    : {
                        readonly kind: "ok";
                        readonly node: {
                          readonly kind: "and";
                          readonly status: "open";
                          readonly id: Id;
                          readonly children: Cs;
                          readonly pn: Cs["length"];
                          readonly dn: 1;
                        };
                      }
                  : { readonly kind: "internal-error"; readonly reason: "unexpected-search-state" }
              : { readonly kind: "internal-error"; readonly reason: "unexpected-search-state" }
    : { readonly kind: "internal-error"; readonly reason: "unexpected-search-state" }
  : { readonly kind: "internal-error"; readonly reason: "unexpected-search-state" };

type ArtificialPNLoop<
  Spec extends ArtificialTreeSpec,
  Tree extends ArtificialPNNode,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean,
  Trace extends readonly string[] = readonly [],
> = IsPNTreeDone<Tree, AllowOpenDL> extends true
  ? {
      readonly status: Tree["status"];
      readonly tree: Tree;
      readonly expandedOrder: Trace;
      readonly remainingBudget: Budget;
    }
  : IsBudgetExhausted<Budget> extends true
    ? {
        readonly status: "node-limit";
        readonly tree: Tree;
        readonly expandedOrder: Trace;
        readonly remainingBudget: Budget;
      }
    : DescendArtificialMPN<Tree> extends {
          readonly id: infer Id extends string;
          readonly frames: infer Frames extends readonly ArtificialZipperFrame[];
        }
      ? ExpandArtificialNode<Spec, Id> extends infer Exp
        ? Exp extends {
            readonly kind: "ok";
            readonly node: infer Expanded extends ArtificialPNNode;
          }
          ? AscendArtificialZipper<Expanded, Frames> extends infer NextTree extends
              ArtificialPNNode
            ? ArtificialPNLoop<
                Spec,
                NextTree,
                ConsumeNode<Budget>,
                AllowOpenDL,
                readonly [...Trace, Id]
              >
            : {
                readonly status: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly expandedOrder: Trace;
                readonly remainingBudget: ConsumeNode<Budget>;
              }
          : Exp extends {
                readonly kind: "internal-error";
                readonly reason: infer R extends InternalErrorReason;
              }
            ? {
                readonly status: "internal-error";
                readonly reason: R;
                readonly expandedOrder: Trace;
                readonly remainingBudget: ConsumeNode<Budget>;
              }
            : {
                readonly status: "internal-error";
                readonly reason: "unexpected-search-state";
                readonly expandedOrder: Trace;
                readonly remainingBudget: ConsumeNode<Budget>;
              }
        : {
            readonly status: "internal-error";
            readonly reason: "unexpected-search-state";
            readonly expandedOrder: Trace;
            readonly remainingBudget: ConsumeNode<Budget>;
          }
      : {
          readonly status: "internal-error";
          readonly reason: "unexpected-search-state";
          readonly expandedOrder: Trace;
          readonly remainingBudget: Budget;
        };

/**
 * 将棋ルールから独立した人工 AND/OR 木に対する PN-search 実行器（単体テスト用）。
 * `expandedOrder` に展開されたノード ID 列を返すため、MPN 選択順・タイブレーク・
 * 既展開ノードの再展開禁止・証明/反証済みノードの再選択禁止・部分木保存を厳密に検証できる。
 */
export type RunArtificialPNSearch<
  Spec extends ArtificialTreeSpec,
  RootId extends string,
  Budget extends NodeBudget,
  AllowOpenDL extends boolean = true,
> = ArtificialPNLoop<
  Spec,
  {
    readonly kind: "unexpanded";
    readonly status: "open";
    readonly id: RootId;
    readonly pn: 1;
    readonly dn: 1;
  },
  Budget,
  AllowOpenDL
>;
