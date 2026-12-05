import type { AssertBoard, CheckBoard } from "../../src/puzzle-live";

/**
 * 単一テキスト盤面 1手詰（解答済みサンプル）
 *
 * `Problem` は固定のまま、`Board` の1枚だけを書き換えることで、
 * 初期局面からの正しい詰み筋上に存在するかを型レベルで判定します。
 */
export type Problem = "4k4/9/4G4/9/9/9/9/9/9 b G 1";

// ユーザーが編集する唯一のテキスト盤面（5二に金を打った詰み局面）
export type Board = `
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
`;

export type Result = CheckBoard<
  Problem,
  Board,
  {
    maxDepth: 5;
    maxNodes: 500;
    rules: "tsume";
  }
>;

export type Check = AssertBoard<Result>;
export type Status = Result["status"];
export type Ply = Result["ply"];
export type RemainingMateIn = Result["remainingMateIn"];
export type Line = Result["line"];
