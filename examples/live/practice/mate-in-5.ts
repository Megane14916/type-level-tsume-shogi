import type {
  BoardAssertionOf,
  CheckBoard,
  ExpectBoard,
} from "../../../src/puzzle-live";

type GetField<R, K extends PropertyKey> = [R] extends [never]
  ? "未確定"
  : K extends keyof R
    ? R[K]
    : "未確定";

/**
 * 【練習用・単一盤面】5手詰
 *
 * 使い方：
 * 1. 下の `Board` だけを直接書き換えてください（`Problem` は固定です）。
 * 2. 詰み筋上の途中局面・別の変化手順の局面・最終詰み盤面のいずれへ編集しても検証できます。
 * 3. `Status` にカーソルを合わせて `"checkmate"` になればクリアです。
 *
 * ※ 解答例は `../mate-in-5.ts` に分離されています。
 */
export type Problem = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

export type Board = `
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

export type Result = CheckBoard<
  Problem,
  Board,
  {
    maxDepth: 5;
    maxNodes: 500;
    rules: "tsume";
  }
>;

export type Check = ExpectBoard<BoardAssertionOf<Result>>;
export type Status = GetField<Result, "status">;
export type Ply = GetField<Result, "ply">;
export type RemainingMateIn = GetField<Result, "remainingMateIn">;
export type Turn = GetField<Result, "turn">;
