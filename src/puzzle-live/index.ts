/**
 * 単一日本語テキスト盤面による対話型詰将棋 API の専用エントリーポイント（`src/puzzle-live`）。
 *
 * 既存の自動求解ソルバー（`src/index.ts`）および複数盤面対話型 API（`src/puzzle`）から独立しており、
 * 1 枚のテキスト盤面を書き換えるだけで、初期局面からの正しい詰み筋上に存在するかを型レベルで判定する。
 */

export type {
  CheckBoardDepthLimitResult,
  CheckBoardInternalErrorResult,
  CheckBoardInvalidPositionResult,
  CheckBoardInvalidResult,
  CheckBoardNoMateResult,
  CheckBoardNodeLimitResult,
  CheckBoardOptions,
  CheckBoardResult,
  CheckBoardValidResult,
  LiveBoardInternalErrorReason,
  LiveBoardInvalidReason,
  LiveInvalidPositionReason,
  LivePuzzleRulesMode,
  SolutionBranch,
  SolutionTreeNode,
} from "./types";

export type { CheckBoard } from "./check-board";

export type {
  AssertBoard,
  BoardAssertionOf,
  ExpectBoard,
} from "./diagnostics";
