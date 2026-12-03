import type {
  AssertionOf,
  AssertPuzzle,
  AttackMovesUSI,
  RenderDiagram,
  ValidateLine,
} from "../../src/puzzle";

/**
 * 対話型サンドボックス（自由に初期盤面と途中手順を編集して試せるファイル）
 *
 * 1. `Problem` の盤面や `持駒：` を自由に編集します。
 * 2. `Steps` に 1手ごとの盤面をコピー＆編集して追加します。
 * 3. `ValidateLine` を使っているため、詰み切る前の途中手順でも合法かつ連続王手なら
 *    `status: "in-progress"` としてエラーになりません。
 * 4. 詰みまで書き終えたら `ValidateLine` を `CheckPuzzle` に変えることで
 *    最終局面の詰み（オプションで強制詰み・最短性）まで厳密検証できます。
 */
export type Problem = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  角  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`;

export type Steps = [
  // ここに1手目以降の盤面を追加・編集してください
];

// 途中手順検証（空配列や未完手順でも合法ならエラーにならない）
export type Progress = ValidateLine<Problem, Steps>;
export type Check = AssertPuzzle<AssertionOf<Progress>>;

// ホバーで現在局面の状態や合法な王手候補・盤面整形結果を確認できます
export type CurrentStatus = Progress["status"];
export type CurrentMoves = Progress["moves"];
export type CurrentBoard = RenderDiagram<Progress["finalPosition"]>;
export type LegalChecks = AttackMovesUSI<Problem>;
