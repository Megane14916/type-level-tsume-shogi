import type { Render, RenderAfterMoves } from "../../src/notation/render";
import type {
  ParseTsumeSFEN,
  ResolvePosition,
} from "../../src/notation/sfen";
import type { ApplyMoves } from "../../src/notation/usi";
import type { EmptyHands } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { Solve } from "../../src/search/solve";
import type {
  Equal,
  Expect,
  ExpectExtends,
  IsNonNever,
  IsTrue,
} from "../helpers";

// ============================================================
// P1-1: Solve と盤面表示・手順適用の局面解釈の一致
// ============================================================

// 1. 玉方の合駒（金打ち G*5b）を含む手順を fillDefenderHand: true で再生・表示できること
type InterposeSFEN = "3lkl3/3p1p3/9/9/5R3/9/9/9/9 b - 1";

// 残り駒補完ありでは 4e5e → G*5b が合法手として適用・表示できる
type InterposeAfterGoldPos = ApplyMoves<
  InterposeSFEN,
  ["4e5e", "G*5b"],
  { fillDefenderHand: true }
>;
type _P1_1_GoldInterposeBoard = Expect<
  Equal<
    InterposeAfterGoldPos extends { board: { "5e": infer R; "5b": infer G }; turn: infer T }
      ? [R, G, T]
      : never,
    ["bR", "wG", "b"]
  >
>;
type InterposeAfterGoldRender = RenderAfterMoves<
  InterposeSFEN,
  ["4e5e", "G*5b"],
  { fillDefenderHand: true }
>;
type _P1_1_GoldInterposeNotNever = Expect<IsTrue<
  IsNonNever<InterposeAfterGoldRender>
>>;
type _P1_1_GoldInterposeRendered = Expect<
  Equal<
    InterposeAfterGoldRender,
    `    9 8 7 6 5 4 3 2 1\n一  ・ ・ ・ v香 v玉 v香 ・ ・ ・\n二  ・ ・ ・ v歩 v金 v歩 ・ ・ ・\n三  ・ ・ ・ ・ ・ ・ ・ ・ ・\n四  ・ ・ ・ ・ ・ ・ ・ ・ ・\n五  ・ ・ ・ ・ 飛 ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n先手持駒：なし\n後手持駒：飛 角2 金3 銀4 桂4 香2 歩16\n手番：先手`
  >
>;

// 残り駒補完なし（デフォルト）では玉方に金がないため G*5b は拒否される
type _P1_1_NoFillRejectsDrop = Expect<
  Equal<RenderAfterMoves<InterposeSFEN, ["4e5e", "G*5b"]>, never>
>;
type _P1_1_ExplicitNoFillRejectsDrop = Expect<
  Equal<
    RenderAfterMoves<
      InterposeSFEN,
      ["4e5e", "G*5b"],
      { fillDefenderHand: false }
    >,
    never
  >
>;
// 一方、fillDefenderHand: false で Solve した1手詰手順 ["4e5e"] は同じオプションで完全再生できる
type AnsNoFill = Solve<InterposeSFEN, { maxDepth: 1; fillDefenderHand: false }>;
type _P1_1_NoFillReplay = Expect<
  Equal<
    ApplyMoves<
      InterposeSFEN,
      AnsNoFill extends { solution: infer S extends readonly string[] } ? S : never,
      { fillDefenderHand: false }
    > extends { board: { "5e": infer P }; turn: infer T }
      ? [P, T]
      : never,
    ["bR", "w"]
  >
>;

// 2. ResolvePosition と ParseTsumeSFEN の完全一致（先手攻め・後手攻め・Position入力）
type Mate1SFEN = "4k4/9/5B3/9/9/9/9/9/9 b G 1";
type _P1_1_ResolveEqTsume = Expect<
  Equal<
    ResolvePosition<Mate1SFEN, { fillDefenderHand: true }>,
    ParseTsumeSFEN<Mate1SFEN>
  >
>;
// Render<SFEN>（デフォルト）は通常将棋として補完せず、fillDefenderHand: true のみ補完表示する
type _P1_1_RenderDefaultNoFill = Expect<IsTrue<
  ExpectExtends<Render<Mate1SFEN>, `${string}\n持ち駒：金\n手番：先手`>
>>;
type _P1_1_RenderFilled = Expect<IsTrue<
  ExpectExtends<
    Render<Mate1SFEN, { fillDefenderHand: true }>,
    `${string}\n先手持駒：金\n後手持駒：飛2 角 金3 銀4 桂4 香4 歩18\n手番：先手`
  >
>>;
// Position 入力でも fillDefenderHand: true で同一補完表示・手順再生ができる
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _P1_1_PosRenderFilled = Expect<
  Equal<
    Render<Mate1Pos, { fillDefenderHand: true }>,
    Render<Mate1SFEN, { fillDefenderHand: true }>
  >
>;

// 3. 後手攻め詰将棋（玉方＝先手）での残り駒補完・表示・合駒再生
type WhiteInterposeSFEN = "9/9/9/9/5r3/9/9/3P1P3/3LKL3 w - 1";
type _P1_1_WhiteFillRender = Expect<IsTrue<
  ExpectExtends<
    Render<WhiteInterposeSFEN, { fillDefenderHand: true }>,
    `${string}\n持ち駒：飛 角2 金4 銀4 桂4 香2 歩16\n手番：後手`
  >
>>;
type _P1_1_WhiteFillReplay = Expect<
  Equal<
    ApplyMoves<
      WhiteInterposeSFEN,
      ["4e5e", "G*5h"],
      { fillDefenderHand: true }
    > extends { board: { "5e": infer R; "5h": infer G }; turn: infer T }
      ? [R, G, T]
      : never,
    ["wR", "bG", "w"]
  >
>;
type WhiteMate1SFEN = "9/9/9/9/9/9/5b3/9/4K4 w g 1";
type _P1_1_WhiteMate1Filled = Expect<IsTrue<
  ExpectExtends<
    RenderAfterMoves<WhiteMate1SFEN, ["G*5h"], { fillDefenderHand: true }>,
    `${string}\n持ち駒：飛2 角 金3 銀4 桂4 香4 歩18\n手番：先手`
  >
>>;

// 4. ResolvePosition の不正オプション拒否
type _P1_1_BadOpt1 = Expect<
  Equal<
    ResolvePosition<Mate1SFEN, { fillDefenderHand: boolean }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _P1_1_BadOpt2 = Expect<
  Equal<
    ResolvePosition<Mate1SFEN, { mode: "tsume" | "standard" }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
type _P1_1_BadOpt3 = Expect<
  Equal<
    Render<Mate1SFEN, { fillDefenderHand: never }>,
    never
  >
>;

// ============================================================
// P1-2: ApplyMoves / RenderAfterMoves の反則手拒否（全12種）
// ============================================================

// 1. 駒の移動規則に違反する手（歩2マス前進・金の斜め後ろ移動、USI & Move 双方）
type PawnPos = CreatePosition<{ "5a": "wK"; "7g": "bP"; "5e": "bG" }>;
type _Illegal_Pawn2USI = Expect<Equal<ApplyMoves<PawnPos, ["7g7e"]>, never>>;
type _Illegal_Pawn2Move = Expect<
  Equal<
    ApplyMoves<PawnPos, [{ kind: "move"; from: "7g"; to: "7e"; promote: false }]>,
    never
  >
>;
type _Illegal_Pawn2Render = Expect<
  Equal<RenderAfterMoves<PawnPos, ["7g7e"]>, never>
>;
type _Illegal_GoldDiagBack = Expect<
  Equal<ApplyMoves<PawnPos, ["5e4f"]>, never>
>;

// 2. 飛車・角・香車が途中の駒を飛び越える手
type SliderJumpPos = CreatePosition<{
  "5a": "wK";
  "2h": "bR";
  "2f": "bP";
  "8h": "bB";
  "6f": "wP";
  "1i": "bL";
  "1g": "bP";
}>;
type _Illegal_RookJump = Expect<
  Equal<ApplyMoves<SliderJumpPos, ["2h2d"]>, never>
>;
type _Illegal_BishopJump = Expect<
  Equal<ApplyMoves<SliderJumpPos, ["8h5e"]>, never>
>;
type _Illegal_LanceJump = Expect<
  Equal<ApplyMoves<SliderJumpPos, ["1i1e"]>, never>
>;

// 3. 不正な成り（敵陣外での成り・金の成り・成駒の再成り）
type PromoPos = CreatePosition<{
  "5a": "wK";
  "7g": "bP";
  "4c": "bG";
  "3c": "b+S";
}>;
type _Illegal_PromoOutsideZone = Expect<
  Equal<ApplyMoves<PromoPos, ["7g7f+"]>, never>
>;
type _Illegal_PromoGold = Expect<
  Equal<ApplyMoves<PromoPos, ["4c4b+"]>, never>
>;
type _Illegal_RePromote = Expect<
  Equal<ApplyMoves<PromoPos, ["3c3b+"]>, never>
>;

// 4. 強制成りが必要な局面での不成（1段目歩・1段目香・1-2段目桂）
type ForcedPromoPos = CreatePosition<{
  "5a": "wK";
  "7b": "bP";
  "1b": "bL";
  "2d": "bN";
}>;
type _Illegal_UnpromotedPawnRank1 = Expect<
  Equal<ApplyMoves<ForcedPromoPos, ["7b7a"]>, never>
>;
type _Illegal_UnpromotedLanceRank1 = Expect<
  Equal<ApplyMoves<ForcedPromoPos, ["1b1a"]>, never>
>;
type _Illegal_UnpromotedKnightRank2 = Expect<
  Equal<ApplyMoves<ForcedPromoPos, ["2d3b"]>, never>
>;
// 成りなら合法！
type _Legal_PromotedPawnRank1 = Expect<
  Equal<
    ApplyMoves<ForcedPromoPos, ["7b7a+"]> extends { board: { "7a": infer P } }
      ? P
      : never,
    "b+P"
  >
>;

// 5. 二歩（USI & 構造化 Move）
type NifuPos = CreatePosition<{ "5a": "wK"; "7g": "bP" }, { b: { P: 1 } }>;
type _Illegal_NifuUSI = Expect<Equal<ApplyMoves<NifuPos, ["P*7f"]>, never>>;
type _Illegal_NifuMove = Expect<
  Equal<ApplyMoves<NifuPos, [{ kind: "drop"; piece: "P"; to: "7f" }]>, never>
>;

// 6. 打ち歩詰め（USI & 構造化 Move）
type DropPawnMatePos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4c": "bB"; "5c": "bG" },
  { b: { P: 1 } }
>;
type _Illegal_DropPawnMateUSI = Expect<
  Equal<ApplyMoves<DropPawnMatePos, ["P*5b"]>, never>
>;
type _Illegal_DropPawnMateMove = Expect<
  Equal<
    ApplyMoves<DropPawnMatePos, [{ kind: "drop"; piece: "P"; to: "5b" }]>,
    never
  >
>;

// 7. 行き所のない駒の駒打ち（先手・後手）
type ImmobileDropPos = CreatePosition<
  { "5a": "wK"; "5i": "bK" },
  { b: { P: 1; L: 1; N: 1 }; w: { P: 1; L: 1; N: 1 } }
>;
type _Illegal_DropPawnRank1 = Expect<
  Equal<ApplyMoves<ImmobileDropPos, ["P*3a"]>, never>
>;
type _Illegal_DropLanceRank1 = Expect<
  Equal<ApplyMoves<ImmobileDropPos, ["L*3a"]>, never>
>;
type _Illegal_DropKnightRank2 = Expect<
  Equal<ApplyMoves<ImmobileDropPos, ["N*3b"]>, never>
>;
type WhiteImmobileDropPos = CreatePosition<
  { "5a": "wK"; "5i": "bK" },
  { w: { P: 1; N: 1 } },
  "w"
>;
type _Illegal_WhiteDropPawnRank9 = Expect<
  Equal<ApplyMoves<WhiteImmobileDropPos, ["P*3i"]>, never>
>;
type _Illegal_WhiteDropKnightRank8 = Expect<
  Equal<ApplyMoves<WhiteImmobileDropPos, ["N*3h"]>, never>
>;

// 8. 自玉を王手にさらす手（自殺手・ピン駒移動）
type PinAndSuicidePos = CreatePosition<{
  "5a": "wK";
  "5i": "bK";
  "5h": "bG";
  "5e": "wR";
  "4e": "wR";
}>;
// 5h の金は 5e の後手飛にピンされているため横に動かせない
type _Illegal_PinnedMove = Expect<
  Equal<ApplyMoves<PinAndSuicidePos, ["5h6h"]>, never>
>;
// 5i の先手玉が 4e の後手飛の利きに入る 5i4i も自殺手で反則
type _Illegal_KingSuicide = Expect<
  Equal<ApplyMoves<PinAndSuicidePos, ["5i4i"]>, never>
>;

// 9. 王手を放置する手
type InCheckPos = CreatePosition<{
  "5a": "wK";
  "5i": "bK";
  "5e": "wR";
  "7g": "bP";
}>;
type _Illegal_IgnoreCheck = Expect<
  Equal<ApplyMoves<InCheckPos, ["7g7f"]>, never>
>;

// 10. 自駒の捕獲
type OwnCapturePos = CreatePosition<{ "5a": "wK"; "7g": "bP"; "7f": "bG" }>;
type _Illegal_OwnCapture = Expect<
  Equal<ApplyMoves<OwnCapturePos, ["7g7f"]>, never>
>;

// 11. 玉の捕獲
type KingCapturePos = CreatePosition<{ "5a": "wK"; "5b": "bG" }>;
type _Illegal_KingCapture = Expect<
  Equal<ApplyMoves<KingCapturePos, ["5b5a"]>, never>
>;

// 12. 所持していない駒の駒打ち
type NoHandPos = CreatePosition<{ "5a": "wK"; "5i": "bK" }>;
type _Illegal_UnownedDrop = Expect<
  Equal<ApplyMoves<NoHandPos, ["G*5b"]>, never>
>;

// 13. 手順途中に反則手がある場合（1手目合法 → 2手目反則）
type MidIllegalPos = CreatePosition<{
  "5a": "wK";
  "5i": "bK";
  "7g": "bP";
  "3c": "wP";
}>;
type _Illegal_MidSequence = Expect<
  Equal<ApplyMoves<MidIllegalPos, ["7g7f", "3c3e"]>, never>
>;
type _Illegal_MidRender = Expect<
  Equal<RenderAfterMoves<MidIllegalPos, ["7g7f", "3c3e"]>, never>
>;

// 14. 不正な開始局面（同側2玉・駒上限超過・二歩・行き所のない駒・モード制約違反）
type TwoWhiteKings = CreatePosition<{ "5a": "wK"; "4a": "wK"; "7g": "bP" }>;
type _Illegal_Start_TwoKings = Expect<
  Equal<ApplyMoves<TwoWhiteKings, []>, never>
>;
type StartNifu = CreatePosition<{ "5a": "wK"; "7g": "bP"; "7f": "bP" }>;
type _Illegal_Start_Nifu = Expect<Equal<ApplyMoves<StartNifu, []>, never>>;
type StartImmobile = CreatePosition<{ "5a": "wK"; "7a": "bP" }>;
type _Illegal_Start_Immobile = Expect<
  Equal<ApplyMoves<StartImmobile, []>, never>
>;
type StartHugeHand = CreatePosition<{ "5a": "wK" }, { b: { P: 100000 } }>;
type _Illegal_Start_HugeHand = Expect<
  Equal<ApplyMoves<StartHugeHand, []>, never>
>;
// mode: "standard" は片玉を拒否、mode: "tsume" は玉方玉不在を拒否
type _Illegal_Start_StandardSingleKing = Expect<
  Equal<ApplyMoves<PawnPos, ["7g7f"], { mode: "standard" }>, never>
>;
type _Illegal_Start_TsumeMissingDefKing = Expect<
  Equal<
    ApplyMoves<
      CreatePosition<{ "5i": "bK"; "7g": "bP" }>,
      ["7g7f"],
      { mode: "tsume" }
    >,
    never
  >
>;

// 15. 通常将棋の非王手合法手・片玉・双玉すべて正常に適用できること（連続王手制約と区別）
type StandardPos = CreatePosition<{
  "5a": "wK";
  "5i": "bK";
  "7g": "bP";
  "3c": "wP";
}>;
type StandardAfter2 = ApplyMoves<
  StandardPos,
  ["7g7f", "3c3d"],
  { mode: "standard" }
>;
type _Legal_StandardNotNever = Expect<IsTrue<IsNonNever<StandardAfter2>>>;
type _Legal_StandardNonCheck = Expect<
  Equal<
    StandardAfter2,
    CreatePosition<{ "5a": "wK"; "5i": "bK"; "7f": "bP"; "3d": "wP" }, {}, "b">
  >
>;
type _Legal_SingleKingNonCheck = Expect<
  Equal<
    ApplyMoves<PawnPos, ["7g7f"]> extends { board: { "7f": infer P } } ? P : never,
    "bP"
  >
>;
type _Legal_DualKingCheck = Expect<
  Equal<
    ApplyMoves<
      CreatePosition<{ "5a": "wK"; "5i": "bK"; "4c": "bB" }, { b: { G: 1 } }>,
      ["G*5b"]
    > extends { board: { "5b": infer P }; hands: EmptyHands; turn: "w" }
      ? P
      : never,
    "bG"
  >
>;

// ============================================================
// P2-2: 通常将棋モード（mode: "standard"）における開始局面の対局合法性検証
// ============================================================

// 16. 双方の玉が隣接している局面（先手番・後手番・SFEN・Position・空手順）を拒否
type AdjKingsBlack = CreatePosition<{ "5e": "bK"; "5d": "wK" }, {}, "b">;
type AdjKingsWhite = CreatePosition<{ "5e": "bK"; "5d": "wK" }, {}, "w">;
type AdjKingsBlackSFEN = "9/9/9/4k4/4K4/9/9/9/9 b - 1";
type AdjKingsWhiteSFEN = "9/9/9/4k4/4K4/9/9/9/9 w - 1";

type _Std_AdjKings_Pos_Move = Expect<
  Equal<ApplyMoves<AdjKingsBlack, ["5e5f"], { mode: "standard" }>, never>
>;
type _Std_AdjKings_Pos_Empty = Expect<
  Equal<ApplyMoves<AdjKingsBlack, [], { mode: "standard" }>, never>
>;
type _Std_AdjKings_White_Empty = Expect<
  Equal<ApplyMoves<AdjKingsWhite, [], { mode: "standard" }>, never>
>;
type _Std_AdjKings_SFEN_Move = Expect<
  Equal<ApplyMoves<AdjKingsBlackSFEN, ["5e5f"], { mode: "standard" }>, never>
>;
type _Std_AdjKings_SFEN_White = Expect<
  Equal<ApplyMoves<AdjKingsWhiteSFEN, ["5d5c"], { mode: "standard" }>, never>
>;
type _Std_AdjKings_Resolve = Expect<
  Equal<
    ResolvePosition<AdjKingsBlackSFEN, { mode: "standard" }>,
    { status: "invalid-position"; reason: "invalid-position" }
  >
>;
// 任意局面表示用の Render（mode 未指定）は隣接玉でも表示可能（無条件に対局合法性を強制しない）
type _Std_AdjKings_RawRenderAllowed = Expect<IsTrue<
  IsNonNever<Render<AdjKingsBlackSFEN>>
>>;

// 17. 手番ではない側（非手番側）の玉が王手を受けている局面を拒否（先手番・後手番・SFEN・Position）
type OppInCheckBlackPos = CreatePosition<
  { "5a": "wK"; "5b": "bG"; "5i": "bK" },
  {},
  "b"
>;
type OppInCheckBlackSFEN = "4k4/4G4/9/9/9/9/9/9/4K4 b - 1";
type OppInCheckWhitePos = CreatePosition<
  { "5a": "wK"; "5h": "wG"; "5i": "bK" },
  {},
  "w"
>;
type OppInCheckWhiteSFEN = "4k4/9/9/9/9/9/9/4g4/4K4 w - 1";

type _Std_OppCheck_B_Pos = Expect<
  Equal<ApplyMoves<OppInCheckBlackPos, [], { mode: "standard" }>, never>
>;
type _Std_OppCheck_B_SFEN = Expect<
  Equal<ApplyMoves<OppInCheckBlackSFEN, [], { mode: "standard" }>, never>
>;
type _Std_OppCheck_W_Pos = Expect<
  Equal<ApplyMoves<OppInCheckWhitePos, [], { mode: "standard" }>, never>
>;
type _Std_OppCheck_W_SFEN = Expect<
  Equal<ApplyMoves<OppInCheckWhiteSFEN, [], { mode: "standard" }>, never>
>;
type _Std_OppCheck_ResolveEq = Expect<
  Equal<
    ResolvePosition<OppInCheckBlackPos, { mode: "standard" }>,
    ResolvePosition<OppInCheckBlackSFEN, { mode: "standard" }>
  >
>;

// 18. 双方の玉が同時に王手を受けている局面を拒否
type BothInCheckPos = CreatePosition<
  { "5a": "wK"; "5b": "bG"; "5h": "wG"; "5i": "bK" },
  {},
  "b"
>;
type _Std_BothCheck_Pos = Expect<
  Equal<ApplyMoves<BothInCheckPos, [], { mode: "standard" }>, never>
>;
type _Std_BothCheck_SFEN = Expect<
  Equal<
    ApplyMoves<"4k4/4G4/9/9/9/9/9/4g4/4K4 b - 1", [], { mode: "standard" }>,
    never
  >
>;

// 19. 手番側の玉のみが王手を受けている正常局面は許容（先手番・後手番・SFEN・Position）
type TurnOnlyInCheckBlackPos = CreatePosition<
  { "5a": "wK"; "5e": "wR"; "5i": "bK" },
  {},
  "b"
>;
type TurnOnlyInCheckBlackSFEN = "4k4/9/9/9/4r4/9/9/9/4K4 b - 1";
type TurnOnlyInCheckWhiteSFEN = "4k4/9/9/9/4R4/9/9/9/4K4 w - 1";

type _Std_TurnCheck_B_Empty = Expect<
  Equal<
    ApplyMoves<TurnOnlyInCheckBlackPos, [], { mode: "standard" }>,
    TurnOnlyInCheckBlackPos
  >
>;
type _Std_TurnCheck_B_Escape = Expect<
  Equal<
    ApplyMoves<TurnOnlyInCheckBlackSFEN, ["5i4i"], { mode: "standard" }>,
    CreatePosition<{ "5a": "wK"; "5e": "wR"; "4i": "bK" }, {}, "w">
  >
>;
type _Std_TurnCheck_W_Escape = Expect<
  Equal<
    ApplyMoves<TurnOnlyInCheckWhiteSFEN, ["5a4a"], { mode: "standard" }>,
    CreatePosition<{ "4a": "wK"; "5e": "bR"; "5i": "bK" }, {}, "b">
  >
>;
