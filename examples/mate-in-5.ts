import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 5手詰サンプル（玉方の最長応手選択 ＋ 変化手順の取得）
 *
 * 初手 S*2d に対し、玉方には
 * - 1c1b（3手詰）
 * - 1c1d（5手詰・最長応手）
 * の2通りの応手があります。`variations: true` を指定して双方の変化を確認できます。
 */
export type Problem = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

export type Answer = Solve<Problem, { variations: true }>;
export type MateIn = Answer["mateIn"];
export type Solution = Answer["solution"];
export type Variations = Answer["variations"];

// 探索と同一局面（玉方残り駒補完あり）での初期盤面・最終盤面
export type InitialBoard = Render<Problem, { fillDefenderHand: true }>;
export type FinalBoard = RenderAfterMoves<
  Problem,
  Solution,
  { fillDefenderHand: true }
>;
