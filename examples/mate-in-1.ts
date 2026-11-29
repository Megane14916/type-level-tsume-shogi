import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 1手詰サンプル
 *
 * VSCode 上で各 type 名（InitialBoard, Answer, Solution, FinalBoard など）に
 * マウスカーソルを合わせる（ホバーする）と、型評価による解答と盤面表示を確認できます。
 */

// 例1: 頭金1手詰（docs/plan.md の代表問題）
export type Problem1 = "4k4/9/5B3/9/9/9/9/9/9 b G 1";

export type InitialBoard1 = Render<Problem1>;
export type Answer1 = Solve<Problem1>;
export type MateIn1 = Answer1["mateIn"];
export type Solution1 = Answer1["solution"];
export type FinalBoard1 = RenderAfterMoves<Problem1, Solution1>;

// 例2: 歩の成り限定1手詰（不成では 4b に逃げられるため、5c5b+ のみ詰み）
export type Problem2 = "3lkl3/3p5/4P4/4L4/9/9/9/9/9 b - 1";

export type InitialBoard2 = Render<Problem2>;
export type Answer2 = Solve<Problem2>;
export type MateIn2 = Answer2["mateIn"];
export type Solution2 = Answer2["solution"];
export type FinalBoard2 = RenderAfterMoves<Problem2, Solution2>;
