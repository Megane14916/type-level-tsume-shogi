import type { Render, RenderAfterMoves } from "../../src/notation/render";
import type { EmptyHands } from "../../src/position/hand";
import type { CreatePosition } from "../../src/position/position";
import type { Equal, Expect } from "../helpers";

// 1. docs/plan.md Section 14 の出力イメージと完全一致することを検証
type Mate1SFEN = "4k4/9/5B3/9/9/9/9/9/9 b G 1";
type ExpectedMate1Render =
  `    9 8 7 6 5 4 3 2 1\n一  ・ ・ ・ ・ v玉 ・ ・ ・ ・\n二  ・ ・ ・ ・ ・ ・ ・ ・ ・\n三  ・ ・ ・ ・ ・ 角 ・ ・ ・\n四  ・ ・ ・ ・ ・ ・ ・ ・ ・\n五  ・ ・ ・ ・ ・ ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n持ち駒：金\n手番：先手`;

type _Render_SFEN = Expect<Equal<Render<Mate1SFEN>, ExpectedMate1Render>>;

type Mate1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
type _Render_Pos = Expect<Equal<Render<Mate1Pos>, ExpectedMate1Render>>;

// 2. RenderAfterMoves: 1手詰解答（G*5b）適用後の詰み局面表示
type ExpectedAfterG5b =
  `    9 8 7 6 5 4 3 2 1\n一  ・ ・ ・ ・ v玉 ・ ・ ・ ・\n二  ・ ・ ・ ・ 金 ・ ・ ・ ・\n三  ・ ・ ・ ・ ・ 角 ・ ・ ・\n四  ・ ・ ・ ・ ・ ・ ・ ・ ・\n五  ・ ・ ・ ・ ・ ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n持ち駒：なし\n手番：後手`;

type _RenderAfter_SFEN = Expect<
  Equal<RenderAfterMoves<Mate1SFEN, ["G*5b"]>, ExpectedAfterG5b>
>;
type _RenderAfter_Pos = Expect<
  Equal<
    RenderAfterMoves<Mate1Pos, [{ kind: "drop"; piece: "G"; to: "5b" }]>,
    ExpectedAfterG5b
  >
>;

// 3. 成駒・双方の持ち駒（複数枚含む）・後手番の表示
type BothHandsPos = CreatePosition<
  { "9a": "b+R"; "1a": "w+B"; "5e": "wK" },
  { b: { R: 1; P: 3 }; w: { G: 2 } },
  "w"
>;
type ExpectedBothHands =
  `    9 8 7 6 5 4 3 2 1\n一  龍 ・ ・ ・ ・ ・ ・ ・ v馬\n二  ・ ・ ・ ・ ・ ・ ・ ・ ・\n三  ・ ・ ・ ・ ・ ・ ・ ・ ・\n四  ・ ・ ・ ・ ・ ・ ・ ・ ・\n五  ・ ・ ・ ・ v玉 ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n先手持駒：飛 歩3\n後手持駒：金2\n手番：後手`;

type _Render_BothHands = Expect<
  Equal<Render<BothHandsPos>, ExpectedBothHands>
>;

// 4. 不正入力・Union・never・広い型は never
type _Render_BadSFEN = Expect<Equal<Render<"invalid">, never>>;
type _Render_WideStr = Expect<Equal<Render<string>, never>>;
type _Render_Never = Expect<Equal<Render<never>, never>>;
type _Render_Union = Expect<Equal<Render<Mate1SFEN | Mate1Pos>, never>>;
type _Render_OptionalPiece = Expect<
  Equal<
    Render<{
      board: { "5a": "wK"; "4c"?: "bB" };
      hands: EmptyHands;
      turn: "b";
    }>,
    never
  >
>;
type _Render_WideHandCount = Expect<
  Equal<
    Render<{
      board: { "5a": "wK" };
      hands: {
        b: { P: number; L: 0; N: 0; S: 0; G: 0; B: 0; R: 0 };
        w: EmptyHands["w"];
      };
      turn: "b";
    }>,
    never
  >
>;
type _RenderAfter_BadMove = Expect<
  Equal<RenderAfterMoves<Mate1SFEN, ["P*5b"]>, never>
>;

// 5. 全28駒種（先後×生駒8・成駒6）の表示ラベル網羅テスト
type AllPiecesSFEN =
  "PLNSGBRK1/+P+L+N+S+B+R3/plnsgbrk1/+p+l+n+s+b+r3/9/9/9/9/9 b - 1";
type ExpectedAllPieces =
  `    9 8 7 6 5 4 3 2 1\n一  歩 香 桂 銀 金 角 飛 玉 ・\n二  と 杏 圭 全 馬 龍 ・ ・ ・\n三  v歩 v香 v桂 v銀 v金 v角 v飛 v玉 ・\n四  vと v杏 v圭 v全 v馬 v龍 ・ ・ ・\n五  ・ ・ ・ ・ ・ ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n持ち駒：なし\n手番：先手`;
type _Render_All28Pieces = Expect<
  Equal<Render<AllPiecesSFEN>, ExpectedAllPieces>
>;

// 6. 先手持ち駒空＋後手持ち駒ありの表示
type WhiteOnlyHandPos = CreatePosition<
  { "5a": "wK" },
  { w: { S: 1; P: 2 } },
  "b"
>;
type ExpectedWhiteOnlyHand =
  `    9 8 7 6 5 4 3 2 1\n一  ・ ・ ・ ・ v玉 ・ ・ ・ ・\n二  ・ ・ ・ ・ ・ ・ ・ ・ ・\n三  ・ ・ ・ ・ ・ ・ ・ ・ ・\n四  ・ ・ ・ ・ ・ ・ ・ ・ ・\n五  ・ ・ ・ ・ ・ ・ ・ ・ ・\n六  ・ ・ ・ ・ ・ ・ ・ ・ ・\n七  ・ ・ ・ ・ ・ ・ ・ ・ ・\n八  ・ ・ ・ ・ ・ ・ ・ ・ ・\n九  ・ ・ ・ ・ ・ ・ ・ ・ ・\n\n先手持駒：なし\n後手持駒：銀 歩2\n手番：先手`;
type _Render_WhiteOnlyHand = Expect<
  Equal<Render<WhiteOnlyHandPos>, ExpectedWhiteOnlyHand>
>;

// 7. RenderAfterMoves の空手順・不正入力・オプショナル要素タプル拒否
type _RenderAfter_Empty = Expect<
  Equal<RenderAfterMoves<Mate1SFEN, []>, ExpectedMate1Render>
>;
type _RenderAfter_BadSFEN = Expect<
  Equal<RenderAfterMoves<"invalid", []>, never>
>;
type _RenderAfter_InvalidPos = Expect<
  Equal<
    RenderAfterMoves<
      { board: { "5a": "wK"; "4c"?: "bB" }; hands: EmptyHands; turn: "b" },
      []
    >,
    never
  >
>;
// @ts-expect-error オプショナル要素付きタプルは readonly (Move | string)[] 制約を満たさない
type _RenderAfter_OptionalTuple = RenderAfterMoves<Mate1SFEN, ["G*5b"?]>;
type _RenderAfter_RestTuple = Expect<
  Equal<RenderAfterMoves<Mate1SFEN, readonly ["G*5b", ...string[]]>, never>
>;
