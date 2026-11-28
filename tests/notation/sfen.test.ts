import type {
  ParseSFEN,
  ParseSFENResult,
  ParseTsumeSFEN,
} from "../../src/notation/sfen";
import type { EmptyHand, NormalizeHand } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { Equal, Expect } from "../helpers";

// 1. 代表1手詰 SFEN の通常解析（docs/plan.md Section 13）
type Mate1SFEN = "4k4/9/5B3/9/9/9/9/9/9 b G 1";
type ParsedMate1 = ParseSFEN<Mate1SFEN>;
type ExpectedMate1 = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _SFEN_Mate1 = Expect<Equal<ParsedMate1, ExpectedMate1>>;

// ParseSFENResult で手数情報も取得できること
type _SFEN_Result = Expect<
  Equal<
    ParseSFENResult<Mate1SFEN>,
    {
      ok: true;
      position: ExpectedMate1;
      moveNumber: "1";
    }
  >
>;

// 2. 成駒・後手番・双方複数枚持ち駒・空盤面の解析
type ComplexSFEN = "+R7+p/9/9/9/4k4/9/9/9/+b7K w 2R18P3g2n 42";
type _SFEN_Complex = Expect<
  Equal<
    ParseSFENResult<ComplexSFEN>,
    {
      ok: true;
      position: CreatePosition<
        {
          "9a": "b+R";
          "1a": "w+P";
          "5e": "wK";
          "9i": "w+B";
          "1i": "bK";
        },
        {
          b: { R: 2; P: 18 };
          w: { G: 3; N: 2 };
        },
        "w"
      >;
      moveNumber: "42";
    }
  >
>;

// 持ち駒なし "-" の解析
type EmptyHandsSFEN = "4k4/9/9/9/9/9/9/9/4K4 b - 1";
type _SFEN_EmptyHands = Expect<
  Equal<
    ParseSFEN<EmptyHandsSFEN>,
    CreatePosition<{ "5a": "wK"; "5i": "bK" }, {}, "b">
  >
>;

// 3. ParseTsumeSFEN: 詰将棋用の妥当性検証と玉方残り駒補完
type TsumeMate1 = ParseTsumeSFEN<Mate1SFEN>;
type _Tsume_Hand = Expect<
  Equal<
    TsumeMate1 extends { hands: { w: infer W } } ? W : never,
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;
type _Tsume_AttackerHand = Expect<
  Equal<
    TsumeMate1 extends { hands: { b: infer B } } ? B : never,
    NormalizeHand<{ G: 1 }>
  >
>;

// 後手攻め SFEN の詰将棋補完（玉方は先手）
type WhiteAttackSFEN = "9/9/9/9/9/9/5b3/9/4K4 w g 1";
type TsumeWhiteAttack = ParseTsumeSFEN<WhiteAttackSFEN>;
type _Tsume_WhiteAttack_BHand = Expect<
  Equal<
    TsumeWhiteAttack extends { hands: { b: infer B } } ? B : never,
    { P: 18; L: 4; N: 4; S: 4; G: 3; B: 1; R: 2 }
  >
>;
type _Tsume_WhiteAttack_WHand = Expect<
  Equal<
    TsumeWhiteAttack extends { hands: { w: infer W } } ? W : never,
    NormalizeHand<{ G: 1 }>
  >
>;

// 4. 不正な SFEN → invalid-position（各種エラー理由の網羅）
// フィールド数不足・過剰・前後空白・連続空白
type _Err_Fmt1 = Expect<
  Equal<
    ParseSFEN<"4k4/9/5B3/9/9/9/9/9/9 b G">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_Fmt2 = Expect<
  Equal<
    ParseSFEN<"4k4/9/5B3/9/9/9/9/9/9 b G 1 extra">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_Fmt3 = Expect<
  Equal<
    ParseSFEN<" 4k4/9/5B3/9/9/9/9/9/9 b G 1">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_Fmt4 = Expect<
  Equal<
    ParseSFEN<"4k4/9/5B3/9/9/9/9/9/9 b G 1 ">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;

// 盤面不正（8段・10段・段幅不一致・連続数字・不正駒文字・成れない駒+K/+G・末尾+）
type _Err_Board_8Ranks = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_10Ranks = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_Sum8 = Expect<
  Equal<
    ParseSFEN<"4k3/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_Sum10 = Expect<
  Equal<
    ParseSFEN<"4k5/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_ConsecDigit = Expect<
  Equal<
    ParseSFEN<"45/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_BadPiece = Expect<
  Equal<
    ParseSFEN<"4x4/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_PromotedKing = Expect<
  Equal<
    ParseSFEN<"4+k4/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_PromotedGold = Expect<
  Equal<
    ParseSFEN<"4+G4/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;
type _Err_Board_DanglingPlus = Expect<
  Equal<
    ParseSFEN<"8+/9/9/9/9/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-board" }
  >
>;

// 手番不正
type _Err_Turn = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 x - 1">,
    { status: "invalid-position"; reason: "invalid-sfen-turn" }
  >
>;

// 持ち駒不正（1G / 0G / 02G / 19P / K / +P / 重複GG / 末尾数字）
type _Err_Hand_One = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b 1G 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_Zero = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b 0G 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_LeadingZero = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b 02G 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_TooMany = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b 19P 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_King = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b K 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_Promoted = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b +P 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_Duplicate = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b GG 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_Hand_TrailingNum = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b G2 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;

// 手数不正（0 / 01 / 非数字）
type _Err_Move_Zero = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b - 0">,
    { status: "invalid-position"; reason: "invalid-sfen-move-number" }
  >
>;
type _Err_Move_LeadingZero = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b - 01">,
    { status: "invalid-position"; reason: "invalid-sfen-move-number" }
  >
>;
type _Err_Move_Alpha = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b - 1a">,
    { status: "invalid-position"; reason: "invalid-sfen-move-number" }
  >
>;

// ParseTsumeSFEN での盤面ルール違反（玉不在・駒数超過・二歩）
type _Err_Tsume_NoKing = Expect<
  Equal<
    ParseTsumeSFEN<"9/9/5B3/9/9/9/9/9/9 b G 1">,
    { status: "invalid-position"; reason: "missing-king" }
  >
>;
type _Err_Tsume_Limit = Expect<
  Equal<
    ParseTsumeSFEN<"4k4/9/9/9/9/9/9/9/9 b 5G 1">,
    { status: "invalid-position"; reason: "piece-limit-exceeded" }
  >
>;
type _Err_Tsume_Nifu = Expect<
  Equal<
    ParseTsumeSFEN<"4k4/9/9/4P4/4P4/9/9/9/9 b - 1">,
    { status: "invalid-position"; reason: "double-pawn" }
  >
>;

// 広い string / Union / never はすべて invalid-position
type _Err_WideString = Expect<
  Equal<
    ParseSFEN<string>,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_UnionSFEN = Expect<
  Equal<
    ParseSFEN<Mate1SFEN | EmptyHandsSFEN>,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_NeverSFEN = Expect<
  Equal<
    ParseSFEN<never>,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _Err_EmptyHandCheck = Expect<
  Equal<
    ParseSFEN<EmptyHandsSFEN> extends { hands: { b: infer B } } ? B : never,
    EmptyHand
  >
>;

// 5. 追加境界・回帰テスト（連続空白・空盤面・枚数付き重複持ち駒・テンプレートリテラル型）
type _Err_Fmt_DoubleSpace = Expect<
  Equal<
    ParseSFEN<"4k4/9/5B3/9/9/9/9/9/9  b G 1">,
    { status: "invalid-position"; reason: "invalid-sfen-format" }
  >
>;
type _SFEN_EmptyBoard = Expect<
  Equal<
    ParseSFEN<"9/9/9/9/9/9/9/9/9 b - 1">,
    CreatePosition<{}, {}, "b">
  >
>;
type _Err_Hand_CountedDuplicate = Expect<
  Equal<
    ParseSFEN<"4k4/9/9/9/9/9/9/9/9 b 2P3P 1">,
    { status: "invalid-position"; reason: "invalid-sfen-hand" }
  >
>;
type _Err_TemplateBoard = Expect<
  Equal<
    ParseSFEN<`${string} b - 1`> extends { status: infer S } ? S : never,
    "invalid-position"
  >
>;
type _Err_TemplateMove = Expect<
  Equal<
    ParseSFEN<`4k4/9/5B3/9/9/9/9/9/9 b - ${number}`> extends {
      status: infer S;
    }
      ? S
      : never,
    "invalid-position"
  >
>;
type _Err_TemplateHand = Expect<
  Equal<
    ParseSFEN<`4k4/9/5B3/9/9/9/9/9/9 b G${string} 1`> extends {
      status: infer S;
    }
      ? S
      : never,
    "invalid-position"
  >
>;
