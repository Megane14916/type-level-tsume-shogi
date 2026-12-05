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
 * 単一テキスト盤面 5手詰（解答済みサンプル）
 *
 * 本手順（S*2d → 1c1d → S*1e → 1d2e → 2g1f）の詰み盤面だけでなく、
 * 玉方が早く詰む変化（1c1b 側）の盤面へ直接書き換えても正解として判定されます。
 */
export type Problem = "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1";

// ユーザーが編集する唯一のテキスト盤面（5手目 2g1f 詰み局面）
export type Board = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・  ・  ・  ・ v香 v歩
 二   ・  ・  ・  ・  ・  ・  ・ v歩  ・
 三   ・  ・  ・  ・  ・  ・ v歩  ・  ・
 四   ・  ・  ・  ・  ・  ・ v香  銀  ・
 五   ・  ・  ・  ・  ・  ・ v香 v玉  銀
 六   ・  ・  ・  ・  ・  ・  桂  ・  金
 七   ・  ・  ・  ・  ・  ・  金  ・  歩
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
