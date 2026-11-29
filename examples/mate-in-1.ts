import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 1手詰サンプル
 *
 * VSCode 上で各 type 名（InitialBoard, Answer, Solution, FinalBoard など）に
 * マウスカーソルを合わせる（ホバーする）と、型評価による解答と盤面表示を確認できます。
 *
 * SFEN 文字列を `Solve` に渡す場合、デフォルトで詰将棋仕様の残り駒補完
 * （`fillDefenderHand: true`）が有効になるため、探索局面と表示局面を一致させるには
 * `Render` / `RenderAfterMoves` にも `{ fillDefenderHand: true }` を指定します。
 */

// 例1: 頭金1手詰（docs/plan.md の代表問題）
export type Problem1 = "4k4/9/5B3/9/9/9/9/9/9 b G 1";

export type Answer1 = Solve<Problem1>;
export type MateIn1 = Answer1["mateIn"];
export type Solution1 = Answer1["solution"];
// 探索と同じ局面（玉方残り駒補完あり）での初期盤面・最終盤面
export type InitialBoard1 = Render<Problem1, { fillDefenderHand: true }>;
export type FinalBoard1 = RenderAfterMoves<
  Problem1,
  Solution1,
  { fillDefenderHand: true }
>;
// 参考: SFEN 記載どおり（玉方残り駒補完なし）の簡易表示
export type RawBoard1 = Render<Problem1>;

// 例2: 歩の成り限定1手詰（不成では 4b に逃げられるため、5c5b+ のみ詰み）
export type Problem2 = "3lkl3/3p5/4P4/4L4/9/9/9/9/9 b - 1";

export type Answer2 = Solve<Problem2>;
export type MateIn2 = Answer2["mateIn"];
export type Solution2 = Answer2["solution"];
export type InitialBoard2 = Render<Problem2, { fillDefenderHand: true }>;
export type FinalBoard2 = RenderAfterMoves<
  Problem2,
  Solution2,
  { fillDefenderHand: true }
>;
