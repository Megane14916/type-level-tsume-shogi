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
 * 【練習用・単一盤面】3手詰
 *
 * 使い方：
 * 1. 下の `Board` だけを直接書き換えてください（1手ずつ進めても、いきなり詰み盤面に編集しても構いません）。
 * 2. 正しい詰み筋上の盤面（初期局面・途中局面・変化局面・最終詰み盤面）なら型エラーになりません。
 * 3. 詰み筋から外れた盤面に編集すると `Check` に型エラーが表示されます。
 * 4. `Status` にカーソルを合わせて `"checkmate"` になればクリアです。
 *
 * ※ 解答例は `../mate-in-3.ts` に分離されています。
 */
export type Problem = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";

export type Board = `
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
