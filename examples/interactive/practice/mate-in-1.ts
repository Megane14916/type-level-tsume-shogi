import type {
  AssertionOf,
  AssertPuzzle,
  ValidateLine,
} from "../../../src/puzzle";

/**
 * 【練習用】1手詰
 *
 * 使い方：
 * 1. `Problem` の盤面を `Answer` の中へコピーし、1手進めた盤面に書き換えてください。
 * 2. 入力途中は `ValidateLine` が1手ごとの合法性・王手を検証します（未入力でも CI は壊れません）。
 * 3. 詰みに到達すると `Progress["status"]` が `"checkmate"` になります。
 *    完成答案として強制チェックしたい場合は `ValidateLine` を `CheckPuzzle` に変更してください。
 *
 * ※ 解答例は `../mate-in-1.ts` に分離されています。
 */
export type Problem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`;

export type Answer = [
  // ここに1手目の盤面をコピー＆編集してください
];

export type Progress = ValidateLine<Problem, Answer>;
export type Check = AssertPuzzle<AssertionOf<Progress>>;
export type Status = Progress["status"];
