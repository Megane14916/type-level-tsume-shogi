import type {
  CanPromote,
  CanPromoteKind,
  DemoteKind,
  DemotePiece,
  IsKing,
  IsPromoted,
  IsPromotedKind,
  IsSidePiece,
  MakePiece,
  Opponent,
  PieceKindOf,
  PieceSide,
  PromoteKind,
  PromotePiece,
  ToHandKind,
} from "../../src/position/piece";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// Opponent
type _Opp1 = Expect<Equal<Opponent<"b">, "w">>;
type _Opp2 = Expect<Equal<Opponent<"w">, "b">>;
type _Opp3 = Expect<Equal<Opponent<never>, never>>;

// PieceSide / PieceKindOf / MakePiece
type _Side1 = Expect<Equal<PieceSide<"bP">, "b">>;
type _Side2 = Expect<Equal<PieceSide<"w+R">, "w">>;
type _Kind1 = Expect<Equal<PieceKindOf<"bP">, "P">>;
type _Kind2 = Expect<Equal<PieceKindOf<"w+R">, "+R">>;
type _Kind3 = Expect<Equal<PieceKindOf<"wK">, "K">>;
type _Mk1 = Expect<Equal<MakePiece<"b", "+B">, "b+B">>;
type _Mk2 = Expect<Equal<MakePiece<"w", "G">, "wG">>;

// IsPromoted / IsPromotedKind
type _Prom1 = Expect<IsFalse<IsPromotedKind<"P">>>;
type _Prom2 = Expect<IsTrue<IsPromotedKind<"+P">>>;
type _Prom3 = Expect<IsFalse<IsPromoted<"bG">>>;
type _Prom4 = Expect<IsTrue<IsPromoted<"w+S">>>;
type _Prom5 = Expect<IsFalse<IsPromoted<"+B" extends never ? never : "B">>>;
type _Prom6 = Expect<IsTrue<IsPromoted<"+B">>>;

// CanPromote / PromoteKind / PromotePiece
type _CanP1 = Expect<IsTrue<CanPromoteKind<"P">>>;
type _CanP2 = Expect<IsTrue<CanPromoteKind<"R">>>;
type _CanP3 = Expect<IsFalse<CanPromoteKind<"G">>>;
type _CanP4 = Expect<IsFalse<CanPromoteKind<"K">>>;
type _CanP5 = Expect<IsFalse<CanPromoteKind<"+P">>>;

type _CanP6 = Expect<IsTrue<CanPromote<"bB">>>;
type _CanP7 = Expect<IsFalse<CanPromote<"bG">>>;
type _CanP8 = Expect<IsFalse<CanPromote<"wK">>>;
type _CanP9 = Expect<IsFalse<CanPromote<"b+R">>>;

type _PK1 = Expect<Equal<PromoteKind<"P">, "+P">>;
type _PK2 = Expect<Equal<PromoteKind<"G">, never>>;
type _PK3 = Expect<Equal<PromoteKind<"K">, never>>;
type _PK4 = Expect<Equal<PromoteKind<"+P">, never>>;

type _PP1 = Expect<Equal<PromotePiece<"bP">, "b+P">>;
type _PP2 = Expect<Equal<PromotePiece<"wR">, "w+R">>;
type _PP3 = Expect<Equal<PromotePiece<"bG">, never>>;
type _PP4 = Expect<Equal<PromotePiece<"wK">, never>>;
type _PP5 = Expect<Equal<PromotePiece<"b+B">, never>>;

// DemoteKind / DemotePiece / ToHandKind
type _DK1 = Expect<Equal<DemoteKind<"+P">, "P">>;
type _DK2 = Expect<Equal<DemoteKind<"P">, "P">>;
type _DK3 = Expect<Equal<DemoteKind<"K">, "K">>;

type _DP1 = Expect<Equal<DemotePiece<"w+R">, "wR">>;
type _DP2 = Expect<Equal<DemotePiece<"bG">, "bG">>;

type _TH1 = Expect<Equal<ToHandKind<"w+R">, "R">>;
type _TH2 = Expect<Equal<ToHandKind<"bP">, "P">>;
type _TH3 = Expect<Equal<ToHandKind<"wG">, "G">>;
type _TH4 = Expect<Equal<ToHandKind<"wK">, never>>;
type _TH5 = Expect<Equal<ToHandKind<"bK">, never>>;
type _TH6 = Expect<Equal<ToHandKind<"wK" | "wP">, "P">>;
type _TH7 = Expect<Equal<ToHandKind<never>, never>>;

// IsKing / IsSidePiece
type _King1 = Expect<IsTrue<IsKing<"bK">>>;
type _King2 = Expect<IsTrue<IsKing<"wK">>>;
type _King3 = Expect<IsFalse<IsKing<"bG">>>;

type _ISP1 = Expect<IsTrue<IsSidePiece<"b+R", "b">>>;
type _ISP2 = Expect<IsFalse<IsSidePiece<"b+R", "w">>>;
type _ISP3 = Expect<IsFalse<IsSidePiece<undefined, "b">>>;
