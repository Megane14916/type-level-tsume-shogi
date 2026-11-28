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
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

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
type _Prom1 = ExpectFalse<IsPromotedKind<"P">>;
type _Prom2 = ExpectTrue<IsPromotedKind<"+P">>;
type _Prom3 = ExpectFalse<IsPromoted<"bG">>;
type _Prom4 = ExpectTrue<IsPromoted<"w+S">>;
type _Prom5 = ExpectFalse<IsPromoted<"+B" extends never ? never : "B">>;
type _Prom6 = ExpectTrue<IsPromoted<"+B">>;

// CanPromote / PromoteKind / PromotePiece
type _CanP1 = ExpectTrue<CanPromoteKind<"P">>;
type _CanP2 = ExpectTrue<CanPromoteKind<"R">>;
type _CanP3 = ExpectFalse<CanPromoteKind<"G">>;
type _CanP4 = ExpectFalse<CanPromoteKind<"K">>;
type _CanP5 = ExpectFalse<CanPromoteKind<"+P">>;

type _CanP6 = ExpectTrue<CanPromote<"bB">>;
type _CanP7 = ExpectFalse<CanPromote<"bG">>;
type _CanP8 = ExpectFalse<CanPromote<"wK">>;
type _CanP9 = ExpectFalse<CanPromote<"b+R">>;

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
type _King1 = ExpectTrue<IsKing<"bK">>;
type _King2 = ExpectTrue<IsKing<"wK">>;
type _King3 = ExpectFalse<IsKing<"bG">>;

type _ISP1 = ExpectTrue<IsSidePiece<"b+R", "b">>;
type _ISP2 = ExpectFalse<IsSidePiece<"b+R", "w">>;
type _ISP3 = ExpectFalse<IsSidePiece<undefined, "b">>;
