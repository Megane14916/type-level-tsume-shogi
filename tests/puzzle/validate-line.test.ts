import type { Equal, Expect, IsTrue } from "../helpers";
import type {
  AttackMovesUSI,
  DefenseMovesUSI,
  ValidateLine,
} from "../../src/puzzle";
import type { Answer as Mate3Ans, Problem as Mate3Prob } from "../../examples/interactive/mate-in-3";

// 1. 空手順は途中手順として正常（in-progress）
type Line0 = ValidateLine<Mate3Prob, []>;
type _TestLine0Valid = Expect<IsTrue<Line0["valid"]>>;
type _TestLine0Status = Expect<Equal<Line0["status"], "in-progress">>;
type _TestLine0Count = Expect<Equal<Line0["moveCount"], 0>>;

// 2. 1手目・2手目までの正常な途中手順
type Line1 = ValidateLine<Mate3Prob, [Mate3Ans[0]]>;
type _TestLine1Status = Expect<Equal<Line1["status"], "in-progress">>;
type _TestLine1Moves = Expect<Equal<Line1["moves"], ["S*2d"]>>;

type Line2 = ValidateLine<Mate3Prob, [Mate3Ans[0], Mate3Ans[1]]>;
type _TestLine2Status = Expect<Equal<Line2["status"], "in-progress">>;
type _TestLine2Moves = Expect<Equal<Line2["moves"], ["S*2d", "1c1d"]>>;

// 3. 3手目で詰み到達（status: "checkmate"）
type Line3 = ValidateLine<Mate3Prob, Mate3Ans>;
type _TestLine3Status = Expect<Equal<Line3["status"], "checkmate">>;
type _TestLine3Moves = Expect<Equal<Line3["moves"], ["S*2d", "1c1d", "2f1e"]>>;

// 4. 候補手取得 API（AttackMovesUSI / DefenseMovesUSI）
type Mate3Checks = AttackMovesUSI<Mate3Prob>;
type _TestMate3HasS2d = Expect<
  "S*2d" extends Mate3Checks[number] ? true : false
>;

type AfterS2dPos = Line1 extends { valid: true; finalPosition: infer P } ? P : never;
type DefensesAfterS2d = DefenseMovesUSI<AfterS2dPos>;
type _TestDefenseHas1c1d = Expect<
  Equal<DefensesAfterS2d, ["1c1d"]>
>;
