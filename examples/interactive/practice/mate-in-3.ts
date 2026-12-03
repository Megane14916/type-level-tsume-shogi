import type {
  AssertionOf,
  AssertPuzzle,
  ValidateLine,
} from "../../../src/puzzle";

/**
 * 【練習用】3手詰
 *
 * 1手ずつ `Answer` に盤面を追加してください（途中局面の `持駒：` は省略可能です）。
 * 正しく詰みに到達すると `Status` が `"checkmate"` になります。
 * ※ 解答例は `../mate-in-3.ts` に分離されています。
 */
export type Problem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：銀
`;

export type Answer = [
  // ここに1手目・2手目・3手目の盤面を順番に記述してください
];

export type Progress = ValidateLine<Problem, Answer>;
export type Check = AssertPuzzle<AssertionOf<Progress>>;
export type Status = Progress["status"];
