import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 応用サンプル（最短複数初手・駒余り・残り駒補完切替・合駒手順再生・後手攻め・各種ステータス確認）
 *
 * VSCode 上で各 type 名にホバーして、探索結果と盤面表示の整合性を確認できます。
 */

// 1. 最短複数初手（G*5b / R*5b）と駒余りがある局面
export type MultiSolutionProblem = "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1";
export type MultiSolutionAnswer = Solve<
  MultiSolutionProblem,
  { variations: true }
>;
export type MultiFirstMoves = MultiSolutionAnswer["firstMoves"];
export type MultiSolutions = MultiSolutionAnswer["solutions"];
export type HasExtraPieces = MultiSolutionAnswer["hasExtraPieces"];
export type HasMultipleShortestFirstMoves =
  MultiSolutionAnswer["hasMultipleShortestFirstMoves"];
export type MultiInitialBoard = Render<
  MultiSolutionProblem,
  { fillDefenderHand: true }
>;
export type MultiFinalBoard = RenderAfterMoves<
  MultiSolutionProblem,
  MultiSolutionAnswer["solution"],
  { fillDefenderHand: true }
>;

// 2. 玉方の残り駒補完（fillDefenderHand）の有無による探索と手順再生の整合性
// SFEN 入力時はデフォルトで詰将棋仕様（fillDefenderHand: true）
export type InterposeProblem = "3lkl3/3p1p3/9/9/5R3/9/9/9/9 b - 1";
// 残り駒補完あり（デフォルト）→ 玉方が残り駒で合駒（例: G*5b）できるため1手では詰まない (depth-limit)
export type InterposeFilledBoard = Render<
  InterposeProblem,
  { fillDefenderHand: true }
>;
export type WithDefenderHandFill = Solve<InterposeProblem, { maxDepth: 1 }>;
// 残り駒補完ありの局面では、玉方の金合 G*5b を含む手順も合法手として正常に再生・表示できる
export type AfterDefenderGoldInterpose = RenderAfterMoves<
  InterposeProblem,
  ["4e5e", "G*5b"],
  { fillDefenderHand: true }
>;
// 残り駒補完なし → 玉方持駒0のため 4e5e で1手詰 (solved)
export type InterposeRawBoard = Render<
  InterposeProblem,
  { fillDefenderHand: false }
>;
export type WithoutDefenderHandFill = Solve<
  InterposeProblem,
  { maxDepth: 1; fillDefenderHand: false }
>;
export type WithoutFillFinalBoard = RenderAfterMoves<
  InterposeProblem,
  WithoutDefenderHandFill["solution"],
  { fillDefenderHand: false }
>;

// 3. 後手攻めの詰将棋（手番 "w"、玉方は先手 "b" として残り駒補完される）
export type WhiteAttackerProblem = "9/9/9/9/9/9/5b3/9/4K4 w g 1";
export type WhiteAttackerAnswer = Solve<WhiteAttackerProblem>;
export type WhiteAttackerInitialBoard = Render<
  WhiteAttackerProblem,
  { fillDefenderHand: true }
>;
export type WhiteAttackerFinalBoard = RenderAfterMoves<
  WhiteAttackerProblem,
  WhiteAttackerAnswer["solution"],
  { fillDefenderHand: true }
>;

// 4. 探索ステータスの区別（no-mate / depth-limit / node-limit / invalid-position）
export type NoMateResult = Solve<"4k4/9/9/9/9/9/9/9/4P4 b - 1">;
export type DepthLimitResult = Solve<
  "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1",
  { maxDepth: 1 }
>;
export type NodeLimitResult = Solve<
  "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1",
  { maxNodes: 1 }
>;
export type InvalidSFENResult = Solve<"invalid-sfen">;
export type MissingKingResult = Solve<"9/9/5B3/9/9/9/9/9/9 b G 1">;
