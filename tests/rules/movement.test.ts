import type { EmptyBoard } from "../../src/position/board";
import type {
  PieceAttacksFrom,
  PieceDestinationsFrom,
  SquareDestinations,
} from "../../src/rules/movement";
import type { Equal, Expect } from "../helpers";

// 歩 (P)
type _BP = Expect<Equal<PieceAttacksFrom<EmptyBoard, "5e", "bP">, "5d">>;
type _WP = Expect<Equal<PieceAttacksFrom<EmptyBoard, "5e", "wP">, "5f">>;
type _BP_Edge = Expect<Equal<PieceAttacksFrom<EmptyBoard, "5a", "bP">, never>>;

// 香 (L) + 遮蔽
type _BL_Open = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "bL">, "5d" | "5c" | "5b" | "5a">
>;
type _WL_Open = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "wL">, "5f" | "5g" | "5h" | "5i">
>;
type LanceBoard = { "5e": "bL"; "5c": "bP"; "5b": "wG" };
type _BL_AtkBlocked = Expect<
  Equal<PieceAttacksFrom<LanceBoard, "5e", "bL">, "5d" | "5c">
>;
type _BL_DstBlocked = Expect<
  Equal<PieceDestinationsFrom<LanceBoard, "5e", "bL">, "5d">
>;

// 桂 (N) - 飛び越え可能
type KnightBoard = { "5e": "bN"; "5d": "bP"; "4d": "wP"; "6d": "wP" };
type _BN = Expect<
  Equal<PieceDestinationsFrom<KnightBoard, "5e", "bN">, "4c" | "6c">
>;
type _WN = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "wN">, "4g" | "6g">
>;
type _BN_Edge = Expect<Equal<PieceAttacksFrom<EmptyBoard, "1e", "bN">, "2c">>;

// 銀 (S)
type _BS = Expect<
  Equal<
    PieceAttacksFrom<EmptyBoard, "5e", "bS">,
    "5d" | "4d" | "6d" | "4f" | "6f"
  >
>;
type _WS = Expect<
  Equal<
    PieceAttacksFrom<EmptyBoard, "5e", "wS">,
    "5f" | "4f" | "6f" | "4d" | "6d"
  >
>;

// 金 (G) および 成駒 (+P, +L, +N, +S)
type BlackGoldTargets = "5d" | "4d" | "6d" | "4e" | "6e" | "5f";
type WhiteGoldTargets = "5f" | "4f" | "6f" | "4e" | "6e" | "5d";
type _BG = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "bG">, BlackGoldTargets>
>;
type _BTP = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "b+P">, BlackGoldTargets>
>;
type _BTL = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "b+L">, BlackGoldTargets>
>;
type _BTN = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "b+N">, BlackGoldTargets>
>;
type _BTS = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "b+S">, BlackGoldTargets>
>;
type _WG = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "wG">, WhiteGoldTargets>
>;

// 角 (B) / 馬 (+B)
type BishopBoard = { "5e": "bB"; "3c": "wG"; "7g": "bP"; "6d": "wK" };
type _BB_Atk = Expect<
  Equal<
    PieceAttacksFrom<BishopBoard, "5e", "bB">,
    "4d" | "3c" | "6d" | "4f" | "3g" | "2h" | "1i" | "6f" | "7g"
  >
>;
// 味方 (7g) と敵玉 (6d) は移動先から除外、敵金 (3c) は移動先（捕獲）に含む
type _BB_Dst = Expect<
  Equal<
    PieceDestinationsFrom<BishopBoard, "5e", "bB">,
    "4d" | "3c" | "4f" | "3g" | "2h" | "1i" | "6f"
  >
>;
type _BHorse = Expect<
  Equal<
    PieceAttacksFrom<{ "1a": "b+B" }, "1a", "b+B">,
    "2b" | "3c" | "4d" | "5e" | "6f" | "7g" | "8h" | "9i" | "2a" | "1b"
  >
>;

// 飛 (R) / 龍 (+R)
type RookBoard = { "5e": "bR"; "5c": "wP"; "3e": "bG" };
type _BR_Dst = Expect<
  Equal<
    SquareDestinations<RookBoard, "5e">,
    "5d" | "5c" | "5f" | "5g" | "5h" | "5i" | "4e" | "6e" | "7e" | "8e" | "9e"
  >
>;
type _BDragon = Expect<
  Equal<
    PieceAttacksFrom<{ "1a": "b+R" }, "1a", "b+R">,
    | "1b" | "1c" | "1d" | "1e" | "1f" | "1g" | "1h" | "1i"
    | "2a" | "3a" | "4a" | "5a" | "6a" | "7a" | "8a" | "9a"
    | "2b"
  >
>;

// 玉 (K)
type _BK = Expect<
  Equal<
    PieceAttacksFrom<EmptyBoard, "5e", "bK">,
    "4d" | "5d" | "6d" | "4e" | "6e" | "4f" | "5f" | "6f"
  >
>;
type _WK_Corner = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "1a", "wK">, "2a" | "1b" | "2b">
>;

// 後手の成駒・大駒・空きマス・境界テスト
type _WTP = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "w+P">, WhiteGoldTargets>
>;
type _WTL = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "w+L">, WhiteGoldTargets>
>;
type _WTN = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "w+N">, WhiteGoldTargets>
>;
type _WTS = Expect<
  Equal<PieceAttacksFrom<EmptyBoard, "5e", "w+S">, WhiteGoldTargets>
>;
type _WB = Expect<
  Equal<
    PieceAttacksFrom<{ "1i": "wB"; "3g": "wP" }, "1i", "wB">,
    "2h" | "3g"
  >
>;
type _WHorse = Expect<
  Equal<
    PieceAttacksFrom<{ "9i": "w+B"; "7g": "bP" }, "9i", "w+B">,
    "8h" | "7g" | "8i" | "9h"
  >
>;
type _WR = Expect<
  Equal<
    PieceDestinationsFrom<{ "1i": "wR"; "1g": "wP"; "3i": "bG" }, "1i", "wR">,
    "1h" | "2i" | "3i"
  >
>;
type _WDragon = Expect<
  Equal<
    PieceAttacksFrom<{ "9i": "w+R"; "9g": "bP"; "7i": "wP" }, "9i", "w+R">,
    "9h" | "9g" | "8i" | "7i" | "8h"
  >
>;
type _EmptySqDst = Expect<Equal<SquareDestinations<EmptyBoard, "5e">, never>>;
type _UnionBoardDst = Expect<
  Equal<SquareDestinations<{ "5e": "bG" } | { "5e": "bS" }, "5e">, never>
>;
