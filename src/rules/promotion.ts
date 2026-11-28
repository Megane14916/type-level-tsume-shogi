import type { RankOf, Square } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type {
  CanPromote,
  Piece,
  PieceSide,
  Side,
} from "../position/piece";

/**
 * 指定手番の敵陣段（先手: a/b/c、後手: g/h/i）。
 */
export type PromotionRank<S extends Side> = [S] extends [never]
  ? never
  : [S] extends ["b"]
    ? "a" | "b" | "c"
    : [S] extends ["w"]
      ? "g" | "h" | "i"
      : never;

/**
 * 指定マスが指定手番の敵陣内にあるかを判定する。
 */
export type IsInPromotionZone<S extends Square, By extends Side> = [S] extends [
  never,
]
  ? false
  : [By] extends [never]
    ? false
    : IsUnion<S> extends true
      ? false
      : IsUnion<By> extends true
        ? false
        : RankOf<S> extends PromotionRank<By>
          ? true
          : false;

/**
 * 駒の移動先が「行き所のない駒」となり強制成りが必要かを判定する。
 * - 先手: 歩・香の 1 段目 (a)、桂の 1-2 段目 (a/b)
 * - 後手: 歩・香の 9 段目 (i)、桂の 8-9 段目 (h/i)
 */
export type MustPromoteMove<P extends Piece, To extends Square> = [P] extends [
  never,
]
  ? false
  : [To] extends [never]
    ? false
    : IsUnion<P> extends true
      ? false
      : IsUnion<To> extends true
        ? false
        : [P] extends ["bP" | "bL"]
          ? [RankOf<To>] extends ["a"]
            ? true
            : false
          : [P] extends ["bN"]
            ? [RankOf<To>] extends ["a" | "b"]
              ? true
              : false
            : [P] extends ["wP" | "wL"]
              ? [RankOf<To>] extends ["i"]
                ? true
                : false
              : [P] extends ["wN"]
                ? [RankOf<To>] extends ["h" | "i"]
                  ? true
                  : false
                : false;

/**
 * 駒の移動において成りが選択可能かを判定する。
 * 成れる駒であり、移動元または移動先のいずれかが敵陣内であれば `true`。
 */
export type CanPromoteMove<
  P extends Piece,
  From extends Square,
  To extends Square,
> = [P] extends [never]
  ? false
  : [From] extends [never]
    ? false
    : [To] extends [never]
      ? false
      : IsUnion<P> extends true
        ? false
        : IsUnion<From> extends true
          ? false
          : IsUnion<To> extends true
            ? false
            : CanPromote<P> extends true
              ? IsInPromotionZone<From, PieceSide<P>> extends true
                ? true
                : IsInPromotionZone<To, PieceSide<P>>
              : false;

/**
 * 移動に対して合法な成りフラグ（`true` / `false` / `true | false`）を返す。
 * - 強制成り: `true`
 * - 任意成り: `true | false`
 * - 成り不可: `false`
 */
export type PromotionOptions<
  P extends Piece,
  From extends Square,
  To extends Square,
> = [P] extends [never]
  ? never
  : [From] extends [never]
    ? never
    : [To] extends [never]
      ? never
      : IsUnion<P> extends true
        ? never
        : IsUnion<From> extends true
          ? never
          : IsUnion<To> extends true
            ? never
            : MustPromoteMove<P, To> extends true
              ? true
              : CanPromoteMove<P, From, To> extends true
                ? true | false
                : false;
