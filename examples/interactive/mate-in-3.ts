import type {
  AssertionOf,
  AssertPuzzle,
  CheckPuzzle,
} from "../../src/puzzle";

/**
 * 対話型 3手詰（解答済みサンプル）
 *
 * 既存の 3手詰サンプル（`9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1`）を
 * 日本語テキスト盤面の編集だけで解答・検証する例です。
 * 途中局面の `持駒：` は省略できるため、盤面の書き換えだけで 1手ずつ入力できます。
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
  // 1手目：2四に銀を打つ（S*2d）
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・ v玉
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 2手目：1三の玉が1四へ逃げる（1c1d）
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  ・
 六   ・  ・  ・  ・  ・  ・  ・  金  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
  // 3手目：2六の金が1五へ上がって詰み（2f1e）
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・ v歩 v歩
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀 v玉
 五   ・  ・  ・  ・  ・  ・  ・  歩  金
 六   ・  ・  ・  ・  ・  ・  ・  ・  歩
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
  `,
];

export type Result = CheckPuzzle<Problem, Answer>;
export type Check = AssertPuzzle<AssertionOf<Result>>;

export type Moves = Result["moves"];
export type RemainingHand = Result["remainingAttackerHand"];
