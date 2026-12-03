import type {
  AssertionOf,
  AssertPuzzle,
  CheckPuzzle,
} from "../../src/puzzle";

/**
 * 対話型 1手詰（解答済みサンプル）
 *
 * 初期盤面（Problem）に対して、1手ごとの盤面を Answer タプルに記述すると、
 * TypeScript の型システムだけで指し手推定・合法性・連続王手・詰みを検証します。
 * 試すには Answer 内の盤面（例：`金` を 5二 ではなく 4二 へ）を書き換えて、
 * `Check` に日本語の型エラーが表示されることを確認してください。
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
  // 1手目：5二に金を打つ（持駒は明示しても省略しても可）
  `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：なし
  `,
];

// 通常の詰み検証（Solve を呼ばず高速に検証）
export type Result = CheckPuzzle<Problem, Answer>;
export type Check = AssertPuzzle<AssertionOf<Result>>;

// ホバーで推定された USI 手順や残持ち駒を確認できます
export type Moves = Result["moves"];
export type RemainingHand = Result["remainingAttackerHand"];
