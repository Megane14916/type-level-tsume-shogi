import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 3手詰サンプル（手数指定なしで最短3手詰を自動探索）
 *
 * VSCode 上で各 type 名にホバーすると、詰み手順と1手ごとの局面推移を確認できます。
 * `Solve`（SFEN デフォルト `fillDefenderHand: true`）と同一の局面で初期・途中・最終盤面を表示します。
 */
export type Problem = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";

export type Answer = Solve<Problem>;
export type MateIn = Answer["mateIn"];
export type Solution = Answer["solution"];

// 探索と同一局面（玉方残り駒補完あり）での初期局面から詰み上がりまでの全手順表示
export type InitialBoard = Render<Problem, { fillDefenderHand: true }>;
export type AfterMove1 = RenderAfterMoves<
  Problem,
  [Solution[0]],
  { fillDefenderHand: true }
>;
export type AfterMove2 = RenderAfterMoves<
  Problem,
  [Solution[0], Solution[1]],
  { fillDefenderHand: true }
>;
export type FinalBoard = RenderAfterMoves<
  Problem,
  Solution,
  { fillDefenderHand: true }
>;
