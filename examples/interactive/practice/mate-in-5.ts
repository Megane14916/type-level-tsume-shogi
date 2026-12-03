import type {
  AssertionOf,
  AssertPuzzle,
  ValidateLine,
} from "../../../src/puzzle";

/**
 * 【練習用】5手詰
 *
 * 1手ずつ `Answer` に盤面を追加してください（途中局面の `持駒：` は省略可能です）。
 * 正しく詰みに到達すると `Status` が `"checkmate"` になります。
 * ※ 解答例は `../mate-in-5.ts` に分離されています。
 */
export type Problem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・ v香  ・  ・
 六   ・  ・  ・  ・  ・  ・  桂  ・  ・
 七   ・  ・  ・  ・  ・  ・  金  金  歩
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀2
`;

export type Answer = [
  // ここに1手目〜5手目の盤面を順番に記述してください
];

export type Progress = ValidateLine<Problem, Answer>;
export type Check = AssertPuzzle<AssertionOf<Progress>>;
export type Status = Progress["status"];
