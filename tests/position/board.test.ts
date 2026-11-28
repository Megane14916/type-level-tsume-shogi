import type {
  EmptyBoard,
  FindKing,
  FindPieces,
  FindSideSquares,
  GetPiece,
  IsEmptySquare,
  IsOccupiedSquare,
  MovePiece,
  NormalizeBoard,
  OccupiedSquares,
  PutPiece,
  RemovePiece,
} from "../../src/position/board";
import type { Equal, Expect, ExpectFalse, ExpectTrue } from "../helpers";

type SampleBoard = {
  "5a": "wK";
  "4c": "bB";
};

// GetPiece / IsEmptySquare / IsOccupiedSquare
type _Get1 = Expect<Equal<GetPiece<SampleBoard, "5a">, "wK">>;
type _Get2 = Expect<Equal<GetPiece<SampleBoard, "4c">, "bB">>;
type _Get3 = Expect<Equal<GetPiece<SampleBoard, "5b">, undefined>>;
type _Get4 = Expect<Equal<GetPiece<EmptyBoard, "5a">, undefined>>;

type _Emp1 = ExpectTrue<IsEmptySquare<SampleBoard, "5b">>;
type _Emp2 = ExpectFalse<IsEmptySquare<SampleBoard, "5a">>;
type _Emp3 = ExpectFalse<IsEmptySquare<SampleBoard, never>>;
type _Occ1 = ExpectTrue<IsOccupiedSquare<SampleBoard, "4c">>;
type _Occ2 = ExpectFalse<IsOccupiedSquare<SampleBoard, "9i">>;
type _Occ3 = ExpectFalse<IsOccupiedSquare<SampleBoard, never>>;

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
