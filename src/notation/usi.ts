import type { File, Rank, Square } from "../core/coordinate";
import type { IsUnion } from "../core/types";
import type { HandKind } from "../position/piece";
import type {
  BoardMove,
  DropMove,
  Move,
  NormalizePosition,
  Position,
} from "../position/position";
import type { ApplyMoveUnchecked } from "../rules/apply";

/**
 * USI 形式の指し手文字列リテラル型（例: "7g7f", "2b3c+", "G*5b"）。
 */
export type USIMove =
  | `${Square}${Square}`
  | `${Square}${Square}+`
  | `${HandKind}*${Square}`;

type IsValidSingleMove<M extends Move> = [M] extends [never]
  ? false
  : IsUnion<M> extends true
    ? false
    : [M["kind"]] extends [never]
      ? false
      : [M] extends [BoardMove]
        ? [Exclude<keyof M, keyof BoardMove>] extends [never]
          ? [M["from"]] extends [never]
            ? false
            : [M["to"]] extends [never]
              ? false
              : [M["promote"]] extends [never]
                ? false
                : IsUnion<M["from"]> extends true
                  ? false
                  : IsUnion<M["to"]> extends true
                    ? false
                    : IsUnion<M["promote"]> extends true
                      ? false
                      : [M["from"]] extends [M["to"]]
                        ? false
                        : true
          : false
        : [M] extends [DropMove]
          ? [Exclude<keyof M, keyof DropMove>] extends [never]
            ? [M["piece"]] extends [never]
              ? false
              : [M["to"]] extends [never]
                ? false
                : IsUnion<M["piece"]> extends true
                  ? false
                  : IsUnion<M["to"]> extends true
                    ? false
                    : true
            : false
          : false;

/**
 * 単一の構造化 `Move` を USI 形式の文字列リテラル型へ変換する。
 * `never`・Union・余剰キー・フィールドが Union/`never` の場合は `never`。
 */
export type MoveToUSI<M extends Move> = IsValidSingleMove<M> extends true
  ? [M] extends [BoardMove]
    ? [M["promote"]] extends [true]
      ? `${M["from"]}${M["to"]}+`
      : `${M["from"]}${M["to"]}`
    : [M] extends [DropMove]
      ? `${M["piece"]}*${M["to"]}`
      : never
  : never;

type MovesToUSIImpl<
  T extends readonly Move[],
  Acc extends readonly USIMove[] = [],
> = T extends readonly []
  ? Acc
  : T extends readonly [
        infer M extends Move,
        ...infer Rest extends readonly Move[],
      ]
    ? MoveToUSI<M> extends infer U extends USIMove
      ? [U] extends [never]
        ? never
        : MovesToUSIImpl<Rest, [...Acc, U]>
      : never
    : never;

/**
 * 指し手タプル `readonly Move[]` を USI 文字列タプルへ変換する（末尾再帰）。
 * 非タプル配列・オプショナル要素付きタプル・Union・`never` は `never`。
 */
export type MovesToUSI<T extends readonly Move[]> = [T] extends [never]
  ? never
  : IsUnion<T> extends true
    ? never
    : number extends T["length"]
      ? never
      : IsUnion<T["length"]> extends true
        ? never
        : MovesToUSIImpl<T>;

/**
 * 単一の USI 指し手文字列（例: "7g7f", "2b3c+", "G*5b"）を構造化 `Move` へ変換する。
 * 不正な文字列・同一マス移動・広い `string`・Union・`never` の場合は `never`。
 */
export type ParseUSIMove<S extends string> = [S] extends [never]
  ? never
  : string extends S
    ? never
    : IsUnion<S> extends true
      ? never
      : S extends `${infer K extends HandKind}*${infer F extends File}${infer R extends Rank}`
        ? { kind: "drop"; piece: K; to: `${F}${R}` }
        : S extends `${infer F1 extends File}${infer R1 extends Rank}${infer F2 extends File}${infer R2 extends Rank}${infer Tail}`
          ? [`${F1}${R1}`] extends [`${F2}${R2}`]
            ? never
            : Tail extends ""
              ? {
                  kind: "move";
                  from: `${F1}${R1}`;
                  to: `${F2}${R2}`;
                  promote: false;
                }
              : Tail extends "+"
                ? {
                    kind: "move";
                    from: `${F1}${R1}`;
                    to: `${F2}${R2}`;
                    promote: true;
                  }
                : never
          : never;

type ResolveMoveInput<M extends Move | string> = [M] extends [never]
  ? never
  : IsUnion<M> extends true
    ? never
    : [M] extends [Move]
      ? IsValidSingleMove<M> extends true
        ? M
        : never
      : [M] extends [string]
        ? ParseUSIMove<M>
        : never;

type ApplyMovesImpl<
  P extends Position,
  Moves extends readonly (Move | string)[],
> = Moves extends readonly []
  ? P
  : Moves extends readonly [
        infer M extends Move | string,
        ...infer Rest extends readonly (Move | string)[],
      ]
    ? ResolveMoveInput<M> extends infer Resolved extends Move
      ? [Resolved] extends [never]
        ? never
        : ApplyMoveUnchecked<P, Resolved> extends infer NextPos extends Position
          ? [NextPos] extends [never]
            ? never
            : ApplyMovesImpl<NextPos, Rest>
          : never
      : never
    : never;

/**
 * 構造化 `Move` または USI 文字列のタプルを先頭から順に適用した途中／最終局面を返す。
 * 入口で `NormalizePosition` により開始局面を構造検証し、各手は `ApplyMove` 相当の駒操作で適用する。
 * 不正な開始局面・不正な指し手・適用不能な手順・Union・オプショナル要素付きタプル・非タプル配列の場合は `never`。
 */
export type ApplyMoves<
  P extends Position,
  Moves extends readonly (Move | string)[],
> = [Moves] extends [never]
  ? never
  : IsUnion<Moves> extends true
    ? never
    : number extends Moves["length"]
      ? never
      : IsUnion<Moves["length"]> extends true
        ? never
        : NormalizePosition<P> extends infer NormP extends Position
          ? [NormP] extends [never]
            ? never
            : ApplyMovesImpl<NormP, Moves>
          : never;
