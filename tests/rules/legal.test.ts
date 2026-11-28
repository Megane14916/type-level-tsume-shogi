import type { CreatePosition } from "../../src/position/position";
import type {
  GenerateLegalBoardMoves,
  GenerateLegalDropMoves,
  GenerateLegalMoves,
  HasLegalMoves,
  IsLegalMove,
} from "../../src/rules/legal";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// 1. 突き歩詰め（盤上の歩を進める詰み）は合法！
type TsukifuzumePos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "5c": "bP";
    "5d": "bR";
    "4c": "bG";
    "6c": "bG";
  },
  {},
  "b"
>;
type _Tsuki1 = ExpectTrue<
  IsLegalMove<TsukifuzumePos, { kind: "move"; from: "5c"; to: "5b"; promote: false }>
>;
type _Tsuki2 = ExpectTrue<
  IsLegalMove<TsukifuzumePos, { kind: "move"; from: "5c"; to: "5b"; promote: true }>
>;

// 2. 自玉を王手にさらす手（ピンされた駒の移動）は非合法
type PinPos = CreatePosition<
  {
    "5i": "bK";
    "5g": "bG";
    "5a": "wR";
  },
  {},
  "b"
>;
// 5g金が4gや6gへ横に動くと5a飛の王手にさらされるため非合法、5fや5hの縦移動は合法
type _Pin1 = ExpectFalse<
  IsLegalMove<PinPos, { kind: "move"; from: "5g"; to: "4g"; promote: false }>
>;
type _Pin2 = ExpectFalse<
  IsLegalMove<PinPos, { kind: "move"; from: "5g"; to: "6g"; promote: false }>
>;
type _Pin3 = ExpectTrue<
  IsLegalMove<PinPos, { kind: "move"; from: "5g"; to: "5f"; promote: false }>
>;
type _Pin4 = ExpectTrue<
  IsLegalMove<PinPos, { kind: "move"; from: "5g"; to: "5h"; promote: false }>
>;
// 相手駒を動かす手は非合法
type _OppMove = ExpectFalse<
  IsLegalMove<PinPos, { kind: "move"; from: "5a"; to: "5b"; promote: false }>
>;

// 3. 飛び駒王手に対する応手（玉逃げ・王手駒捕獲・移動合・打ち合）
type SlidingCheckPos = CreatePosition<
  {
    "5a": "wK";
    "4a": "wL";
    "6a": "wL";
    "4b": "wG";
    "5d": "bR";
  },
  { w: { S: 1 } },
  "w"
>;
// 玉の移動: 6b のみ（5b は飛の利き、4a/6a/4b は味方）
// 移動合: 4b後手金 → 5b（横）および 5c（斜め前）の両方
// 打ち合: S*5b, S*5c
type _CheckBoardMoves = Expect<
  Equal<
    GenerateLegalBoardMoves<SlidingCheckPos>,
    | { kind: "move"; from: "5a"; to: "6b"; promote: false }
    | { kind: "move"; from: "4b"; to: "5b"; promote: false }
    | { kind: "move"; from: "4b"; to: "5c"; promote: false }
  >
>;
type _CheckDropMoves = Expect<
  Equal<
    GenerateLegalDropMoves<SlidingCheckPos>,
    | { kind: "drop"; piece: "S"; to: "5b" }
    | { kind: "drop"; piece: "S"; to: "5c" }
  >
>;

// 4. 両王手（Double check）では合駒・単一王手駒の捕獲ができず玉移動のみ合法
type DoubleCheckPos = CreatePosition<
  {
    "5a": "wK";
    "4b": "b+S";
    "5e": "bR";
    "3b": "wR"; // 4b成銀を取れるが、5e飛の王手が残るため非合法
  },
  { w: { G: 1 } },
  "w"
>;
// 4b成銀は無紐なので 5a玉自身での4b捕獲＋6a/6b逃げのみ合法。3b飛の4b捕獲や G*5b 合駒は非合法！
type _DblDrop = Expect<Equal<GenerateLegalDropMoves<DoubleCheckPos>, never>>;
type _DblMoves = Expect<
  Equal<
    GenerateLegalMoves<DoubleCheckPos>,
    | { kind: "move"; from: "5a"; to: "4b"; promote: false }
    | { kind: "move"; from: "5a"; to: "6a"; promote: false }
    | { kind: "move"; from: "5a"; to: "6b"; promote: false }
  >
>;

// 5. 詰み局面（plan.md の 4k4/9/5B3/9/9/9/9/9/9 に G*5b 後の頭金）では合法手が 0
type CheckmatePos = CreatePosition<
  {
    "5a": "wK";
    "5b": "bG";
    "4c": "bB";
  },
  { w: { P: 1 } },
  "w"
>;
type EscapableCheckPos = CreatePosition<
  {
    "5a": "wK";
    "5b": "bG";
  },
  {},
  "w"
>;
type _Mate1 = Expect<Equal<GenerateLegalMoves<CheckmatePos>, never>>;
type _Mate2 = ExpectFalse<HasLegalMoves<CheckmatePos>>;
type _NotMate = ExpectTrue<HasLegalMoves<EscapableCheckPos>>;

// 6. 双玉詰将棋で攻め方の自玉放置も正しく禁止される
type DualKingPinPos = CreatePosition<
  {
    "5a": "wK";
    "5i": "bK";
    "5g": "bB";
    "5e": "wR";
  },
  {},
  "b"
>;
// 5g角が動くと5i先手玉が5e後手飛の王手にさらされるため、角の移動はすべて非合法
type _Dual1 = ExpectFalse<
  IsLegalMove<DualKingPinPos, { kind: "move"; from: "5g"; to: "3e"; promote: false }>
>;
