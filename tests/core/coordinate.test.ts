import type {
  AbsDelta,
  ChebyshevDistance,
  DirDown,
  DirDownLeft,
  DirLeft,
  DirUp,
  DirUpLeft,
  DirUpRight,
  DirectionBetween,
  FileDiff,
  FileOf,
  IndexToRank,
  IsOffsetInBounds,
  IsValidFile,
  IsValidRank,
  IsValidSquare,
  MakeSquare,
  ManhattanDistance,
  OffsetSquare,
  RankDiff,
  RankOf,
  RankToIndex,
  ShiftFile,
  ShiftRank,
  SignDelta,
  SquaresBetween,
  StepSquare,
} from "../../src/core/coordinate";
import type { Equal, Expect, IsFalse, IsTrue } from "../helpers";

// FileOf / RankOf / MakeSquare
type _F1 = Expect<Equal<FileOf<"5a">, 5>>;
type _F2 = Expect<Equal<FileOf<"9i">, 9>>;
type _R1 = Expect<Equal<RankOf<"5a">, "a">>;
type _R2 = Expect<Equal<RankOf<"1i">, "i">>;

type _Mk1 = Expect<Equal<MakeSquare<5, "b">, "5b">>;
type _Mk2 = Expect<Equal<MakeSquare<0, "b">, never>>;
type _Mk3 = Expect<Equal<MakeSquare<5, "j">, never>>;
type _Mk4 = Expect<Equal<MakeSquare<never, "a">, never>>;

// Validity predicates
type _VF1 = Expect<IsTrue<IsValidFile<1>>>;
type _VF2 = Expect<IsTrue<IsValidFile<9>>>;
type _VF3 = Expect<IsFalse<IsValidFile<0>>>;
type _VF4 = Expect<IsFalse<IsValidFile<10>>>;
type _VF5 = Expect<IsFalse<IsValidFile<never>>>;

type _VR1 = Expect<IsTrue<IsValidRank<"a">>>;
type _VR2 = Expect<IsTrue<IsValidRank<"i">>>;
type _VR3 = Expect<IsFalse<IsValidRank<"j">>>;

type _VS1 = Expect<IsTrue<IsValidSquare<"5e">>>;
type _VS2 = Expect<IsTrue<IsValidSquare<"1a">>>;
type _VS3 = Expect<IsTrue<IsValidSquare<"9i">>>;
type _VS4 = Expect<IsFalse<IsValidSquare<"0a">>>;
type _VS5 = Expect<IsFalse<IsValidSquare<"5j">>>;
type _VS6 = Expect<IsFalse<IsValidSquare<never>>>;

// RankToIndex / IndexToRank
type _RTI1 = Expect<Equal<RankToIndex<"a">, 1>>;
type _RTI2 = Expect<Equal<RankToIndex<"i">, 9>>;
type _ITR1 = Expect<Equal<IndexToRank<1>, "a">>;
type _ITR2 = Expect<Equal<IndexToRank<9>, "i">>;
type _ITR3 = Expect<Equal<IndexToRank<0>, never>>;
type _ITR4 = Expect<Equal<IndexToRank<10>, never>>;

// ShiftFile / ShiftRank
type _SF1 = Expect<Equal<ShiftFile<5, 0>, 5>>;
type _SF2 = Expect<Equal<ShiftFile<5, 1>, 6>>;
type _SF3 = Expect<Equal<ShiftFile<5, -4>, 1>>;
type _SF4 = Expect<Equal<ShiftFile<1, -1>, never>>;
type _SF5 = Expect<Equal<ShiftFile<9, 1>, never>>;
type _SF6 = Expect<Equal<ShiftFile<1, 8>, 9>>;
type _SF7 = Expect<Equal<ShiftFile<9, -8>, 1>>;

type _SR1 = Expect<Equal<ShiftRank<"e", 0>, "e">>;
type _SR2 = Expect<Equal<ShiftRank<"e", -1>, "d">>;
type _SR3 = Expect<Equal<ShiftRank<"e", 1>, "f">>;
type _SR4 = Expect<Equal<ShiftRank<"a", -1>, never>>;
type _SR5 = Expect<Equal<ShiftRank<"i", 1>, never>>;
type _SR6 = Expect<Equal<ShiftRank<"a", 8>, "i">>;
type _SR7 = Expect<Equal<ShiftRank<"i", -8>, "a">>;

// OffsetSquare / StepSquare / IsOffsetInBounds
type _Off1 = Expect<Equal<OffsetSquare<"5e", 0, -1>, "5d">>;
type _Off2 = Expect<Equal<OffsetSquare<"5e", 1, -2>, "6c">>; // 先手桂馬の左跳び
type _Off3 = Expect<Equal<OffsetSquare<"5e", -1, -2>, "4c">>; // 先手桂馬の右跳び
type _Off4 = Expect<Equal<OffsetSquare<"1a", -1, 0>, never>>;
type _Off5 = Expect<Equal<OffsetSquare<"1a", 0, -1>, never>>;
type _Off6 = Expect<Equal<OffsetSquare<"9i", 1, 0>, never>>;
type _Off7 = Expect<Equal<OffsetSquare<"9i", 0, 1>, never>>;

type _Step1 = Expect<Equal<StepSquare<"5e", DirUp>, "5d">>;
type _Step2 = Expect<Equal<StepSquare<"5e", DirDown>, "5f">>;
type _Step3 = Expect<Equal<StepSquare<"5e", DirLeft>, "6e">>;
type _Step4 = Expect<Equal<StepSquare<"5e", DirUpRight>, "4d">>;
type _Step5 = Expect<Equal<StepSquare<"1a", DirUp>, never>>;
type _Step6 = Expect<Equal<StepSquare<"5e", DirUp | DirLeft>, "5d" | "6e">>;
type _Step7 = Expect<Equal<StepSquare<"5e", never>, never>>;

type _InB1 = Expect<IsTrue<IsOffsetInBounds<"5e", 4, 4>>>;
type _InB2 = Expect<IsFalse<IsOffsetInBounds<"5e", 5, 0>>>;
type _InB3 = Expect<IsFalse<IsOffsetInBounds<"1a", -1, -1>>>;

// AbsDelta / SignDelta / FileDiff / RankDiff / Distance
type _Abs1 = Expect<Equal<AbsDelta<-8>, 8>>;
type _Abs2 = Expect<Equal<AbsDelta<0>, 0>>;
type _Abs3 = Expect<Equal<AbsDelta<5>, 5>>;

type _Sign1 = Expect<Equal<SignDelta<-3>, -1>>;
type _Sign2 = Expect<Equal<SignDelta<0>, 0>>;
type _Sign3 = Expect<Equal<SignDelta<7>, 1>>;

type _FD1 = Expect<Equal<FileDiff<"5e", "7e">, 2>>;
type _FD2 = Expect<Equal<FileDiff<"5e", "2e">, -3>>;
type _RD1 = Expect<Equal<RankDiff<"5e", "5a">, -4>>;
type _RD2 = Expect<Equal<RankDiff<"5e", "5i">, 4>>;

type _Cheb1 = Expect<Equal<ChebyshevDistance<"5e", "5e">, 0>>;
type _Cheb2 = Expect<Equal<ChebyshevDistance<"5e", "4d">, 1>>;
type _Cheb3 = Expect<Equal<ChebyshevDistance<"1a", "9i">, 8>>;
type _Cheb4 = Expect<Equal<ChebyshevDistance<"5e", "6c">, 2>>;

type _Manh1 = Expect<Equal<ManhattanDistance<"5e", "5e">, 0>>;
type _Manh2 = Expect<Equal<ManhattanDistance<"5e", "6c">, 3>>;
type _Manh3 = Expect<Equal<ManhattanDistance<"1a", "9i">, 16>>;

// DirectionBetween / SquaresBetween
type _Dir1 = Expect<Equal<DirectionBetween<"5e", "5a">, DirUp>>;
type _Dir2 = Expect<Equal<DirectionBetween<"5e", "5i">, DirDown>>;
type _Dir3 = Expect<Equal<DirectionBetween<"1a", "9i">, DirDownLeft>>;
type _Dir4 = Expect<Equal<DirectionBetween<"5e", "6c">, never>>; // 桂馬位置は一直線でない
type _Dir5 = Expect<Equal<DirectionBetween<"5e", "5e">, never>>;
type _Dir6 = Expect<Equal<DirectionBetween<"5a", never>, never>>;
type _Dir7 = Expect<Equal<DirectionBetween<"5e", "5a" | "5e">, DirUp>>;
type _Dir8 = Expect<
  Equal<DirectionBetween<"5e", "4d" | "6d">, DirUpRight | DirUpLeft>
>;

type _SqB1 = Expect<Equal<SquaresBetween<"5e", "5a">, ["5d", "5c", "5b"]>>;
type _SqB2 = Expect<Equal<SquaresBetween<"5e", "5d">, []>>;
type _SqB3 = Expect<Equal<SquaresBetween<"1a", "5e">, ["2b", "3c", "4d"]>>;
type _SqB4 = Expect<Equal<SquaresBetween<"5e", "6c">, never>>;
type _SqB5 = Expect<Equal<SquaresBetween<"5e", "5e">, never>>;
type _SqB6 = Expect<Equal<SquaresBetween<"5a", never>, never>>;
