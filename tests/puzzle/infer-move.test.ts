import type { Equal, Expect, IsFalse } from "../helpers";
import type { InferMove, InferMoveOutcome, ParseDiagram } from "../../src/puzzle";

type BaseDiagram = `
     ９  ８  ７  ６  ５  ４  ３  ２  １
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  銀 v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・

 持駒：金
`;

// 1. 駒打ち（G*5b）
type AfterDropGold = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  銀 v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInferDrop = Expect<Equal<InferMove<BaseDiagram, AfterDropGold>, "G*5b">>;

// 2. 通常の移動（不成：5c5b）
type AfterSilverUnpromoted = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  銀  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・ v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInferNormalMove = Expect<
  Equal<InferMove<BaseDiagram, AfterSilverUnpromoted>, "5c5b">
>;

// 3. 成り（5c5b+）
type AfterSilverPromoted = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  全  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・ v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInferPromote = Expect<
  Equal<InferMove<BaseDiagram, AfterSilverPromoted>, "5c5b+">
>;

// 4. 捕獲（5c4b の前に 4c の歩を銀が取るのは動けないので、5d5c は無理、5c4b でなく 4c に後手歩がいるので 5b に移動して捕獲する例）
type CaptureBefore = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・ v歩  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：なし
`;
type CaptureAfter = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type CaptureRes = InferMoveOutcome<CaptureBefore, CaptureAfter>;
type _TestInferCapture = Expect<
  Equal<CaptureRes extends { ok: true; usi: infer U } ? U : never, "5c5b">
>;
// 捕獲した歩が先手の持ち駒に増えていること
type _TestCaptureAddsHand = Expect<
  Equal<
    CaptureRes extends { ok: true; nextPosition: { hands: { b: { P: infer C } } } }
      ? C
      : never,
    1
  >
>;

// 5. 玉の移動・後手の指し手（5a4a）
type WhiteKingBefore = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   玉  ・  ・  ・  ・  ・  ・  ・  ・
 先手持駒：なし
 後手持駒：なし
 手番：後手
`;
type WhiteKingAfter = `
 一   ・  ・  ・  ・  ・ v玉  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  金  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   玉  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInferWhiteKing = Expect<
  Equal<InferMove<WhiteKingBefore, WhiteKingAfter>, "5a4a">
>;

// 6. 不正遷移の検出
// 6-a. 変化なし
type _TestNoChange = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, BaseDiagram> extends { ok: false; reason: infer R }
      ? R
      : never,
    "no-change"
  >
>;

// 6-b. 複数マスの同時変更
type TwoDrops = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  金  金  ・  ・  ・  ・
 三   ・  ・  ・  ・  銀 v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestMultipleChanges = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, TwoDrops> extends { ok: false; reason: infer R }
      ? R
      : never,
    "multiple-changes"
  >
>;

// 6-c. 持ち駒不足（持っていない銀を打つ）
type MissingHandDrop = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  銀  ・  ・  ・  ・
 三   ・  ・  ・  ・  銀 v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestMissingHand = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, MissingHandDrop> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "missing-hand-piece"
  >
>;

// 6-d. 駒の動きとして不正な移動（銀が5三から2二へワープ）
type IllegalWarp = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  銀  ・
 三   ・  ・  ・  ・  ・ v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestIllegalWarp = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, IllegalWarp> extends { ok: false; reason: infer R }
      ? R
      : never,
    "illegal-piece-movement"
  >
>;

// 6-e. 相手の駒を動かした
type MoveOpponentPiece = `
 一   ・  ・  ・  ・  ・ v玉  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  銀 v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestWrongSide = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, MoveOpponentPiece> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "wrong-side-move"
  >
>;

// 6-f. 駒種の不正変更（銀が飛に化けた）
type MutatePieceKind = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  飛  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・ v歩  ・  ・  ・
 四   ・  ・  ・  ・  歩  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInvalidPieceChange = Expect<
  Equal<
    InferMoveOutcome<BaseDiagram, MutatePieceKind> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "invalid-piece-change"
  >
>;

// 6-g. 非合法成り・行き所のない駒打ち・成駒打ち・王手放置・自玉王手
type IllegalPromotePos = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  銀  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
 持駒：歩
`;
type IllegalPromoteAfter = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  全  ・  ・  ・  ・
 五   ・  ・  ・  ・  ・  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestIllegalPromotion = Expect<
  Equal<
    InferMoveOutcome<IllegalPromotePos, IllegalPromoteAfter> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "illegal-promotion"
  >
>;

type ImmobileDropAfter = `
 一   歩  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  銀  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestImmobileDrop = Expect<
  Equal<
    InferMoveOutcome<IllegalPromotePos, ImmobileDropAfter> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "immobile-drop"
  >
>;

type DropPromotedAfter = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  と  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・  銀  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  ・  ・  ・  ・  ・
`;
type _TestInvalidDropPiece = Expect<
  Equal<
    InferMoveOutcome<IllegalPromotePos, DropPromotedAfter> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "invalid-drop-piece"
  >
>;

// 自玉に王手がかかっているのに王手を放置して別の駒を動かす（check-not-resolved）
type CheckUnresolvedBefore = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・ v飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   金  ・  ・  ・  玉  ・  ・  ・  ・
 持駒：なし
`;
type CheckUnresolvedAfter = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・ v飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  ・  ・  ・  ・
 八   金  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  玉  ・  ・  ・  ・
`;
type _TestCheckNotResolved = Expect<
  Equal<
    InferMoveOutcome<CheckUnresolvedBefore, CheckUnresolvedAfter> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "check-not-resolved"
  >
>;

// ピンされた駒を動かして自玉を王手に晒す（leaves-king-in-check）
type PinnedBefore = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・ v飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  金  ・  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  玉  ・  ・  ・  ・
 持駒：なし
`;
type PinnedAfter = `
 一   ・  ・  ・  ・ v玉  ・  ・  ・  ・
 二   ・  ・  ・  ・  ・  ・  ・  ・  ・
 三   ・  ・  ・  ・  ・  ・  ・  ・  ・
 四   ・  ・  ・  ・  ・  ・  ・  ・  ・
 五   ・  ・  ・  ・ v飛  ・  ・  ・  ・
 六   ・  ・  ・  ・  ・  ・  ・  ・  ・
 七   ・  ・  ・  ・  ・  金  ・  ・  ・
 八   ・  ・  ・  ・  ・  ・  ・  ・  ・
 九   ・  ・  ・  ・  玉  ・  ・  ・  ・
`;
type _TestLeavesKingInCheck = Expect<
  Equal<
    InferMoveOutcome<PinnedBefore, PinnedAfter> extends {
      ok: false;
      reason: infer R;
    }
      ? R
      : never,
    "leaves-king-in-check"
  >
>;

// 6-h. Position / Board 入力・不正オプション・never / any ガード
type BasePos = ParseDiagram<BaseDiagram>;
type AfterDropPos = ParseDiagram<AfterDropGold>;
type _TestInferFromPositionAndBoard = Expect<
  Equal<InferMove<BasePos, AfterDropPos["board"]>, "G*5b">
>;
type _TestInferPositionInvalidOpts = Expect<
  IsFalse<InferMoveOutcome<BasePos, AfterDropGold, never>["ok"]>
>;
type _TestInferPositionWideBoolOpts = Expect<
  IsFalse<InferMoveOutcome<BasePos, AfterDropGold, { fillDefenderHand: boolean }>["ok"]>
>;
type _TestInferNever = Expect<IsFalse<InferMoveOutcome<never, AfterDropGold>["ok"]>>;
type _TestInferAny = Expect<IsFalse<InferMoveOutcome<any, AfterDropGold>["ok"]>>;
type _TestInferAfterAny = Expect<IsFalse<InferMoveOutcome<BaseDiagram, any>["ok"]>>;
