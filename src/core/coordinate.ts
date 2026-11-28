import type { Add, Max } from "./arithmetic";

/**
 * 筋（1筋が右端、9筋が左端）。
 */
export type File = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/**
 * 段（a が一段/上端、i が九段/下端）。
 */
export type Rank = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i";

/**
 * USI 形式の盤面座標（1a〜9i の81マス）。
 */
export type Square = `${File}${Rank}`;

/**
 * 昇順の筋タプル（1〜9）。
 */
export type Files = readonly [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * 降順の筋タプル（9〜1、盤面表示や SFEN 用）。
 */
export type FilesDesc = readonly [9, 8, 7, 6, 5, 4, 3, 2, 1];

/**
 * 段タプル（a〜i）。
 */
export type Ranks = readonly ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

/**
 * 9×9 盤面上で取り得る座標差分。
 */
export type CoordDelta =
  | -8
  | -7
  | -6
  | -5
  | -4
  | -3
  | -2
  | -1
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8;

/**
 * 1マス分の単位移動量。
 */
export type StepDelta = -1 | 0 | 1;

/**
 * 8方向の単位ベクトル（[dFile, dRank]）。
 * dFile: +1 が左（9筋側）、-1 が右（1筋側）。
 * dRank: -1 が上（a段側 / 先手前方）、+1 が下（i段側 / 後手前方）。
 */
export type DirUp = readonly [0, -1];
export type DirDown = readonly [0, 1];
export type DirLeft = readonly [1, 0];
export type DirRight = readonly [-1, 0];
export type DirUpLeft = readonly [1, -1];
export type DirUpRight = readonly [-1, -1];
export type DirDownLeft = readonly [1, 1];
export type DirDownRight = readonly [-1, 1];

export type Direction =
  | DirUp
  | DirDown
  | DirLeft
  | DirRight
  | DirUpLeft
  | DirUpRight
  | DirDownLeft
  | DirDownRight;

type RankToIndexMap = {
  a: 1;
  b: 2;
  c: 3;
  d: 4;
  e: 5;
  f: 6;
  g: 7;
  h: 8;
  i: 9;
};

type IndexToRankMap = {
  1: "a";
  2: "b";
  3: "c";
  4: "d";
  5: "e";
  6: "f";
  7: "g";
  8: "h";
  9: "i";
};

/**
 * 1〜9 の座標インデックスに CoordDelta（文字列化キー）を加算する O(1) 対応表。範囲外は never。
 */
type ShiftIndexMap = {
  1: { "-8": never; "-7": never; "-6": never; "-5": never; "-4": never; "-3": never; "-2": never; "-1": never; "0": 1; "1": 2; "2": 3; "3": 4; "4": 5; "5": 6; "6": 7; "7": 8; "8": 9 };
  2: { "-8": never; "-7": never; "-6": never; "-5": never; "-4": never; "-3": never; "-2": never; "-1": 1; "0": 2; "1": 3; "2": 4; "3": 5; "4": 6; "5": 7; "6": 8; "7": 9; "8": never };
  3: { "-8": never; "-7": never; "-6": never; "-5": never; "-4": never; "-3": never; "-2": 1; "-1": 2; "0": 3; "1": 4; "2": 5; "3": 6; "4": 7; "5": 8; "6": 9; "7": never; "8": never };
  4: { "-8": never; "-7": never; "-6": never; "-5": never; "-4": never; "-3": 1; "-2": 2; "-1": 3; "0": 4; "1": 5; "2": 6; "3": 7; "4": 8; "5": 9; "6": never; "7": never; "8": never };
  5: { "-8": never; "-7": never; "-6": never; "-5": never; "-4": 1; "-3": 2; "-2": 3; "-1": 4; "0": 5; "1": 6; "2": 7; "3": 8; "4": 9; "5": never; "6": never; "7": never; "8": never };
  6: { "-8": never; "-7": never; "-6": never; "-5": 1; "-4": 2; "-3": 3; "-2": 4; "-1": 5; "0": 6; "1": 7; "2": 8; "3": 9; "4": never; "5": never; "6": never; "7": never; "8": never };
  7: { "-8": never; "-7": never; "-6": 1; "-5": 2; "-4": 3; "-3": 4; "-2": 5; "-1": 6; "0": 7; "1": 8; "2": 9; "3": never; "4": never; "5": never; "6": never; "7": never; "8": never };
  8: { "-8": never; "-7": 1; "-6": 2; "-5": 3; "-4": 4; "-3": 5; "-2": 6; "-1": 7; "0": 8; "1": 9; "2": never; "3": never; "4": never; "5": never; "6": never; "7": never; "8": never };
  9: { "-8": 1; "-7": 2; "-6": 3; "-5": 4; "-4": 5; "-3": 6; "-2": 7; "-1": 8; "0": 9; "1": never; "2": never; "3": never; "4": never; "5": never; "6": never; "7": never; "8": never };
};

/**
 * IndexDiffMap[From][To] = To - From の O(1) 対応表。
 */
type IndexDiffMap = {
  1: { 1: 0; 2: 1; 3: 2; 4: 3; 5: 4; 6: 5; 7: 6; 8: 7; 9: 8 };
  2: { 1: -1; 2: 0; 3: 1; 4: 2; 5: 3; 6: 4; 7: 5; 8: 6; 9: 7 };
  3: { 1: -2; 2: -1; 3: 0; 4: 1; 5: 2; 6: 3; 7: 4; 8: 5; 9: 6 };
  4: { 1: -3; 2: -2; 3: -1; 4: 0; 5: 1; 6: 2; 7: 3; 8: 4; 9: 5 };
  5: { 1: -4; 2: -3; 3: -2; 4: -1; 5: 0; 6: 1; 7: 2; 8: 3; 9: 4 };
  6: { 1: -5; 2: -4; 3: -3; 4: -2; 5: -1; 6: 0; 7: 1; 8: 2; 9: 3 };
  7: { 1: -6; 2: -5; 3: -4; 4: -3; 5: -2; 6: -1; 7: 0; 8: 1; 9: 2 };
  8: { 1: -7; 2: -6; 3: -5; 4: -4; 5: -3; 6: -2; 7: -1; 8: 0; 9: 1 };
  9: { 1: -8; 2: -7; 3: -6; 4: -5; 5: -4; 6: -3; 7: -2; 8: -1; 9: 0 };
};

type AbsDeltaMap = {
  "-8": 8;
  "-7": 7;
  "-6": 6;
  "-5": 5;
  "-4": 4;
  "-3": 3;
  "-2": 2;
  "-1": 1;
  "0": 0;
  "1": 1;
  "2": 2;
  "3": 3;
  "4": 4;
  "5": 5;
  "6": 6;
  "7": 7;
  "8": 8;
};

type SignDeltaMap = {
  "-8": -1;
  "-7": -1;
  "-6": -1;
  "-5": -1;
  "-4": -1;
  "-3": -1;
  "-2": -1;
  "-1": -1;
  "0": 0;
  "1": 1;
  "2": 1;
  "3": 1;
  "4": 1;
  "5": 1;
  "6": 1;
  "7": 1;
  "8": 1;
};

/**
 * 座標から筋を抽出する。
 */
export type FileOf<S extends Square> = S extends `${infer F extends File}${Rank}`
  ? F
  : never;

/**
 * 座標から段を抽出する。
 */
export type RankOf<S extends Square> = S extends `${File}${infer R extends Rank}`
  ? R
  : never;

/**
 * 筋と段から座標を生成する。範囲外なら never。
 */
export type MakeSquare<F, R> = [F] extends [never]
  ? never
  : [R] extends [never]
    ? never
    : [F] extends [File]
      ? [R] extends [Rank]
        ? `${F}${R}`
        : never
      : never;

/**
 * 有効な筋であるかを判定する。
 */
export type IsValidFile<F> = [F] extends [never]
  ? false
  : [F] extends [File]
    ? true
    : false;

/**
 * 有効な段であるかを判定する。
 */
export type IsValidRank<R> = [R] extends [never]
  ? false
  : [R] extends [Rank]
    ? true
    : false;

/**
 * 有効な盤面座標であるかを判定する。
 */
export type IsValidSquare<S> = [S] extends [never]
  ? false
  : [S] extends [Square]
    ? true
    : false;

/**
 * 段を 1〜9 の数値インデックスに変換する。
 */
export type RankToIndex<R extends Rank> = RankToIndexMap[R];

/**
 * 1〜9 の数値インデックスを段に変換する。範囲外は never。
 */
export type IndexToRank<N> = N extends keyof IndexToRankMap
  ? IndexToRankMap[N]
  : never;

/**
 * 筋を DF だけずらす。盤外なら never。
 */
export type ShiftFile<F extends File, DF extends CoordDelta> =
  ShiftIndexMap[F][`${DF}`];

/**
 * 段を DR だけずらす。盤外なら never。
 */
export type ShiftRank<R extends Rank, DR extends CoordDelta> =
  ShiftFile<RankToIndex<R>, DR> extends infer NextIdx
    ? [NextIdx] extends [never]
      ? never
      : IndexToRank<NextIdx>
    : never;

/**
 * 座標を (DF, DR) だけ移動させる。盤外なら never。
 */
export type OffsetSquare<
  S extends Square,
  DF extends CoordDelta,
  DR extends CoordDelta,
> = S extends `${infer F extends File}${infer R extends Rank}`
  ? ShiftFile<F, DF> extends infer NF
    ? [NF] extends [never]
      ? never
      : ShiftRank<R, DR> extends infer NR
        ? [NR] extends [never]
          ? never
          : NF extends File
            ? NR extends Rank
              ? `${NF}${NR}`
              : never
            : never
        : never
    : never
  : never;

/**
 * 座標を指定方向に 1 マス進める。盤外なら never。方向の Union に対しては安全に分配する。
 */
export type StepSquare<S extends Square, D extends Direction> =
  D extends readonly [infer DF extends CoordDelta, infer DR extends CoordDelta]
    ? OffsetSquare<S, DF, DR>
    : never;

/**
 * 座標を (DF, DR) 移動させた先が盤内であるかを判定する。
 */
export type IsOffsetInBounds<
  S extends Square,
  DF extends CoordDelta,
  DR extends CoordDelta,
> = [OffsetSquare<S, DF, DR>] extends [never] ? false : true;

/**
 * 座標差の絶対値を取得する。
 */
export type AbsDelta<D extends CoordDelta> = AbsDeltaMap[`${D}`];

/**
 * 座標差の符号（-1, 0, 1）を取得する。
 */
export type SignDelta<D extends CoordDelta> = SignDeltaMap[`${D}`];

/**
 * 2座標間の筋の差（FileOf<To> - FileOf<From>）。
 */
export type FileDiff<From extends Square, To extends Square> =
  IndexDiffMap[FileOf<From>][FileOf<To>];

/**
 * 2座標間の段の差（RankToIndex<RankOf<To>> - RankToIndex<RankOf<From>>）。
 */
export type RankDiff<From extends Square, To extends Square> =
  IndexDiffMap[RankToIndex<RankOf<From>>][RankToIndex<RankOf<To>>];

/**
 * 2座標間のチェビシェフ距離（玉の移動手数に相当）。
 */
export type ChebyshevDistance<From extends Square, To extends Square> = Max<
  AbsDelta<FileDiff<From, To>>,
  AbsDelta<RankDiff<From, To>>
>;

/**
 * 2座標間のマンハッタン距離。
 */
export type ManhattanDistance<From extends Square, To extends Square> = Add<
  AbsDelta<FileDiff<From, To>>,
  AbsDelta<RankDiff<From, To>>
>;

type DirectionBetweenSingle<From extends Square, To extends Square> = [
  From,
] extends [To]
  ? never
  : FileDiff<From, To> extends infer DF extends CoordDelta
    ? RankDiff<From, To> extends infer DR extends CoordDelta
      ? [DF] extends [0]
        ? readonly [0, SignDelta<DR>]
        : [DR] extends [0]
          ? readonly [SignDelta<DF>, 0]
          : AbsDelta<DF> extends AbsDelta<DR>
            ? readonly [SignDelta<DF>, SignDelta<DR>]
            : never
      : never
    : never;

/**
 * From から To への単位方向ベクトル（縦・横・斜めの同一直線上にある場合のみ）。
 * 同一マス・一直線上にない場合・never の場合は never。Union は個別に分配する。
 */
export type DirectionBetween<From extends Square, To extends Square> =
  From extends Square
    ? To extends Square
      ? DirectionBetweenSingle<From, To>
      : never
    : never;

type SquaresBetweenImpl<
  Curr extends Square,
  Target extends Square,
  Dir extends Direction,
  Acc extends readonly Square[] = [],
> = StepSquare<Curr, Dir> extends infer Next extends Square
  ? [Next] extends [never]
    ? never
    : Next extends Target
      ? Acc
      : SquaresBetweenImpl<Next, Target, Dir, [...Acc, Next]>
  : never;

/**
 * From と To の厳密に間にあるマスのタプルを取得する（From・To 自身は含まない）。
 * 隣接している場合は []、同一直線上にないか同一マス・never の場合は never。
 */
export type SquaresBetween<From extends Square, To extends Square> =
  From extends Square
    ? To extends Square
      ? DirectionBetweenSingle<From, To> extends infer Dir extends Direction
        ? [Dir] extends [never]
          ? never
          : SquaresBetweenImpl<From, To, Dir>
        : never
      : never
    : never;
