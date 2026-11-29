import type { CreatePosition } from "../../src/position/position";
import type { ApplyMove } from "../../src/rules/apply";
import type {
  AttackersOfSquare,
  IsSquareAttacked,
  IsSquareAttackedOnBoard,
} from "../../src/rules/attack";
import type {
  CheckingSquares,
  IsDoubleCheck,
  IsInCheck,
} from "../../src/rules/check";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// 逆レイ探索による各駒種の利き検証（先手・後手）
type AttackPos = CreatePosition<{
  "5a": "wK";
  "5b": "bG";
  "4c": "bB";
  "6c": "bN";
  "5e": "bL";
  "9a": "bR";
}>;

// 5a は 5b(金), 6c(桂), 9a(飛) から攻撃されている（5e の香は 5b の金に遮蔽、4c の角は 5a に届かない）
type _Atk1 = Expect<
  Equal<AttackersOfSquare<AttackPos, "5a", "b">, "5b" | "6c" | "9a">
>;
type _Atk2 = Expect<IsTrue<IsSquareAttacked<AttackPos, "5a", "b">>>;
type _Atk3 = Expect<IsTrue<IsInCheck<AttackPos, "w">>>;
type _Atk4 = Expect<IsTrue<IsDoubleCheck<AttackPos, "w">>>;
type _Atk5 = Expect<Equal<CheckingSquares<AttackPos, "w">, "5b" | "6c" | "9a">>;
// 片玉詰将棋で先手玉不在時は IsInCheck<"b"> = false
type _Atk6 = Expect<IsFalse<IsInCheck<AttackPos, "b">>>;

// 銀の斜め後ろと金の後ろの非対称性（7e後手銀の利きが8dに干渉しないよう9e金ではなく1e金で検証）
type SilverGoldBoard = { "5e": "bS"; "3e": "bG"; "7e": "wS"; "1e": "wG" };
type _SG1 = Expect<IsTrue<IsSquareAttackedOnBoard<SilverGoldBoard, "4f", "b">>>; // 銀の斜め後ろOK
type _SG2 = Expect<IsFalse<IsSquareAttackedOnBoard<SilverGoldBoard, "5f", "b">>>; // 銀の真後ろNG
type _SG3 = Expect<IsTrue<IsSquareAttackedOnBoard<SilverGoldBoard, "3f", "b">>>; // 金の真後ろOK
type _SG4 = Expect<IsFalse<IsSquareAttackedOnBoard<SilverGoldBoard, "2f", "b">>>; // 金の斜め後ろNG
type _SG5 = Expect<IsTrue<IsSquareAttackedOnBoard<SilverGoldBoard, "7f", "w">>>; // 後手銀の前OK
type _SG6 = Expect<IsTrue<IsSquareAttackedOnBoard<SilverGoldBoard, "6d", "w">>>; // 後手銀の斜め後ろOK
type _SG7 = Expect<IsFalse<IsSquareAttackedOnBoard<SilverGoldBoard, "7d", "w">>>; // 後手銀の真後ろNG
type _SG8 = Expect<IsTrue<IsSquareAttackedOnBoard<SilverGoldBoard, "1d", "w">>>; // 後手金の真後ろOK
type _SG9 = Expect<IsFalse<IsSquareAttackedOnBoard<SilverGoldBoard, "2d", "w">>>; // 後手金の斜め後ろNG

// 馬・龍の追加1マス利き（2bにw+Rがあるので5eのb+Bは2bまで届き1aは遮蔽される）
type HorseDragonBoard = { "5e": "b+B"; "2b": "w+R" };
type _HD1 = Expect<IsTrue<IsSquareAttackedOnBoard<HorseDragonBoard, "5d", "b">>>;
type _HD2 = Expect<IsTrue<IsSquareAttackedOnBoard<HorseDragonBoard, "2b", "b">>>;
type _HD2_Blocked = Expect<IsFalse<
  IsSquareAttackedOnBoard<HorseDragonBoard, "1a", "b">
>>;
type _HD3 = Expect<IsTrue<IsSquareAttackedOnBoard<HorseDragonBoard, "3c", "w">>>;
type _HD4 = Expect<IsTrue<IsSquareAttackedOnBoard<HorseDragonBoard, "9b", "w">>>;
type _HD5 = Expect<IsFalse<IsSquareAttackedOnBoard<HorseDragonBoard, "4d", "w">>>;

// 開き王手（Discovered check）および両王手（Double check）
type BeforeDiscovered = CreatePosition<{
  "5a": "wK";
  "5c": "bS";
  "5e": "bR";
}>;
type _Disc0 = Expect<IsFalse<IsInCheck<BeforeDiscovered, "w">>>;
// 5c銀が4dへ引くと5e飛の開き王手（単王手）
type AfterDiscovered = ApplyMove<
  BeforeDiscovered,
  { kind: "move"; from: "5c"; to: "4d"; promote: false }
>;
type _Disc1 = Expect<IsTrue<IsInCheck<AfterDiscovered, "w">>>;
type _Disc2 = Expect<IsFalse<IsDoubleCheck<AfterDiscovered, "w">>>;
type _Disc3 = Expect<Equal<CheckingSquares<AfterDiscovered, "w">, "5e">>;

// 5c銀が4b成とすると4b成銀と5e飛の両王手
type AfterDoubleCheck = ApplyMove<
  BeforeDiscovered,
  { kind: "move"; from: "5c"; to: "4b"; promote: true }
>;
type _Dbl1 = Expect<IsTrue<IsInCheck<AfterDoubleCheck, "w">>>;
type _Dbl2 = Expect<IsTrue<IsDoubleCheck<AfterDoubleCheck, "w">>>;
type _Dbl3 = Expect<Equal<CheckingSquares<AfterDoubleCheck, "w">, "4b" | "5e">>;

// 追加の逆レイ検証（歩・香・後手桂・成駒・玉）と不正/境界ケース
type ExtraAtkBoard = {
  "5f": "bP";
  "5b": "wP";
  "1i": "bL";
  "9a": "wL";
  "4c": "wN";
  "2e": "b+P";
  "8e": "w+S";
  "5h": "bK";
};
type _EA1 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "5e", "b">>>; // 5f先手歩
type _EA2 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "5c", "w">>>; // 5b後手歩
type _EA3 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "1a", "b">>>; // 1i先手香
type _EA4 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "9i", "w">>>; // 9a後手香
type _EA5 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "3e", "w">>>; // 4c後手桂
type _EA6 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "5e", "w">>>; // 4c後手桂
type _EA7 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "2d", "b">>>; // 2e先手と金
type _EA8 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "8f", "w">>>; // 8e後手成銀
type _EA9 = Expect<IsTrue<IsSquareAttackedOnBoard<ExtraAtkBoard, "4g", "b">>>; // 5h先手玉
// 2玉不正盤面や Union 盤面は安全に false / never
type _TwoKings = Expect<IsFalse<
  IsInCheck<CreatePosition<{ "5a": "wK"; "4a": "wK"; "5b": "bG" }>, "w">
>>;
type _UnionAtk = Expect<IsFalse<
  IsSquareAttackedOnBoard<{ "5b": "bG" } | { "4b": "bG" }, "5a", "b">
>>;
