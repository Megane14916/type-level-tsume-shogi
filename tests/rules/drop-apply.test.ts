import type { EmptyHand, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { ApplyMove } from "../../src/rules/apply";
import type {
  CanLegalDrop,
  CanPseudoLegalDrop,
  IsDoublePawnDrop,
  IsDropPawnMate,
  IsImmobileDrop,
} from "../../src/rules/drop";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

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
type _ImmD1 = ExpectTrue<IsImmobileDrop<"b", "P", "5a">>;
type _ImmD2 = ExpectTrue<IsImmobileDrop<"b", "L", "1a">>;
type _ImmD3 = ExpectTrue<IsImmobileDrop<"b", "N", "5b">>;
type _ImmD4 = ExpectFalse<IsImmobileDrop<"b", "N", "5c">>;
type _ImmD5 = ExpectFalse<IsImmobileDrop<"b", "G", "5a">>;
type _ImmD6 = ExpectTrue<IsImmobileDrop<"w", "P", "5i">>;
type _ImmD7 = ExpectTrue<IsImmobileDrop<"w", "N", "5h">>;

// IsDoublePawnDrop (二歩 vs と金 vs 相手の歩)
type PawnFileBoard = { "5e": "bP"; "4e": "b+P"; "3e": "wP" };
type _Nifu1 = ExpectTrue<IsDoublePawnDrop<PawnFileBoard, "b", "5d">>;
type _Nifu2 = ExpectFalse<IsDoublePawnDrop<PawnFileBoard, "b", "4d">>; // と金は二歩にならない
type _Nifu3 = ExpectFalse<IsDoublePawnDrop<PawnFileBoard, "b", "3d">>; // 相手の歩は二歩にならない
type _Nifu4 = ExpectTrue<IsDoublePawnDrop<PawnFileBoard, "w", "3f">>;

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
type _Uchi1 = ExpectTrue<IsDropPawnMate<UchifuzumeBoard, "b", "5b">>;
type UchifuzumePos = CreatePosition<UchifuzumeBoard, { b: { P: 1 } }, "b">;
type _UchiPseudo = ExpectTrue<CanPseudoLegalDrop<UchifuzumePos, "P", "5b">>;
type _UchiLegal = ExpectFalse<CanLegalDrop<UchifuzumePos, "P", "5b">>;

// ケース2: 玉が歩を取れる（支えなし）→ 打ち歩詰めではない
type NotUchiKingCap = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
};
type _Uchi2 = ExpectFalse<IsDropPawnMate<NotUchiKingCap, "b", "5b">>;

// ケース3: 玉以外の駒（6b後手金）が歩を取れる → 打ち歩詰めではない
type NotUchiOtherCap = {
  "5a": "wK";
  "4a": "wL";
  "6a": "wL";
  "6b": "wG";
  "5c": "bG";
  "4c": "bG";
};
type _Uchi3 = ExpectFalse<IsDropPawnMate<NotUchiOtherCap, "b", "5b">>;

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
type _Uchi4 = ExpectTrue<IsDropPawnMate<UchiPinnedDefender, "b", "5b">>;

// ケース5: 玉の正面以外への歩打ちは王手にならない → 即 false
type _Uchi5 = ExpectFalse<IsDropPawnMate<UchifuzumeBoard, "b", "2d">>;
