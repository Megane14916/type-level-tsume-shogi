import type { Render, Solve } from "../src";

/**
 * 応用サンプル（余詰・駒余り・残り駒補完切替・後手攻め・各種ステータス確認）
 *
 * VSCode 上で各 type 名にホバーして、探索結果の違いを確認できます。
 */

// 1. 余詰（複数の最短初手）と駒余りがある局面
export type MultiSolutionProblem = "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1";
export type MultiSolutionAnswer = Solve<
  MultiSolutionProblem,
  { variations: true }
>;
export type MultiFirstMoves = MultiSolutionAnswer["firstMoves"];
export type MultiSolutions = MultiSolutionAnswer["solutions"];
export type HasExtraPieces = MultiSolutionAnswer["hasExtraPieces"];
export type HasMultipleSolutions = MultiSolutionAnswer["hasMultipleSolutions"];

// 2. 玉方の残り駒補完（fillDefenderHand）の有無による違い
// SFEN 入力時はデフォルトで詰将棋仕様（fillDefenderHand: true）
export type InterposeProblem = "3lkl3/3p1p3/9/9/5R3/9/9/9/9 b - 1";
export type InterposeBoard = Render<InterposeProblem>;
// 残り駒補完あり（デフォルト）→ 玉方が合駒できるため1手では詰まない (depth-limit)
export type WithDefenderHandFill = Solve<InterposeProblem, { maxDepth: 1 }>;
// 残り駒補完なし → 玉方持駒0のため 4e5e で1手詰 (solved)
export type WithoutDefenderHandFill = Solve<
  InterposeProblem,
  { maxDepth: 1; fillDefenderHand: false }
>;

// 3. 後手攻めの詰将棋（手番 "w"）
export type WhiteAttackerProblem = "9/9/9/9/9/9/5b3/9/4K4 w g 1";
export type WhiteAttackerAnswer = Solve<WhiteAttackerProblem>;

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
