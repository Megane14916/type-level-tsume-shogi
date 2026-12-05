import type {
  BoardAssertionOf,
  CheckBoard,
  ExpectBoard,
} from "../../src/puzzle-live";

type GetField<R, K extends PropertyKey> = [R] extends [never]
  ? "未確定"
  : K extends keyof R
    ? R[K]
    : "未確定";

/**
 * 単一テキスト盤面 3手詰（解答済みサンプル）
 *
 * 途中の盤面を飛ばして最終詰み盤面に直接書き換えても、
 * 途中局面（例: S*2d → 1c1d の2手目）や初期盤面に戻しても正しく判定されます。
 * 試すには `2f1e` ではなく `2d` の銀をずらしたり、`1e` に別の駒を置いて
 * `Check` に型エラーが出ることを確認してください。
 */
export type Problem = "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1";

// ユーザーが編集する唯一のテキスト盤面（S*2d → 1c1d → 2f1e の詰み局面）
export type Board = `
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
export type Line = GetField<Result, "line">;
