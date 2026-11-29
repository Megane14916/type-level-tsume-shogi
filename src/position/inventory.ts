import type { Add, Inc, Lte, Sub } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { File, Files, Rank, Ranks } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { Board, IsValidBoardInput } from "./board";
import type { Hand, IsValidHandInput } from "./hand";
import type {
  BaseKind,
  DemoteKind,
  HandKind,
  Opponent,
  Piece,
  PieceKindOf,
  PieceSide,
  Side,
} from "./piece";
import type {
  IsValidHandsStructure,
  IsValidTurn,
  Position,
  UpdateHand,
} from "./position";

/**
 * 本将棋における各基本駒種の総枚数上限。
 */
export type PieceLimits = {
  P: 18;
  L: 4;
  N: 4;
  S: 4;
  G: 4;
  B: 2;
  R: 2;
  K: 2;
};

/**
 * 各基本駒種の枚数集計結果。
 */
export type Inventory = {
  [K in BaseKind]: number;
};

type CountKindInRank<
  B extends Board,
  R extends Rank,
  K extends BaseKind,
  S extends Side,
  Fs extends readonly File[] = Files,
  Acc extends number = 0,
> = Fs extends readonly [
  infer F extends File,
  ...infer Rest extends readonly File[],
]
  ? `${F}${R}` extends keyof B
    ? [B[`${F}${R}`]] extends [never]
      ? CountKindInRank<B, R, K, S, Rest, Acc>
      : [B[`${F}${R}`]] extends [Piece]
        ? [PieceSide<B[`${F}${R}`]>] extends [S]
          ? [DemoteKind<PieceKindOf<B[`${F}${R}`]>>] extends [K]
            ? CountKindInRank<B, R, K, S, Rest, Inc<Acc>>
            : CountKindInRank<B, R, K, S, Rest, Acc>
          : CountKindInRank<B, R, K, S, Rest, Acc>
        : CountKindInRank<B, R, K, S, Rest, Acc>
    : CountKindInRank<B, R, K, S, Rest, Acc>
  : Acc;

type CountKindAcrossRanks<
  B extends Board,
  K extends BaseKind,
  S extends Side,
  Rs extends readonly Rank[] = Ranks,
  Acc extends number = 0,
> = Rs extends readonly [
  infer R extends Rank,
  ...infer Rest extends readonly Rank[],
]
  ? CountKindInRank<B, R, K, S> extends infer RankCount extends number
    ? CountKindAcrossRanks<B, K, S, Rest, Add<Acc, RankCount>>
    : never
  : Acc;

/**
 * 単一盤上にある指定基本駒種（成駒を含む）の枚数を数える。
 * `S` を指定するとその所有者の駒のみを数える。盤面または `K` が Union・`never` の場合は `never`。
 */
export type CountBaseKindOnBoard<
  B extends Board,
  K extends BaseKind,
  S extends Side = Side,
> = [B] extends [never]
  ? never
  : [K] extends [never]
    ? never
    : [S] extends [never]
      ? never
      : IsUnion<B> extends true
        ? never
        : IsUnion<K> extends true
          ? never
          : CountKindAcrossRanks<B, K, S>;

/**
 * 単一盤上のすべての基本駒種の枚数を集計する。
 */
export type CountBoardInventory<B extends Board> = [B] extends [never]
  ? never
  : IsUnion<B> extends true
    ? never
    : {
        [K in BaseKind]: CountBaseKindOnBoard<B, K>;
      };

type CountPositionInventoryUnchecked<P extends Position> = {
  [K in BaseKind]: K extends HandKind
    ? Add<
        Add<CountBaseKindOnBoard<P["board"], K>, P["hands"]["b"][K]>,
        P["hands"]["w"][K]
      >
    : CountBaseKindOnBoard<P["board"], K>;
};

/**
 * 単一局面全体（盤上＋双方の持ち駒）における各基本駒種の総枚数を集計する。
 * 盤面・持ち駒・局面が `never`・Union・構造不正の場合は `never`。
 */
export type CountPositionInventory<P extends Position> = [P] extends [never]
  ? never
  : IsUnion<P> extends true
    ? never
    : All<
          [IsValidBoardInput<P["board"]>, IsValidHandsStructure<P["hands"]>]
        > extends true
      ? CountPositionInventoryUnchecked<P>
      : never;

/**
 * 構造検証済みの単一持ち駒について、駒種ごとの有限上限を超過していないかを
 * 盤面集計や加算に先立って O(桁数) で高速に事前判定する。
 */
type IsHandWithinPieceLimitsUnchecked<H extends Hand> = All<
  [
    Lte<H["P"], PieceLimits["P"]>,
    Lte<H["L"], PieceLimits["L"]>,
    Lte<H["N"], PieceLimits["N"]>,
    Lte<H["S"], PieceLimits["S"]>,
    Lte<H["G"], PieceLimits["G"]>,
    Lte<H["B"], PieceLimits["B"]>,
    Lte<H["R"], PieceLimits["R"]>,
  ]
>;

/**
 * 構造検証済みの単一局面に対して駒枚数上限のみを判定する内部ヘルパー。
 * まず双方の持ち駒が各駒種の有限上限内であることを事前確認し、極端な枚数入力を即座に拒否した上で
 * 盤上と双方持ち駒の総枚数および玉枚数上限（各手番最大1枚）を検証する。
 */
export type IsInventoryWithinLimitsUnchecked<P extends Position> = All<
  [
    IsHandWithinPieceLimitsUnchecked<P["hands"]["b"]>,
    IsHandWithinPieceLimitsUnchecked<P["hands"]["w"]>,
  ]
> extends true
  ? CountPositionInventoryUnchecked<P> extends infer Inv extends Inventory
    ? All<
        [
          Lte<Inv["P"], PieceLimits["P"]>,
          Lte<Inv["L"], PieceLimits["L"]>,
          Lte<Inv["N"], PieceLimits["N"]>,
          Lte<Inv["S"], PieceLimits["S"]>,
          Lte<Inv["G"], PieceLimits["G"]>,
          Lte<Inv["B"], PieceLimits["B"]>,
          Lte<Inv["R"], PieceLimits["R"]>,
          Lte<Inv["K"], PieceLimits["K"]>,
          Lte<CountBaseKindOnBoard<P["board"], "K", "b">, 1>,
          Lte<CountBaseKindOnBoard<P["board"], "K", "w">, 1>,
        ]
      > extends infer Result
      ? [Result] extends [never]
        ? false
        : [Result] extends [true]
          ? true
          : false
      : false
    : false
  : false;

/**
 * 単一局面全体の駒枚数が本将棋の総枚数上限（および玉は各手番最大1枚）以内かを判定する。
 * 不正な持ち駒・Union・`never` を含む場合は `false` を返す。
 */
export type IsInventoryWithinLimits<P extends Position> = [P] extends [never]
  ? false
  : IsUnion<P> extends true
    ? false
    : All<
          [IsValidBoardInput<P["board"]>, IsValidHandsStructure<P["hands"]>]
        > extends true
      ? IsInventoryWithinLimitsUnchecked<P>
      : false;

type RemainingHandRaw<B extends Board, AttackerHand extends Hand> = {
  [K in HandKind]: Sub<
    PieceLimits[K],
    Add<CountBaseKindOnBoard<B, K>, AttackerHand[K]>
  >;
};

type HasNeverValue<T extends Record<HandKind, number>> = [
  {
    [K in HandKind]: [T[K]] extends [never] ? true : never;
  }[HandKind],
] extends [never]
  ? false
  : true;

/**
 * 詰将棋用に、単一盤上の駒と攻め方の単一持ち駒を差し引いた残りの駒を計算する。
 * いずれかの駒種が上限を超過している場合、または不正な入力（Union・構造不正等）の場合は `never`。
 */
export type ComputeRemainingHand<
  B extends Board,
  AttackerHand extends Hand,
> = All<[IsValidBoardInput<B>, IsValidHandInput<AttackerHand>]> extends true
  ? IsHandWithinPieceLimitsUnchecked<AttackerHand> extends true
    ? RemainingHandRaw<B, AttackerHand> extends infer Raw extends Record<
        HandKind,
        number
      >
      ? HasNeverValue<Raw> extends true
        ? never
        : {
              P: Raw["P"];
              L: Raw["L"];
              N: Raw["N"];
              S: Raw["S"];
              G: Raw["G"];
              B: Raw["B"];
              R: Raw["R"];
            } extends infer R
          ? { [K in keyof R]: R[K] }
          : never
      : never
    : never
  : never;

/**
 * 妥当性検証済み（構造・手番・双方持ち駒の個別上限および盤上＋双方持ち駒の総枚数上限が
 * `ValidatePosition` 等で既に検証済み）の単一局面に対し、玉方の持ち駒を残り駒で補完する内部用高速ヘルパー。
 *
 * 前提条件:
 * - `P` は `ValidatePosition` を通過した正規化済み単一局面であること（玉方の既存持ち駒が
 *   不正値・上限超過でないことは呼び出し側の検証で保証済み）。
 * - 残り駒は盤上と攻め方持ち駒のみから算出し、玉方の既存持ち駒を残り駒で置き換える。
 * - `src/index.ts` からは非公開とする。
 */
export type FillDefenderHandUnchecked<
  P extends Position,
  Defender extends Side = "w",
> = RemainingHandRaw<
  P["board"],
  P["hands"][Opponent<Defender>]
> extends infer Raw extends Record<HandKind, number>
  ? HasNeverValue<Raw> extends true
    ? never
    : ({
          P: Raw["P"];
          L: Raw["L"];
          N: Raw["N"];
          S: Raw["S"];
          G: Raw["G"];
          B: Raw["B"];
          R: Raw["R"];
        } extends infer R
        ? { [K in keyof R]: R[K] }
        : never) extends infer Remaining extends Hand
      ? [Remaining] extends [never]
        ? never
        : UpdateHand<P, Defender, Remaining>
      : never
  : never;

/**
 * 詰将棋用に単一局面の玉方持ち駒を残り駒で補完する公開 API。
 *
 * 契約:
 * - 入力局面 `P` の構造（盤面・双方持ち駒・手番・余剰キー・Union・`never`）に加えて、
 *   攻め方・玉方それぞれの持ち駒枚数上限および盤上＋双方持ち駒の総枚数上限（`IsInventoryWithinLimitsUnchecked`）を検証する。
 * - 不正な玉方の持ち駒（例: 駒種上限超過や総枚数超過）を残り駒の上書きによって隠蔽せず `never` を返す。
 * - デフォルトの玉方は後手 (`"w"`)。先手を玉方とする場合は `Defender = "b"` を明示指定する。
 */
export type FillDefenderHand<
  P extends Position,
  Defender extends Side = "w",
> = [P] extends [never]
  ? never
  : [Defender] extends [never]
    ? never
    : IsUnion<P> extends true
      ? never
      : IsUnion<Defender> extends true
        ? never
        : [Exclude<keyof P, "board" | "hands" | "turn">] extends [never]
          ? All<
              [
                IsValidTurn<P["turn"]>,
                IsValidBoardInput<P["board"]>,
                IsValidHandsStructure<P["hands"]>,
              ]
            > extends true
            ? IsInventoryWithinLimitsUnchecked<P> extends true
              ? FillDefenderHandUnchecked<P, Defender>
              : never
            : never
          : never;
