import type { Hand } from "../../../position/hand";
import type { Move, Position } from "../../../position/position";
import type { PositionHistory } from "../../../rules/repetition";
import type { NodeBudget } from "../../budget";
import type {
  DefenseVariation,
  InternalErrorReason,
  SolutionEntry,
} from "../../types";

/**
 * PN-search の証明数・反証数の型表現。
 * 有限値は非負整数リテラル型（`0, 1, 2, ...`）、無限大は `"infinity"` で表現する。
 * タプル長による単進表現を使わず、既存の 10 進桁演算（`src/core/arithmetic.ts`）を再利用する。
 */
export type PNInf = "infinity";
export type ProofNumber = number | PNInf;

/**
 * PN-search ノードの証明状態。
 * - `"open"`: 証明・反証ともに未確定（`0 < pn < ∞`, `0 < dn < ∞`）。
 * - `"open-dl"`: 現在の探索深さ内での証明は不可能（`pn = ∞`）だが、
 *   深さに依存しない確定不詰（`no-mate`）か深さ制限（`depth-limit`）かを確定するための
 *   未展開・未確定の玉方応手が残っている状態（`0 < dn < ∞`）。
 * - `"mate"`: 強制詰み確定（`pn = 0, dn = ∞`）。
 * - `"no-mate"`: 深さに依存しない確定不詰（`pn = ∞, dn = 0`）。
 * - `"depth-limit"`: 深さ制限による反証（`pn = ∞, dn = 0`）。
 */
export type PNNodeStatus =
  | "open"
  | "open-dl"
  | "mate"
  | "no-mate"
  | "depth-limit";

/**
 * 未展開の攻め方（OR）ノード。
 * 遅延指し手適用を採用しており、実際に Most Proving Node として選択・展開されるまで
 * `ApplyMoveUnchecked` や合法手生成を実行しない（計算コストを予算外に隠さない）。
 */
export type PNUnexpandedORNode = {
  readonly kind: "unexpanded-or";
  readonly status: "open";
  readonly move: Move;
  readonly parentPos: Position;
  readonly remPly: number;
  readonly history: PositionHistory;
  readonly pn: 1;
  readonly dn: 1;
};

/**
 * 未展開の玉方（AND）ノード。
 */
export type PNUnexpandedANDNode = {
  readonly kind: "unexpanded-and";
  readonly status: "open";
  readonly move: Move;
  readonly parentPos: Position;
  readonly remPly: number;
  readonly history: PositionHistory;
  readonly pn: 1;
  readonly dn: 1;
};

export type PNUnexpandedNode = PNUnexpandedORNode | PNUnexpandedANDNode;

/**
 * 展開済み・未確定の攻め方（OR）ノード。
 * 展開後は自身の `pos` / `history` を保持せず、子ノード群のみを保持する。
 * `move: null` はルートノードを表す。
 */
export type PNOpenORNode = {
  readonly kind: "or";
  readonly status: "open" | "open-dl";
  readonly move: Move | null;
  readonly children: readonly PNNode[];
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

/**
 * 展開済み・未確定の玉方（AND）ノード。
 */
export type PNOpenANDNode = {
  readonly kind: "and";
  readonly status: "open" | "open-dl";
  readonly move: Move;
  readonly children: readonly PNNode[];
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

/**
 * 終端の即詰み確定ノード（玉方が王手放置され有効応手 0）。
 * 盤面・履歴を破棄し、残持ち駒のみを軽量保持する。
 */
export type PNTerminalMateNode = {
  readonly kind: "terminal-mate";
  readonly status: "mate";
  readonly move: Move;
  readonly remainingAttackerHand: Hand;
  readonly pn: 0;
  readonly dn: PNInf;
};

/**
 * 詰み確定済みの非ルート攻め方（OR）ノード。
 * 勝利した単一の子ノード（`winChild`）のみを保持し、他の兄弟部分木を即座に解放する。
 */
export type PNProvedORNode = {
  readonly kind: "or-mate";
  readonly status: "mate";
  readonly move: Move;
  readonly winChild: PNProvedANDNode;
  readonly pn: 0;
  readonly dn: PNInf;
};

/**
 * 詰み確定済みのルート攻め方（OR）ノード。
 * 全最短初手を漏れなく収集するため、他の初手候補 `children` をそのまま保持する。
 */
export type PNProvedRootORNode = {
  readonly kind: "root-mate";
  readonly status: "mate";
  readonly move: null;
  readonly children: readonly PNNode[];
  readonly pn: 0;
  readonly dn: PNInf;
};

/**
 * 詰み確定済みの玉方（AND）ノード（すべての有効応手の子ノードが詰み確定）。
 */
export type PNProvedANDInternalNode = {
  readonly kind: "and-mate";
  readonly status: "mate";
  readonly move: Move;
  readonly children: readonly PNProvedORNode[];
  readonly pn: 0;
  readonly dn: PNInf;
};

export type PNProvedANDNode = PNTerminalMateNode | PNProvedANDInternalNode;

/**
 * 反証済み（確定不詰または深さ制限反証）の軽量クローズノード。
 * 部分木・盤面・履歴をすべて破棄して型サイズを抑える。
 */
export type PNClosedDisprovedNode = {
  readonly kind: "closed";
  readonly status: "no-mate" | "depth-limit";
  readonly move: Move | null;
  readonly pn: PNInf;
  readonly dn: 0;
};

export type PNNode =
  | PNUnexpandedNode
  | PNOpenORNode
  | PNOpenANDNode
  | PNTerminalMateNode
  | PNProvedORNode
  | PNProvedRootORNode
  | PNProvedANDInternalNode
  | PNClosedDisprovedNode;

/**
 * 探索木の内部走査・集約・Zipper 巻き戻しで参照する最小ヘッダ型（非再帰）。
 * 再帰的な `PNNode` 制約を毎ステップ課すと未変更の部分木全体まで構造代入チェックが走るため、
 * 内部ループではこの非再帰ヘッダ型のみを制約として用いる。
 */
export type PNNodeHeader = {
  readonly status: PNNodeStatus;
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

/**
 * 選択経路に沿った部分木更新のための Zipper 祖先フレーム（非再帰の浅層型）。
 * 未変更の左右兄弟部分木 `left` / `right` は一切走査・再評価せずそのまま保持する。
 */
export type PNZipperFrame =
  | {
      readonly kind: "or-frame";
      readonly move: Move | null;
      readonly left: readonly PNNodeHeader[];
      readonly right: readonly PNNodeHeader[];
    }
  | {
      readonly kind: "and-frame";
      readonly move: Move;
      readonly left: readonly PNNodeHeader[];
      readonly right: readonly PNNodeHeader[];
    };

/**
 * 証明済み探索木から復元されたミニマックス最適手順（攻め方最短・玉方最長）。
 */
export type PNExtractedLine = {
  readonly length: number;
  readonly line: readonly Move[];
  readonly remainingAttackerHand: Hand;
};

export type PNExtractOutcome =
  | {
      readonly kind: "ok";
      readonly result: PNExtractedLine;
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

export type PNRootMateOutcome = {
  readonly kind: "mate";
  readonly length: number;
  readonly line: readonly Move[];
  readonly firstMoves: readonly Move[];
  readonly solutions: readonly SolutionEntry[];
  readonly variations: readonly DefenseVariation[];
  readonly remainingBudget: NodeBudget;
  readonly remainingAttackerHand: Hand;
};

export type PNRootSearchOutcome =
  | PNRootMateOutcome
  | { readonly kind: "no-mate"; readonly remainingBudget: NodeBudget }
  | { readonly kind: "depth-limit"; readonly remainingBudget: NodeBudget }
  | { readonly kind: "node-limit"; readonly remainingBudget: NodeBudget }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * 分離計測モード（`RunPNWithStats`）で収集する PN-search 固有指標。
 */
export type PNStats = {
  readonly expandedNodes: number;
  readonly generatedNodes: number;
  readonly mpnSelections: number;
  readonly pnUpdates: number;
  readonly maxTreeNodes: number;
  readonly maxDepthReached: number;
  readonly iterations: number;
  readonly proofNodes: number;
  readonly completionNodes: number;
};

/**
 * 将棋ルールから独立した人工 AND/OR 木による PN-search 単体検証用の仕様型。
 */
export type ArtificialNodeSpec =
  | { readonly kind: "mate" }
  | { readonly kind: "no-mate" }
  | { readonly kind: "depth-limit" }
  | { readonly kind: "internal-error"; readonly reason: InternalErrorReason }
  | {
      readonly kind: "expand";
      readonly role: "or" | "and";
      readonly children: readonly string[];
    };

export type ArtificialTreeSpec = Readonly<Record<string, ArtificialNodeSpec>>;

export type ArtificialPNNode =
  | {
      readonly kind: "unexpanded";
      readonly status: "open";
      readonly id: string;
      readonly pn: 1;
      readonly dn: 1;
    }
  | {
      readonly kind: "or";
      readonly status: "open" | "open-dl";
      readonly id: string;
      readonly children: readonly ArtificialPNNode[];
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
    }
  | {
      readonly kind: "and";
      readonly status: "open" | "open-dl";
      readonly id: string;
      readonly children: readonly ArtificialPNNode[];
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
    }
  | {
      readonly kind: "closed";
      readonly status: "mate" | "no-mate" | "depth-limit";
      readonly id: string;
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
    };
