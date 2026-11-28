import type { CreatePosition } from "../../src/position/position";
import type {
  GenerateAttackMoves,
  GenerateAttackMovesTuple,
} from "../../src/tsume/attack-moves";
import type {
  GenerateDefenseMoves,
  GenerateDefenseMovesTuple,
} from "../../src/tsume/defense-moves";
import type { IsCheckmate } from "../../src/tsume/mate";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

// 1. 攻め方の王手生成（駒打ち王手・盤上王手・開き王手）
type Mate1Pos = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  { b: { G: 1 } },
  "b"
>;
// G の王手打ち候補: 5b, 4b, 6b, 4a, 6a の 5 箇所（4c 角から 5a へ直接王手する移動はない）
// 4c角の王手移動: 3b+(馬で4a/3a?いや5aに届かない), 2a+も届かない -> 6a? 4c-5b-6a(5aに横利きで馬なら王手!)
// 6a成(馬)は5aに横1マス利きで王手！
type Mate1Attacks = GenerateAttackMoves<Mate1Pos>;
type _AtkHasGold5b = ExpectTrue<
  { kind: "drop"; piece: "G"; to: "5b" } extends Mate1Attacks ? true : false
>;
type _AtkHasHorse6a = ExpectTrue<
  { kind: "move"; from: "4c"; to: "6a"; promote: true } extends Mate1Attacks
    ? true
    : false
>;
// 非王手（例: G*9i や 4c3d）は含まれない
type _AtkNoNonCheckDrop = ExpectFalse<
  { kind: "drop"; piece: "G"; to: "9i" } extends Mate1Attacks ? true : false
>;
type _AtkNoNonCheckMove = ExpectFalse<
  { kind: "move"; from: "4c"; to: "3d"; promote: false } extends Mate1Attacks
    ? true
    : false
>;

// 開き王手が漏れなく生成される
type DiscoveredPos = CreatePosition<
  { "5a": "wK"; "5c": "bS"; "5e": "bR" },
  {},
  "b"
>;
type DiscoveredAttacks = GenerateAttackMoves<DiscoveredPos>;
type _DiscHas4d = ExpectTrue<
  { kind: "move"; from: "5c"; to: "4d"; promote: false } extends DiscoveredAttacks
    ? true
    : false
>;
type _DiscHas4bProm = ExpectTrue<
  { kind: "move"; from: "5c"; to: "4b"; promote: true } extends DiscoveredAttacks
    ? true
    : false
>;

// 2. 玉方の応手生成（玉逃げ・捕獲・移動合・打ち合・両王手）
type SlidingDefensePos = CreatePosition<
  { "5a": "wK"; "4a": "wL"; "6a": "wL"; "4b": "wG"; "5d": "bR" },
  { w: { S: 1 } },
  "w"
>;
type _DefTuple = Expect<
  Equal<
    GenerateDefenseMovesTuple<SlidingDefensePos>,
    [
      { kind: "move"; from: "5a"; to: "6b"; promote: false },
      { kind: "move"; from: "4b"; to: "5b"; promote: false },
      { kind: "move"; from: "4b"; to: "5c"; promote: false },
      { kind: "drop"; piece: "S"; to: "5b" },
      { kind: "drop"; piece: "S"; to: "5c" },
    ]
  >
>;
type _DefUnionHasDrop = ExpectTrue<
  { kind: "drop"; piece: "S"; to: "5b" } extends GenerateDefenseMoves<SlidingDefensePos>
    ? true
    : false
>;

// 3. 詰み判定 (IsCheckmate)
type MateTerminal = CreatePosition<
  { "5a": "wK"; "5b": "bG"; "4c": "bB" },
  { w: { P: 1 } },
  "w"
>;
type NotMateNotInCheck = CreatePosition<
  { "5a": "wK"; "4c": "bB" },
  {},
  "w"
>;
type _MateT = ExpectTrue<IsCheckmate<MateTerminal>>;
type _MateF1 = ExpectFalse<IsCheckmate<SlidingDefensePos>>;
type _MateF2 = ExpectFalse<IsCheckmate<NotMateNotInCheck>>;

// 4. Union / never 境界
type _AtkNever = Expect<Equal<GenerateAttackMovesTuple<never>, never>>;
type _DefNever = Expect<Equal<GenerateDefenseMovesTuple<never>, never>>;
type _MateNever = ExpectFalse<IsCheckmate<never>>;
