import type {
  CanPromoteMove,
  IsInPromotionZone,
  MustPromoteMove,
  PromotionOptions,
} from "../../src/rules/promotion";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// IsInPromotionZone
type _Zone1 = Expect<IsTrue<IsInPromotionZone<"5a", "b">>>;
type _Zone2 = Expect<IsTrue<IsInPromotionZone<"5c", "b">>>;
type _Zone3 = Expect<IsFalse<IsInPromotionZone<"5d", "b">>>;
type _Zone4 = Expect<IsTrue<IsInPromotionZone<"5g", "w">>>;
type _Zone5 = Expect<IsTrue<IsInPromotionZone<"5i", "w">>>;
type _Zone6 = Expect<IsFalse<IsInPromotionZone<"5f", "w">>>;

// CanPromoteMove (entering / leaving / inside / outside / non-promotable)
type _Can1 = Expect<IsTrue<CanPromoteMove<"bS", "5d", "5c">>>; // 敵陣へ入る
type _Can2 = Expect<IsTrue<CanPromoteMove<"bS", "5c", "4d">>>; // 敵陣から出る
type _Can3 = Expect<IsTrue<CanPromoteMove<"bR", "2b", "8b">>>; // 敵陣内移動
type _Can4 = Expect<IsFalse<CanPromoteMove<"bS", "5e", "5d">>>; // 敵陣外
type _Can5 = Expect<IsFalse<CanPromoteMove<"bG", "5d", "5c">>>; // 金は成れない
type _Can6 = Expect<IsFalse<CanPromoteMove<"bK", "5d", "5c">>>; // 玉は成れない
type _Can7 = Expect<IsFalse<CanPromoteMove<"b+P", "5c", "5b">>>; // 成駒は再成り不可
type _Can8 = Expect<IsTrue<CanPromoteMove<"wB", "5e", "3g">>>; // 後手の敵陣入り

// MustPromoteMove
type _Must1 = Expect<IsTrue<MustPromoteMove<"bP", "5a">>>;
type _Must2 = Expect<IsFalse<MustPromoteMove<"bP", "5b">>>;
type _Must3 = Expect<IsTrue<MustPromoteMove<"bL", "1a">>>;
type _Must4 = Expect<IsTrue<MustPromoteMove<"bN", "2a">>>;
type _Must5 = Expect<IsTrue<MustPromoteMove<"bN", "2b">>>;
type _Must6 = Expect<IsFalse<MustPromoteMove<"bN", "2c">>>;
type _Must7 = Expect<IsTrue<MustPromoteMove<"wP", "5i">>>;
type _Must8 = Expect<IsTrue<MustPromoteMove<"wL", "9i">>>;
type _Must9 = Expect<IsTrue<MustPromoteMove<"wN", "8h">>>;
type _Must10 = Expect<IsTrue<MustPromoteMove<"wN", "8i">>>;
type _Must11 = Expect<IsFalse<MustPromoteMove<"wN", "8g">>>;

// PromotionOptions
type _Opt1 = Expect<Equal<PromotionOptions<"bP", "5b", "5a">, true>>; // 強制成り
type _Opt2 = Expect<Equal<PromotionOptions<"bP", "5c", "5b">, true | false>>; // 任意成り
type _Opt3 = Expect<Equal<PromotionOptions<"bP", "5e", "5d">, false>>; // 成り不可
type _Opt4 = Expect<Equal<PromotionOptions<"bN", "5d", "4b">, true>>; // 桂2段目強制成り
type _Opt5 = Expect<Equal<PromotionOptions<"bN", "5e", "4c">, true | false>>; // 桂3段目任意成り
type _Opt6 = Expect<Equal<PromotionOptions<"bG", "5b", "5a">, false>>;
type _Opt7 = Expect<Equal<PromotionOptions<"wL", "1a", "1i">, true>>;
type _Opt8 = Expect<Equal<PromotionOptions<"wS", "5f", "5g">, true | false>>;
