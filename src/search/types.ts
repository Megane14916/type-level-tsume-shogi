import type { Hand } from "../position/hand";
import type { Move, Position } from "../position/position";
import type { ValidationError } from "../position/validate";
import type { SFENParseError } from "../notation/sfen";
import type { USIMove } from "../notation/usi";
import type { TsumeRulesMode } from "../tsume/mate";
import type { NodeBudget } from "./budget";

/**
 * 選択可能な探索アルゴリズム識別子。
 * - `"iddfs"`: 既存の反復深化 AND/OR 探索（デフォルト）
 * - `"bounded-dfs"`: 反復深化を行わず指定 `maxDepth` を上限とする 1 回の深さ制限付き AND/OR 探索
 * - `"memoized-iddfs"`: 型レベル置換表・キャッシュを利用した反復深化 AND/OR 探索
 * - `"pn"`: 証明数・反証数に基づく最良優先探索（PN-search）
 * - `"df-pn"`: 閾値付き深さ優先証明数探索（df-pn）
 * 未実装アルゴリズムは実装完了までここへ追加せず、指定された場合は型レベルで明示的に拒否する。
 */
export type SearchAlgorithm =
  | "iddfs"
  | "bounded-dfs"
  | "memoized-iddfs"
  | "pn"
  | "df-pn";

/**
 * `SearchOptions.algorithm` 省略時に使用されるデフォルト探索アルゴリズム。
 */
export type DefaultSearchAlgorithm = "iddfs";

/**
 * 探索結果の最終ステータス（docs/plan.md Section 4.4 ＋ 内部エラー伝播用 `internal-error`）。
 */
export type SearchStatus =
  | "solved"
  | "no-mate"
  | "depth-limit"
  | "node-limit"
  | "invalid-position"
  | "internal-error";

/**
 * 詰将棋探索ルールモード（`src/tsume/mate.ts` の共通定義 `TsumeRulesMode` を再利用）。
 * - "tsume": 無駄合を除外した詰将棋標準探索（デフォルト）
 * - "all-defenses": 無駄合を含めすべての合法応手を探索（比較検証用）
 */
export type SearchRulesMode = TsumeRulesMode;

/**
 * 探索オプション。
 */
export type SearchOptions = {
  algorithm?: SearchAlgorithm;
  maxDepth?: number;
  maxNodes?: number;
  variations?: boolean;
  rules?: SearchRulesMode;
  fillDefenderHand?: boolean;
};

/**
 * 各探索アルゴリズムへ渡される共通入力契約（局面検証・残り駒補完・予算生成済み）。
 */
export type AlgorithmSearchInput = {
  position: Position;
  maxDepth: number;
  budget: NodeBudget;
  rules: SearchRulesMode;
  includeVariations: boolean;
};

/**
 * 内部 AND/OR 探索における未確定理由。
 */
export type UnknownReason = "depth-limit" | "node-limit";

/**
 * 探索エンジン内部の不整合を表すエラー理由。
 * `no-mate`・`depth-limit`・`node-limit` とは厳密に区別する。
 */
export type InternalErrorReason =
  | "move-application-failed"
  | "move-generation-failed"
  | "unexpected-search-state";

/**
 * 内部 AND/OR 探索の 4 状態結果（MATE / NO_MATE / UNKNOWN / INTERNAL_ERROR）。
 * UNKNOWN や INTERNAL_ERROR を false / no-mate / node-limit と混同しない。
 */
export type MateSearchOutcome = {
  kind: "mate";
  length: number;
  line: readonly Move[];
  remainingBudget: NodeBudget;
  remainingAttackerHand: Hand;
};

export type NoMateSearchOutcome = {
  kind: "no-mate";
  remainingBudget: NodeBudget;
};

export type UnknownSearchOutcome = {
  kind: "unknown";
  reason: UnknownReason;
  remainingBudget: NodeBudget;
};

export type InternalErrorOutcome = {
  kind: "internal-error";
  reason: InternalErrorReason;
  remainingBudget: NodeBudget;
};

export type SearchOutcome =
  | MateSearchOutcome
  | NoMateSearchOutcome
  | UnknownSearchOutcome
  | InternalErrorOutcome;

/**
 * 最短詰みとなる各初手の解答情報（余詰・複数解答用）。
 */
export type SolutionEntry = {
  firstMove: Move;
  mateIn: number;
  line: readonly Move[];
  remainingAttackerHand: Hand;
  hasExtraPieces: boolean;
};

/**
 * 代表初手に対する玉方応手ごとの変化手順。
 */
export type DefenseVariation = {
  reply: Move;
  mateIn: number;
  line: readonly Move[];
  remainingAttackerHand: Hand;
};

/**
 * 公開ソルバー（構造化 Move 版）の解答結果。
 * - `hasMultipleShortestFirstMoves`: 最短詰み手数となる初手が複数存在するかどうか。
 * - `hasMultipleSolutions`: `hasMultipleShortestFirstMoves` の互換エイリアス（途中手の別解・非限定手・より長い別解の有無までは保証しない）。
 */
export type SolvePositionResult =
  | {
      status: "solved";
      mateIn: number;
      solution: readonly Move[];
      firstMoves: readonly Move[];
      remainingAttackerHand: Hand;
      hasExtraPieces: boolean;
      hasMultipleShortestFirstMoves: boolean;
      hasMultipleSolutions: boolean;
      solutions?: readonly SolutionEntry[];
      variations?: readonly DefenseVariation[];
    }
  | {
      status: "no-mate";
    }
  | {
      status: "depth-limit";
    }
  | {
      status: "node-limit";
    }
  | {
      status: "invalid-position";
      reason: ValidationError;
    }
  | {
      status: "internal-error";
      reason: InternalErrorReason;
    };

/**
 * USI 形式による各初手の解答情報（公開 `Solve` API 用）。
 */
export type USISolutionEntry = {
  firstMove: USIMove;
  mateIn: number;
  line: readonly USIMove[];
  remainingAttackerHand: Hand;
  hasExtraPieces: boolean;
};

/**
 * USI 形式による代表初手に対する玉方応手ごとの変化手順（公開 `Solve` API 用）。
 */
export type USIDefenseVariation = {
  reply: USIMove;
  mateIn: number;
  line: readonly USIMove[];
  remainingAttackerHand: Hand;
};

/**
 * 公開 `Solve` API（SFEN / Position 入力・USI 出力）の解答結果。
 * - `hasMultipleShortestFirstMoves`: 最短詰み手数となる初手が複数存在するかどうか。
 * - `hasMultipleSolutions`: `hasMultipleShortestFirstMoves` の互換エイリアス（途中手の別解・非限定手・より長い別解の有無までは保証しない）。
 */
export type SolveResult =
  | {
      status: "solved";
      mateIn: number;
      solution: readonly USIMove[];
      firstMoves: readonly USIMove[];
      remainingAttackerHand: Hand;
      hasExtraPieces: boolean;
      hasMultipleShortestFirstMoves: boolean;
      hasMultipleSolutions: boolean;
      solutions?: readonly USISolutionEntry[];
      variations?: readonly USIDefenseVariation[];
    }
  | {
      status: "no-mate";
    }
  | {
      status: "depth-limit";
    }
  | {
      status: "node-limit";
    }
  | {
      status: "invalid-position";
      reason: SFENParseError;
    }
  | {
      status: "internal-error";
      reason: InternalErrorReason;
    };

/**
 * 公開 `SolvePosition` / `Solve` に接続する完成探索アルゴリズムが満たすべき共通結果契約。
 * 攻め方最短・玉方最長・全最短初手・変化手順（要求時）・探索上限・内部エラーを区別する。
 */
export type AlgorithmSearchResult = SolvePositionResult;

/**
 * 将来の PN-search / df-pn 等の「強制詰みの証明（最短手数・全最短初手未確定）」専用の結果契約。
 * 強制詰みを証明しただけの段階では公開 `SolveResult` の `status: "solved"` として返さず、
 * 実験用 API または後段の最短性確定フェーズと明確に区別する。
 */
export type ForcedMateProofResult =
  | {
      status: "proved-mate";
      shortestVerified: false;
      firstMovesVerified: false;
      witnessLine?: readonly Move[];
    }
  | {
      status: "disproved";
    }
  | {
      status: "depth-limit";
    }
  | {
      status: "node-limit";
    }
  | {
      status: "internal-error";
      reason: InternalErrorReason;
    };
