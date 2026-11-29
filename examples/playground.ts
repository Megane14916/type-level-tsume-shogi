import type { Render, RenderAfterMoves, Solve } from "../src";

/**
 * 自由実験用プレイグラウンド
 *
 * 下の `MyProblem`（SFEN文字列）や `MyOptions` を自由に書き換えて、
 * 各型名にマウスカーソルを合わせることで即座に詰み探索と盤面確認ができます。
 * `Render` / `RenderAfterMoves` には `MyOptions` と同じ `fillDefenderHand` 設定が自動適用されます。
 */

// ↓ ここを解きたい詰将棋の SFEN に書き換えて試してください
type MyProblem = "4k4/9/5B3/9/9/9/9/9/9 b G 1";

// ↓ 必要に応じて探索上限・変化手順・玉方残り駒補完の有無を調整してください
type MyOptions = {
  maxDepth: 7;
  maxNodes: 500;
  variations: false;
  fillDefenderHand: true; // SFEN 記載どおりの玉方持駒だけで解きたい場合は false に変更
};

type RenderOpts = {
  fillDefenderHand: MyOptions["fillDefenderHand"];
};

// 初期盤面（探索と同一の局面解釈で表示）
export type InitialBoard = Render<MyProblem, RenderOpts>;

// 探索結果全体（ホバーで status / mateIn / solution 等を確認）
export type Answer = Solve<MyProblem, MyOptions>;

// 結果サマリー（詰んだ場合は手数・手順・詰み上がり盤面を展開）
export type Status = Answer["status"];
export type MateIn = Answer extends { mateIn: infer M } ? M : never;
export type Solution = Answer extends { solution: infer S } ? S : never;
export type FirstMoves = Answer extends { firstMoves: infer F } ? F : never;
export type FinalBoard = Answer extends {
  status: "solved";
  solution: infer S extends readonly string[];
}
  ? RenderAfterMoves<MyProblem, S, RenderOpts>
  : never;
