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
 * 【練習用・単一盤面】1手詰
 *
 * 使い方：
 * 1. 下の `Board` だけを直接書き換えてください（`Problem` は編集不要です）。
 * 2. 正しい詰み筋上の盤面であれば `Check` にエラーが出ません。
 * 3. `Status` にカーソルを合わせて `"checkmate"` になれば詰み到達です。
 *    （持駒行は省略しても明示しても構いません）
 *
 * ※ 解答例は `../mate-in-1.ts` に分離されています。
 */
export type Problem = "4k4/9/4G4/9/9/9/9/9/9 b G 1";

export type Board = `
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
