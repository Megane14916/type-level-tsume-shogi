import type { EmptyHand, EmptyHands, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { ApplyMove } from "../../src/rules/apply";
import type {
  CanLegalDrop,
  CanPseudoLegalDrop,
  IsDoublePawnDrop,
  IsDropPawnMate,
  IsImmobileDrop,
} from "../../src/rules/drop";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// ApplyMove: normal move, capture + demotion, drop, errors
type CapPos = CreatePosition<
  { "5a": "wK"; "5b": "w+S"; "5c": "bR" },
  { b: { G: 1 } },
  "b"
>;
type AfterCap = ApplyMove<
  CapPos,
  { kind: "move"; from: "5c"; to: "5b"; promote: true }
>;
type _App1 = Expect<
  Equal<
    AfterCap,
    {
      board: { "5a": "wK"; "5b": "b+R" };
      hands: { b: NormalizeHand<{ G: 1; S: 1 }>; w: EmptyHand };
      turn: "w";
    }
  >
>;
type AfterDrop = ApplyMove<
  CapPos,
  { kind: "drop"; piece: "G"; to: "4b" }
>;
type _App2 = Expect<
  Equal<
    AfterDrop,
    {
      board: { "5a": "wK"; "5b": "w+S"; "5c": "bR"; "4b": "bG" };
      hands: { b: EmptyHand; w: EmptyHand };
      turn: "w";
    }
  >
>;
// 玉捕獲・自駒捕獲・持ち駒不足・非空マス打ちは never
type _AppErr1 = Expect<
  Equal<ApplyMove<CapPos, { kind: "move"; from: "5c"; to: "5a"; promote: false }>, never>
>;
type _AppErr2 = Expect<
  Equal<ApplyMove<CapPos, { kind: "drop"; piece: "P"; to: "4b" }>, never>
>;
type _AppErr3 = Expect<
  Equal<ApplyMove<CapPos, { kind: "drop"; piece: "G"; to: "5b" }>, never>
>;

// IsImmobileDrop
type _ImmD1 = Expect<IsTrue<IsImmobileDrop<"b", "P", "5a">>>;
type _ImmD2 = Expect<IsTrue<IsImmobileDrop<"b", "L", "1a">>>;
type _ImmD3 = Expect<IsTrue<IsImmobileDrop<"b", "N", "5b">>>;
type _ImmD4 = Expect<IsFalse<IsImmobileDrop<"b", "N", "5c">>>;
type _ImmD5 = Expect<IsFalse<IsImmobileDrop<"b", "G", "5a">>>;
type _ImmD6 = Expect<IsTrue<IsImmobileDrop<"w", "P", "5i">>>;
type _ImmD7 = Expect<IsTrue<IsImmobileDrop<"w", "N", "5h">>>;

// IsDoublePawnDrop (二歩 vs と金 vs 相手の歩)
type PawnFileBoard = { "5e": "bP"; "4e": "b+P"; "3e": "wP" };
type _Nifu1 = Expect<IsTrue<IsDoublePawnDrop<PawnFileBoard, "b", "5d">>>;
type _Nifu2 = Expect<IsFalse<IsDoublePawnDrop<PawnFileBoard, "b", "4d">>>; // と金は二歩にならない
type _Nifu3 = Expect<IsFalse<IsDoublePawnDrop<PawnFileBoard, "b", "3d">>>; // 相手の歩は二歩にならない
type _Nifu4 = Expect<IsTrue<IsDoublePawnDrop<PawnFileBoard, "w", "3f">>>;

// 打ち歩詰め (IsDropPawnMate)
// ケース1: 典型的な打ち歩詰め（5a後手玉、4a/6aに壁、5cに先手金で5bを支え、4b/6bも先手金/飛が支配）
type UchifuzumeBoard = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
  "5c": "bG";
  "4c": "bG";
  "6c": "bG";
};
type _Uchi1 = Expect<IsTrue<IsDropPawnMate<UchifuzumeBoard, "b", "5b">>>;
type UchifuzumePos = CreatePosition<UchifuzumeBoard, { b: { P: 1 } }, "b">;
type _UchiPseudo = Expect<IsTrue<CanPseudoLegalDrop<UchifuzumePos, "P", "5b">>>;
type _UchiLegal = Expect<IsFalse<CanLegalDrop<UchifuzumePos, "P", "5b">>>;

// ケース2: 玉が歩を取れる（支えなし）→ 打ち歩詰めではない
type NotUchiKingCap = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
};
type _Uchi2 = Expect<IsFalse<IsDropPawnMate<NotUchiKingCap, "b", "5b">>>;

// ケース3: 玉以外の駒（6b後手金）が歩を取れる → 打ち歩詰めではない
type NotUchiOtherCap = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
  "6b": "wG";
  "5c": "bG";
  "4c": "bG";
};
type _Uchi3 = Expect<IsFalse<IsDropPawnMate<NotUchiOtherCap, "b", "5b">>>;

// ケース4: 6b後手金は歩に利いているが、7c先手角にピンされて動けない → 打ち歩詰め！
type UchiPinnedDefender = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
  "6b": "wG";
  "7c": "bB";
  "5c": "bG";
  "4c": "bG";
};
type _Uchi4 = Expect<IsTrue<IsDropPawnMate<UchiPinnedDefender, "b", "5b">>>;

// ケース5: 玉の正面以外への歩打ちは王手にならない → 即 false
type _Uchi5 = Expect<IsFalse<IsDropPawnMate<UchifuzumeBoard, "b", "2d">>>;

// ケース6: 占有マスへの IsDropPawnMate 直接呼び出しは false（上書きしない）
type _UchiOccupied = Expect<IsFalse<
  IsDropPawnMate<
    { "5a": "wK"; "4a": "wL"; "6a": "wL"; "5b": "wG"; "5c": "bG"; "4c": "bG"; "6c": "bG" },
    "b",
    "5b"
  >
>>;

// ケース7: 後手側の打ち歩詰め
type WhiteUchifuzume = {
  "5i": "bK";
  "4i": "bL";
  "6i": "bL";
  "5g": "wG";
  "4g": "wG";
  "6g": "wG";
};
type _UchiWhite = Expect<IsTrue<IsDropPawnMate<WhiteUchifuzume, "w", "5h">>>;

// ケース8: 強制成り必須の桂による打ち歩捕獲（5h後手玉、5i先手歩打ち、4g後手桂が5i成で捕獲可能 → 打ち歩詰めではない）
type KnightForcedPromoCap = {
  "5h": "wK";
  "4h": "wL";
  "6h": "wL";
  "4g": "wN";
  "4i": "bG";
  "6i": "bG";
  "5g": "bG";
};
type _UchiKnightCap = Expect<IsFalse<IsDropPawnMate<KnightForcedPromoCap, "b", "5i">>>;

// ケース9: 玉が歩を取ると背後の X-ray 利き（5a先手飛）に入る → 打ち歩詰め！
// 5c は 5a飛の X-ray 利きのみで支えられており、玉が 5c を取ると 5a飛の王手にさらされる
type XrayUchi = {
  "5a": "bR";
  "5b": "wK";
  "4b": "wL";
  "6b": "wL";
  "4c": "wP";
  "6c": "wP";
  "4a": "wP";
  "6a": "bG"; // 5a飛を紐付け
  "7b": "bG"; // 6a金を紐付け
};
type _UchiXray = Expect<IsTrue<IsDropPawnMate<XrayUchi, "b", "5c">>>;

// ケース10: ピン線に沿った捕獲（5e後手飛は5h先手飛に縦ピンされているが5bの歩を縦に取れる → 打ち歩詰めではない）
type PinnedAlongRayCap = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
  "5e": "wR";
  "5h": "bR";
  "4c": "bG";
  "6c": "bG";
};
type _UchiAlongRay = Expect<IsFalse<IsDropPawnMate<PinnedAlongRayCap, "b", "5b">>>;

// レビュー指摘回帰: ApplyMove の省略可能駒・never kind・Union 内部フィールド拒否
type _AppOptTarget = Expect<
  Equal<
    ApplyMove<
      { board: { "5c": "bR"; "5b"?: "wK" }; hands: EmptyHands; turn: "b" },
      { kind: "move"; from: "5c"; to: "5b"; promote: false }
    >,
    never
  >
>;
type _AppNeverKind = Expect<
  Equal<
    ApplyMove<CapPos, { kind: never; from: "5c"; to: "5b"; promote: false }>,
    never
  >
>;
type UnionBoardDropPos = {
  board: { "5a": "wK" } | { "5a": "wK"; "3c": "bP" };
  hands: { b: NormalizeHand<{ P: 1; G: 1 }>; w: EmptyHand };
  turn: "b";
};
type _DropUnionBoard1 = Expect<IsFalse<CanPseudoLegalDrop<UnionBoardDropPos, "G", "3c">>>;
type _DropUnionBoard2 = Expect<IsFalse<CanPseudoLegalDrop<UnionBoardDropPos, "P", "3d">>>;
type UnionHandsDropPos = {
  board: { "5a": "wK" };
  hands:
    | { b: NormalizeHand<{ G: 1 }>; w: EmptyHand }
    | { b: NormalizeHand<{ G: 1 }>; w: NormalizeHand<{ P: 1 }> };
  turn: "b";
};
type _AppUnionHands = Expect<
  Equal<
    ApplyMove<UnionHandsDropPos, { kind: "drop"; piece: "G"; to: "4b" }>,
    never
  >
>;
