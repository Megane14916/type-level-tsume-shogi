import type { IsUnion } from "../core/types";
import type { Move, Position } from "../position/position";
import type { IsInCheckUnchecked } from "../rules/check";
import type { GenerateDefenseMovesTupleUnchecked } from "./defense-moves";

/**
 * 構造検証済み単一局面において手番側（玉方）が詰んでいるかを判定する（内部用）。
 * 条件: 手番側の玉に王手がかかっており、王手を解除する合法応手が 1 つも存在しないこと。
 * 応手生成結果が `never` の場合は空タプルと区別し、誤って詰みと判定せず `false` を返す。
 */
export type IsCheckmateUnchecked<P extends Position> =
  IsInCheckUnchecked<P["board"], P["turn"]> extends true
    ? GenerateDefenseMovesTupleUnchecked<P> extends infer Moves extends readonly Move[]
      ? [Moves] extends [never]
        ? false
        : [Moves] extends [readonly []]
          ? true
          : false
      : false
    : false;

/**
 * 単一局面において手番側が詰んでいるかを判定する。
 * 不正／Union 局面の場合は `false`。
 */
export type IsCheckmate<P extends Position> = [P] extends [never]
  ? false
  : IsUnion<P> extends true
    ? false
    : [P["board"]] extends [never]
      ? false
      : [P["hands"]] extends [never]
        ? false
        : [P["turn"]] extends [never]
          ? false
          : IsUnion<P["board"]> extends true
            ? false
            : IsUnion<P["hands"]> extends true
              ? false
              : IsUnion<P["turn"]> extends true
                ? false
                : IsCheckmateUnchecked<P>;
