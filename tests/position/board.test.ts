import type {
  EmptyBoard,
  FindKing,
  FindPieces,
  FindSideSquares,
  GetPiece,
  IsEmptySquare,
  IsOccupiedSquare,
  IsValidBoardInput,
  MovePiece,
  NormalizeBoard,
  OccupiedSquares,
  PutPiece,
  RemovePiece,
} from "../../src/position/board";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

type SampleBoard = {
  "5a": "wK";
  "4c": "bB";
};

// GetPiece / IsEmptySquare / IsOccupiedSquare
type _Get1 = Expect<Equal<GetPiece<SampleBoard, "5a">, "wK">>;
type _Get2 = Expect<Equal<GetPiece<SampleBoard, "4c">, "bB">>;
type _Get3 = Expect<Equal<GetPiece<SampleBoard, "5b">, undefined>>;
type _Get4 = Expect<Equal<GetPiece<EmptyBoard, "5a">, undefined>>;

type _Emp1 = Expect<IsTrue<IsEmptySquare<SampleBoard, "5b">>>;
type _Emp2 = Expect<IsFalse<IsEmptySquare<SampleBoard, "5a">>>;
type _Emp3 = Expect<IsFalse<IsEmptySquare<SampleBoard, never>>>;
type _Occ1 = Expect<IsTrue<IsOccupiedSquare<SampleBoard, "4c">>>;
type _Occ2 = Expect<IsFalse<IsOccupiedSquare<SampleBoard, "9i">>>;
type _Occ3 = Expect<IsFalse<IsOccupiedSquare<SampleBoard, never>>>;

// NormalizeBoard (intersection flattening + undefined removal)
type DirtyBoard = { "5a": "wK" } & { "4c": "bB"; "5b"?: undefined };
type _Norm1 = Expect<
  Equal<NormalizeBoard<DirtyBoard>, { "5a": "wK"; "4c": "bB" }>
>;

// PutPiece
type AfterPut = PutPiece<SampleBoard, "5b", "bG">;
type _Put1 = Expect<
  Equal<AfterPut, { "5a": "wK"; "4c": "bB"; "5b": "bG" }>
>;
// Overwriting an existing square
type AfterOverwrite = PutPiece<SampleBoard, "4c", "b+B">;
type _Put2 = Expect<Equal<AfterOverwrite, { "5a": "wK"; "4c": "b+B" }>>;

// RemovePiece
type AfterRemove = RemovePiece<SampleBoard, "4c">;
type _Rem1 = Expect<Equal<AfterRemove, { "5a": "wK" }>>;
type AfterRemoveMissing = RemovePiece<SampleBoard, "1a">;
type _Rem2 = Expect<Equal<AfterRemoveMissing, { "5a": "wK"; "4c": "bB" }>>;

// MovePiece
type AfterMove = MovePiece<SampleBoard, "4c", "3b">;
type _Mov1 = Expect<Equal<AfterMove, { "5a": "wK"; "3b": "bB" }>>;
type AfterMovePromote = MovePiece<SampleBoard, "4c", "3b", true>;
type _Mov2 = Expect<Equal<AfterMovePromote, { "5a": "wK"; "3b": "b+B" }>>;
// Capture overwrite
type AfterCapture = MovePiece<
  { "5a": "wK"; "5b": "wP"; "5c": "bG" },
  "5c",
  "5b"
>;
type _Mov3 = Expect<Equal<AfterCapture, { "5a": "wK"; "5b": "bG" }>>;
// Invalid moves
type _Mov4 = Expect<Equal<MovePiece<SampleBoard, "1a", "1b">, never>>; // empty source
type _Mov5 = Expect<Equal<MovePiece<SampleBoard, "4c", "4c">, never>>; // same square
type _Mov6 = Expect<
  Equal<MovePiece<{ "5b": "bG" }, "5b", "5a", true>, never>
>; // gold cannot promote
// never propagation guards
type _Mov7 = Expect<Equal<MovePiece<SampleBoard, never, "5b">, never>>;
type _Mov8 = Expect<Equal<MovePiece<SampleBoard, "4c", never>, never>>;
type _Mov9 = Expect<Equal<MovePiece<SampleBoard, "4c", "3b", never>, never>>;
type _Mov10 = Expect<Equal<MovePiece<never, "4c", "3b">, never>>;
type _NormNever = Expect<Equal<NormalizeBoard<never>, never>>;
type _PutNever = Expect<Equal<PutPiece<SampleBoard, never, "bG">, never>>;
type _RemNever = Expect<Equal<RemovePiece<SampleBoard, never>, never>>;

// P1-1 & P1-2: Structural validation before normalization & union board rejection
type OptPieceBoard = { "5a": "wK"; "4c"?: "bB" };
type NeverValBoard = { "5a": "wK"; "1a": never };
type InvalidKeyBoard = { "5a": "wK"; "0a": "bB" };
type ConflictingIntersectionBoard = { "5a": "wK" } & { "5a": "bG" };
type UnionBoardDisjoint =
  | { "5a": "wK"; "1a": "bP" }
  | { "5a": "wK"; "2b": "bG" };
type UnionBoardSubsumption =
  | { "5a": "wK" }
  | { "5a": "wK"; "1a": "bP" };
type UnionBoardMutual =
  | { "5a": "wK" }
  | { "5a": "wK"; "1a"?: "bP" };

type _VBI_Ok1 = Expect<IsTrue<IsValidBoardInput<SampleBoard>>>;
type _VBI_Ok2 = Expect<IsTrue<IsValidBoardInput<DirtyBoard>>>;
type _VBI_Ok3 = Expect<IsTrue<IsValidBoardInput<{ "5a": "wK"; "5b": undefined }>>>;
type _VBI_Err1 = Expect<IsFalse<IsValidBoardInput<OptPieceBoard>>>;
type _VBI_Err2 = Expect<IsFalse<IsValidBoardInput<NeverValBoard>>>;
type _VBI_Err3 = Expect<IsFalse<IsValidBoardInput<InvalidKeyBoard>>>;
type _VBI_Err4 = Expect<IsFalse<IsValidBoardInput<ConflictingIntersectionBoard>>>;
type _VBI_Err5 = Expect<IsFalse<IsValidBoardInput<UnionBoardDisjoint>>>;
type _VBI_Err6 = Expect<IsFalse<IsValidBoardInput<UnionBoardSubsumption>>>;
type _VBI_Err7 = Expect<IsFalse<IsValidBoardInput<UnionBoardMutual>>>;

// NormalizeBoard must never mask invalid inputs into valid boards
type _NormErr1 = Expect<Equal<NormalizeBoard<OptPieceBoard>, never>>;
type _NormErr2 = Expect<Equal<NormalizeBoard<NeverValBoard>, never>>;
type _NormErr3 = Expect<Equal<NormalizeBoard<InvalidKeyBoard>, never>>;
type _NormErr4 = Expect<Equal<NormalizeBoard<ConflictingIntersectionBoard>, never>>;
type _NormErr5 = Expect<Equal<NormalizeBoard<UnionBoardDisjoint>, never>>;
type _NormErr6 = Expect<Equal<NormalizeBoard<UnionBoardSubsumption>, never>>;
type _NormErr7 = Expect<Equal<NormalizeBoard<UnionBoardMutual>, never>>;
type _NormErrIndexSig = Expect<Equal<NormalizeBoard<Record<string, "bP">>, never>>;
type _NormReadonly = Expect<
  Equal<NormalizeBoard<{ readonly "5a": "wK" }>, { "5a": "wK" }>
>;
type _RemReadonly = Expect<
  Equal<
    RemovePiece<{ readonly "5a": "wK"; readonly "4c": "bB" }, "4c">,
    { "5a": "wK" }
  >
>;

// Single-board operations reject union boards cleanly
type _UnionGet = Expect<Equal<GetPiece<UnionBoardDisjoint, "5a">, never>>;
type _UnionEmpty = Expect<IsFalse<IsEmptySquare<UnionBoardDisjoint, "1a">>>;
type _UnionOcc = Expect<IsFalse<IsOccupiedSquare<UnionBoardDisjoint, "5a">>>;
type _UnionPut = Expect<Equal<PutPiece<UnionBoardDisjoint, "3c", "bG">, never>>;
type _UnionRem = Expect<Equal<RemovePiece<UnionBoardDisjoint, "5a">, never>>;
type _UnionMov = Expect<Equal<MovePiece<UnionBoardDisjoint, "5a", "5b">, never>>;
type _UnionFK = Expect<Equal<FindKing<UnionBoardDisjoint, "w">, never>>;
type _UnionOS = Expect<Equal<OccupiedSquares<UnionBoardDisjoint>, never>>;

// FindKing / FindPieces / FindSideSquares / OccupiedSquares
type _FK1 = Expect<Equal<FindKing<SampleBoard, "w">, "5a">>;
type _FK2 = Expect<Equal<FindKing<SampleBoard, "b">, never>>;
type _FK3 = Expect<
  Equal<FindKing<{ "5a": "wK"; "4a": "wK" }, "w">, "5a" | "4a">
>;
type _FK4 = Expect<Equal<FindKing<EmptyBoard, "w">, never>>;

type MultiBoard = {
  "5a": "wK";
  "5b": "bG";
  "4b": "bG";
  "6b": "wP";
};
type _FP1 = Expect<Equal<FindPieces<MultiBoard, "bG">, "5b" | "4b">>;
type _FP2 = Expect<Equal<FindPieces<MultiBoard, "bR">, never>>;
type _FSS1 = Expect<Equal<FindSideSquares<MultiBoard, "b">, "5b" | "4b">>;
type _FSS2 = Expect<Equal<FindSideSquares<MultiBoard, "w">, "5a" | "6b">>;
type _OS1 = Expect<
  Equal<OccupiedSquares<MultiBoard>, "5a" | "5b" | "4b" | "6b">
>;
