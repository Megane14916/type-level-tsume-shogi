import type {
  CanPromoteMove,
  IsInPromotionZone,
  MustPromoteMove,
  PromotionOptions,
} from "../../src/rules/promotion";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// IsInPromotionZone
type _Zone1 = ExpectTrue<IsInPromotionZone<"5a", "b">>;
type _Zone2 = ExpectTrue<IsInPromotionZone<"5c", "b">>;
type _Zone3 = ExpectFalse<IsInPromotionZone<"5d", "b">>;
type _Zone4 = ExpectTrue<IsInPromotionZone<"5g", "w">>;
type _Zone5 = ExpectTrue<IsInPromotionZone<"5i", "w">>;
type _Zone6 = ExpectFalse<IsInPromotionZone<"5f", "w">>;

// CanPromoteMove (entering / leaving / inside / outside / non-promotable)
type _Can1 = ExpectTrue<CanPromoteMove<"bS", "5d", "5c">>; // 敵陣へ入る
type _Can2 = ExpectTrue<CanPromoteMove<"bS", "5c", "4d">>; // 敵陣から出る
type _Can3 = ExpectTrue<CanPromoteMove<"bR", "2b", "8b">>; // 敵陣内移動
type _Can4 = ExpectFalse<CanPromoteMove<"bS", "5e", "5d">>; // 敵陣外
type _Can5 = ExpectFalse<CanPromoteMove<"bG", "5d", "5c">>; // 金は成れない
type _Can6 = ExpectFalse<CanPromoteMove<"bK", "5d", "5c">>; // 玉は成れない
type _Can7 = ExpectFalse<CanPromoteMove<"b+P", "5c", "5b">>; // 成駒は再成り不可
type _Can8 = ExpectTrue<CanPromoteMove<"wB", "5e", "3g">>; // 後手の敵陣入り

// MustPromoteMove
type _Must1 = ExpectTrue<MustPromoteMove<"bP", "5a">>;
type _Must2 = ExpectFalse<MustPromoteMove<"bP", "5b">>;
type _Must3 = ExpectTrue<MustPromoteMove<"bL", "1a">>;
type _Must4 = ExpectTrue<MustPromoteMove<"bN", "2a">>;
type _Must5 = ExpectTrue<MustPromoteMove<"bN", "2b">>;
type _Must6 = ExpectFalse<MustPromoteMove<"bN", "2c">>;
type _Must7 = ExpectTrue<MustPromoteMove<"wP", "5i">>;
type _Must8 = ExpectTrue<MustPromoteMove<"wL", "9i">>;
type _Must9 = ExpectTrue<MustPromoteMove<"wN", "8h">>;
type _Must10 = ExpectTrue<MustPromoteMove<"wN", "8i">>;
type _Must11 = ExpectFalse<MustPromoteMove<"wN", "8g">>;

// PromotionOptions
type _Opt1 = Expect<Equal<PromotionOptions<"bP", "5b", "5a">, true>>; // 強制成り
type _Opt2 = Expect<Equal<PromotionOptions<"bP", "5c", "5b">, true | false>>; // 任意成り
type _Opt3 = Expect<Equal<PromotionOptions<"bP", "5e", "5d">, false>>; // 成り不可
type _Opt4 = Expect<Equal<PromotionOptions<"bN", "5d", "4b">, true>>; // 桂2段目強制成り
type _Opt5 = Expect<Equal<PromotionOptions<"bN", "5e", "4c">, true | false>>; // 桂3段目任意成り
type _Opt6 = Expect<Equal<PromotionOptions<"bG", "5b", "5a">, false>>;
type _Opt7 = Expect<Equal<PromotionOptions<"wL", "1a", "1i">, true>>;
type _Opt8 = Expect<Equal<PromotionOptions<"wS", "5f", "5g">, true | false>>;
