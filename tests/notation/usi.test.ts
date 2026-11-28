import type {
  ApplyMoves,
  MovesToUSI,
  MoveToUSI,
  ParseUSIMove,
} from "../../src/notation/usi";
import type { EmptyHands } from "../../src/position/hand";
import type { CreatePosition, Move } from "../../src/position/position";
import type { Equal, Expect } from "../helpers";

// 1. MoveToUSI: 盤上移動（不成・成）と駒打ち
type _USI_Move = Expect<
  Equal<
    MoveToUSI<{ kind: "move"; from: "7g"; to: "7f"; promote: false }>,
    "7g7f"
  >
>;
type _USI_Promote = Expect<
  Equal<
    MoveToUSI<{ kind: "move"; from: "2b"; to: "3c"; promote: true }>,
    "2b3c+"
  >
>;
type _USI_Drop = Expect<
  Equal<MoveToUSI<{ kind: "drop"; piece: "G"; to: "5b" }>, "G*5b">
>;

// 2. MovesToUSI: タプル変換と空タプル
type _USI_Tuple = Expect<
  Equal<
    MovesToUSI<
      readonly [
        { kind: "drop"; piece: "S"; to: "2d" },
        { kind: "move"; from: "1c"; to: "1d"; promote: false },
        { kind: "move"; from: "1f"; to: "1e"; promote: false },
      ]
    >,
    ["S*2d", "1c1d", "1f1e"]
  >
>;
type _USI_Empty = Expect<Equal<MovesToUSI<[]>, []>>;

// 3. ParseUSIMove: USI 文字列 → 構造化 Move の往復変換
type _Parse_Move = Expect<
  Equal<
    ParseUSIMove<"7g7f">,
    { kind: "move"; from: "7g"; to: "7f"; promote: false }
  >
>;
type _Parse_Promote = Expect<
  Equal<
    ParseUSIMove<"2b3c+">,
    { kind: "move"; from: "2b"; to: "3c"; promote: true }
  >
>;
type _Parse_Drop = Expect<
  Equal<ParseUSIMove<"G*5b">, { kind: "drop"; piece: "G"; to: "5b" }>
>;

// 不正な USI 文字列は never
type _Parse_Bad1 = Expect<Equal<ParseUSIMove<"">, never>>;
type _Parse_Bad2 = Expect<Equal<ParseUSIMove<"7g7f++">, never>>;
type _Parse_Bad3 = Expect<Equal<ParseUSIMove<"0a1a">, never>>;
type _Parse_Bad4 = Expect<Equal<ParseUSIMove<"1j2a">, never>>;
type _Parse_Bad5 = Expect<Equal<ParseUSIMove<"K*5b">, never>>;
type _Parse_Bad6 = Expect<Equal<ParseUSIMove<"G*5b+">, never>>;
type _Parse_Bad7 = Expect<Equal<ParseUSIMove<"11a2b">, never>>;
type _Parse_Bad8 = Expect<Equal<ParseUSIMove<"7g7f ">, never>>;
type _Parse_Wide = Expect<Equal<ParseUSIMove<string>, never>>;
type _Parse_Union = Expect<Equal<ParseUSIMove<"7g7f" | "G*5b">, never>>;
type _Parse_Never = Expect<Equal<ParseUSIMove<never>, never>>;

// 4. MoveToUSI / MovesToUSI の Union・never・非タプル配列ガード
type _USI_Never = Expect<Equal<MoveToUSI<never>, never>>;
type _USI_UnionMove = Expect<
  Equal<
    MoveToUSI<
      | { kind: "drop"; piece: "G"; to: "5b" }
      | { kind: "drop"; piece: "S"; to: "5b" }
    >,
    never
  >
>;
type _USI_UnionField = Expect<
  Equal<
    MoveToUSI<{ kind: "move"; from: "7g"; to: "7f"; promote: boolean }>,
    never
  >
>;
type _USI_NeverField = Expect<
  Equal<MoveToUSI<{ kind: "drop"; piece: never; to: "5b" }>, never>
>;
type _USI_NonTuple = Expect<Equal<MovesToUSI<readonly Move[]>, never>>;
type _USI_UnionTuple = Expect<
  Equal<
    MovesToUSI<
      | readonly [{ kind: "drop"; piece: "G"; to: "5b" }]
      | readonly [{ kind: "drop"; piece: "S"; to: "5b" }]
    >,
    never
  >
>;

// 5. ApplyMoves: USI 文字列と構造化 Move の混在適用・途中局面確認
type Start3Pos = CreatePosition<
  {
    "1c": "wK";
    "1b": "wP";
    "2b": "wP";
    "3c": "wP";
    "3d": "wL";
    "2e": "bP";
    "2f": "bG";
    "1f": "bP";
  },
  { b: { S: 1 } },
  "b"
>;
type Mid2Pos = ApplyMoves<Start3Pos, ["S*2d", "1c1d"]>;
type _Apply_Mid2 = Expect<
  Equal<
    Mid2Pos,
    CreatePosition<
      {
        "1d": "wK";
        "1b": "wP";
        "2b": "wP";
        "3c": "wP";
        "3d": "wL";
        "2d": "bS";
        "2e": "bP";
        "2f": "bG";
        "1f": "bP";
      },
      {},
      "b"
    >
  >
>;

type End3Pos = ApplyMoves<
  Start3Pos,
  ["S*2d", { kind: "move"; from: "1c"; to: "1d"; promote: false }, "1f1e"]
>;
type _Apply_End3 = Expect<
  Equal<
    End3Pos extends { board: { "1e": infer P }; turn: infer T }
      ? [P, T]
      : never,
    ["bP", "w"]
  >
>;

// 空手順は正規化済み開始局面を返し、不正開始局面は空手順でも never
type _Apply_Empty = Expect<Equal<ApplyMoves<Start3Pos, []>, Start3Pos>>;
type _Apply_InvalidStart = Expect<
  Equal<
    ApplyMoves<
      { board: { "5a": "wK"; "4c"?: "bB" }; hands: EmptyHands; turn: "b" },
      []
    >,
    never
  >
>;
type _Apply_ImpossibleMove = Expect<
  Equal<ApplyMoves<Start3Pos, ["G*5b"]>, never>
>;
type _Apply_BadUSI = Expect<Equal<ApplyMoves<Start3Pos, ["invalid"]>, never>>;
type _Apply_WideArray = Expect<
  Equal<ApplyMoves<Start3Pos, readonly string[]>, never>
>;

// 6. 回帰テスト: Major 1（同一マス移動拒否）・Major 2（オプショナル要素タプル拒否）・余剰キー・途中失敗
type _Parse_SameSq = Expect<Equal<ParseUSIMove<"7g7g">, never>>;
type _Parse_SameSqProm = Expect<Equal<ParseUSIMove<"7g7g+">, never>>;
type _USI_SameSq = Expect<
  Equal<
    MoveToUSI<{ kind: "move"; from: "7g"; to: "7g"; promote: false }>,
    never
  >
>;
type _USI_ExtraKey = Expect<
  Equal<
    MoveToUSI<{
      kind: "move";
      from: "7g";
      to: "7f";
      promote: false;
      extra: 1;
    }>,
    never
  >
>;
// オプショナル要素付きタプルは strict 下で型制約により拒否され、可変長休止タプルも never を返す
// @ts-expect-error オプショナル要素付きタプルは readonly Move[] 制約を満たさない
type _USI_OptionalTuple1 = MovesToUSI<[{ kind: "drop"; piece: "G"; to: "5b" }?]>;
type _USI_RestTuple = Expect<
  Equal<
    MovesToUSI<readonly [{ kind: "drop"; piece: "G"; to: "5b" }, ...Move[]]>,
    never
  >
>;
// @ts-expect-error オプショナル要素付きタプルは readonly (Move | string)[] 制約を満たさない
type _Apply_OptionalTuple1 = ApplyMoves<Start3Pos, ["S*2d"?]>;
type _Apply_RestTuple = Expect<
  Equal<ApplyMoves<Start3Pos, readonly ["S*2d", ...string[]]>, never>
>;
type _Apply_MidStepFail = Expect<
  Equal<ApplyMoves<Start3Pos, ["S*2d", "9i9h"]>, never>
>;
type _Apply_NeverMoves = Expect<Equal<ApplyMoves<Start3Pos, never>, never>>;
type _Apply_UnionMoves = Expect<
  Equal<ApplyMoves<Start3Pos, ["S*2d"] | ["S*2d", "1c1d"]>, never>
>;
type _Parse_Template = Expect<Equal<ParseUSIMove<`7g${string}`>, never>>;
