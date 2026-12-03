/**
 * 日本語テキスト盤面による対話型詰将棋 API の専用エントリーポイント（`src/puzzle`）。
 *
 * 既存の自動求解ソルバー（`src/index.ts`）から分離することで、既存ベンチマークにおける
 * 不要な型読み込みコストの増加を避けつつ、エディタ上での対話型詰将棋に必要な型をまとめて提供する。
 */

export type {
  DiagramHandSpec,
  DiagramParseError,
  DiagramTurnSpec,
  ParseDiagram,
  ParseDiagramOutcome,
  ParseDiagramOutcomeResult,
  ParseDiagramRaw,
  ParsedDiagramRaw,
  RenderDiagram,
} from "../notation/diagram";

export type {
  MoveInferenceError,
  OptimalityReport,
  PuzzleCheckResult,
  PuzzleErrorReason,
  PuzzleInternalErrorReason,
  PuzzleInternalErrorResult,
  PuzzleInvalidResult,
  PuzzleOptions,
  PuzzleRulesMode,
  PuzzleUnverifiedResult,
  PuzzleValidCheckmateResult,
  PuzzleValidInProgressResult,
  ValidateLineResult,
} from "./types";

export type {
  InferMove,
  InferMoveOutcome,
  InferMoveOutcomeResult,
} from "./infer-move";

export type {
  ValidateTransition,
  ValidateTransitionOutcome,
} from "./transition";

export type { ValidateLine } from "./validate-line";

export type { CheckPuzzle } from "./check-puzzle";

export type {
  AssertionOf,
  AssertPuzzle,
  AttackMovesUSI,
  DefenseMovesUSI,
  Expect,
} from "./diagnostics";
