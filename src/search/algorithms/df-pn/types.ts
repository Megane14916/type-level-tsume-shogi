import type { Hand } from "../../../position/hand";
import type { Move } from "../../../position/position";
import type { NodeBudget } from "../../budget";
import type {
  DefenseVariation,
  InternalErrorReason,
  SolutionEntry,
} from "../../types";

/**
 * df-pn の証明数・反証数の型表現。
 * 有限値は非負整数リテラル型（`0, 1, 2, ...`）、無限大は `"infinity"`。
 */
export type PNInf = "infinity";
export type ProofNumber = number | PNInf;

/**
 * df-pn ノードの評価状態。
 * - `"open"`: 証明・反証ともに未確定（`0 < pn < ∞`, `0 < dn < ∞`）。閾値到達による中断もこの状態。
 * - `"open-dl"`: 現在の深さ上限内での証明は不能（`pn = ∞`）だが、確定不詰（`no-mate`）か
 *   深さ制限反証（`depth-limit`）かを確定するための未展開・未確定の応手が残っている状態（`0 < dn < ∞`）。
 * - `"mate"`: 強制詰み確定（`pn = 0, dn = ∞`）。
 * - `"no-mate"`: 深さに依存しない確定不詰（`pn = ∞, dn = 0`）。
 * - `"depth-limit"`: 深さ制限による反証（`pn = ∞, dn = 0`）。
 */
export type DfPnStatus =
  | "open"
  | "open-dl"
  | "mate"
  | "no-mate"
  | "depth-limit";

/**
 * 詰み確定時のみ構築する最小限の証明証（未確定・反証枝では一切保持しない）。
 */
export type DfPnTerminalMateWitness = {
  readonly kind: "terminal-mate";
  readonly move: Move;
  readonly remainingAttackerHand: Hand;
};

export type DfPnORMateWitness = {
  readonly kind: "or-mate";
  readonly move: Move;
  readonly winChild: DfPnProvedANDWitness;
};

export type DfPnANDInternalMateWitness = {
  readonly kind: "and-mate";
  readonly move: Move;
  readonly replies: readonly DfPnORMateWitness[];
};

export type DfPnProvedANDWitness =
  | DfPnTerminalMateWitness
  | DfPnANDInternalMateWitness;

/**
 * 展開中の親ノードがローカルに保持する直接の子ノード要約（部分木は保持しない）。
 */
export type DfPnChildEntry =
  | {
      readonly move: Move;
      readonly status: "open" | "open-dl" | "no-mate" | "depth-limit";
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
    }
  | {
      readonly move: Move;
      readonly status: "mate";
      readonly pn: 0;
      readonly dn: PNInf;
      readonly witness: DfPnProvedANDWitness | DfPnORMateWitness;
    };

/**
 * 置換表（キャッシュ）に保存する軽量エントリ。
 * - `node-limit` や `internal-error` は絶対に格納しない。
 * - 過去の `remainingBudget` は絶対に格納・復元しない。
 * - 現在の反復深さ `CurrentDepth` 内の `PathKey`（ルートからの指し手列）でスコープされているため、
 *   盤面・持ち駒・手番・履歴・残深さ・ルールモードがすべて一意に特定される。
 */
export type DfPnCacheEntry =
  | {
      readonly status: "open" | "open-dl" | "no-mate" | "depth-limit";
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
    }
  | {
      readonly status: "mate";
      readonly pn: 0;
      readonly dn: PNInf;
      readonly witness: DfPnProvedANDWitness | DfPnORMateWitness;
    };

export type DfPnCacheItem = readonly [string, DfPnCacheEntry];

/**
 * 置換表本体（`Omit`・交差型・マップ型チェーンを避けた軽量アソシエーションタプル）。
 */
export type DfPnCache = readonly DfPnCacheItem[];
export type EmptyDfPnCache = readonly [];

/**
 * 置換表戦略の切り替えモード（開発データセットでの比較実験用）。
 * - `"none"` (Strategy A): 置換表なし（現在の探索経路と直接の子ノード要約のみ保持）
 * - `"all"` (Strategy B): 残深さ `>= 1` の全内部ノードを置換表へ保存
 * - `"selective"` (Strategy C): 残深さ `>= 2` の上位内部ノードのみ置換表へ保存（容量上限付き）
 */
export type DfPnCacheStrategy = "none" | "all" | "selective";

/**
 * `DfPnORNode` / `DfPnANDNode` の統一返却型。
 */
export type DfPnNodeOutcome =
  | {
      readonly kind: "mate";
      readonly pn: 0;
      readonly dn: PNInf;
      readonly witness: DfPnProvedANDWitness | DfPnORMateWitness;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "no-mate";
      readonly pn: PNInf;
      readonly dn: 0;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "depth-limit";
      readonly pn: PNInf;
      readonly dn: 0;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "open";
      readonly pn: ProofNumber;
      readonly dn: ProofNumber;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "open-dl";
      readonly pn: PNInf;
      readonly dn: ProofNumber;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "node-limit";
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly cache: DfPnCache;
      readonly remainingBudget: NodeBudget;
    };

export type DfPnExtractedLine = {
  readonly length: number;
  readonly line: readonly Move[];
  readonly remainingAttackerHand: Hand;
};

export type DfPnRootMateOutcome = {
  readonly kind: "mate";
  readonly length: number;
  readonly line: readonly Move[];
  readonly firstMoves: readonly Move[];
  readonly solutions: readonly SolutionEntry[];
  readonly variations: readonly DefenseVariation[];
  readonly remainingBudget: NodeBudget;
  readonly remainingAttackerHand: Hand;
};

export type DfPnRootSearchOutcome =
  | DfPnRootMateOutcome
  | { readonly kind: "no-mate"; readonly remainingBudget: NodeBudget }
  | { readonly kind: "depth-limit"; readonly remainingBudget: NodeBudget }
  | { readonly kind: "node-limit"; readonly remainingBudget: NodeBudget }
  | {
      readonly kind: "internal-error";
      readonly reason: InternalErrorReason;
      readonly remainingBudget: NodeBudget;
    };

/**
 * 分離計測モード（`RunDfPnWithStats`）で収集する df-pn 固有の 11 指標（Section 10）。
 */
export type DfPnStats = {
  readonly consumedBudget: number;
  readonly newExpansions: number;
  readonly reExpansions: number;
  readonly thresholdCutoffs: number;
  readonly pnUpdates: number;
  readonly cacheLookups: number;
  readonly cacheHits: number;
  readonly cacheMisses: number;
  readonly maxCacheEntries: number;
  readonly maxPathLength: number;
  readonly iterations: number;
  readonly proofNodes: number;
  readonly completionNodes: number;
};

/**
 * 将棋ルールから独立した人工 AND/OR 木による df-pn 単体検証用の仕様型。
 */
export type ArtificialDfPnSpecNode =
  | { readonly kind: "mate" }
  | { readonly kind: "no-mate" }
  | { readonly kind: "depth-limit" }
  | { readonly kind: "internal-error"; readonly reason: InternalErrorReason }
  | {
      readonly kind: "expand";
      readonly role: "or" | "and";
      readonly children: readonly string[];
    };

export type ArtificialDfPnSpec = Readonly<
  Record<string, ArtificialDfPnSpecNode>
>;
