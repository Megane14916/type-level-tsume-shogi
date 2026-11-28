import type { IsUnion } from "../core/types";
import type { Board, MovePiece, PutPiece } from "../position/board";
import type { CaptureToHand, Hand, RemoveFromHand } from "../position/hand";
import type {
  IsKing,
  Opponent,
  Piece,
  PieceSide,
  Side,
} from "../position/piece";
import type { BoardMove, DropMove, Move, Position } from "../position/position";

type ApplyBoardMoveUnchecked<
  P extends Position,
  M extends BoardMove,
  Turn extends Side = P["turn"],
> = M["from"] extends keyof P["board"]
  ? [P["board"][M["from"]]] extends [never]
    ? never
    : [P["board"][M["from"]]] extends [Piece]
      ? [PieceSide<P["board"][M["from"]]>] extends [Turn]
        ? M["to"] extends keyof P["board"]
          ? [P["board"][M["to"]]] extends [never]
            ? never
            : [P["board"][M["to"]]] extends [undefined]
              ? // 移動先に明示的 undefined のみがある場合（空きマス扱い）
                MovePiece<
                    P["board"],
                    M["from"],
                    M["to"],
                    M["promote"]
                  > extends infer NextBoard extends Board
                ? [NextBoard] extends [never]
                  ? never
                  : {
                      board: NextBoard;
                      hands: P["hands"];
                      turn: Opponent<Turn>;
                    }
                : never
              : [P["board"][M["to"]]] extends [Piece]
                ? [PieceSide<P["board"][M["to"]]>] extends [Turn]
                  ? never
                  : IsKing<P["board"][M["to"]]> extends true
                    ? never
                    : MovePiece<
                          P["board"],
                          M["from"],
                          M["to"],
                          M["promote"]
                        > extends infer NextBoard extends Board
                      ? [NextBoard] extends [never]
                        ? never
                        : CaptureToHand<
                              P["hands"][Turn],
                              P["board"][M["to"]]
                            > extends infer NextHand extends Hand
                          ? [NextHand] extends [never]
                            ? never
                            : {
                                board: NextBoard;
                                hands: {
                                  b: [Turn] extends ["b"]
                                    ? NextHand
                                    : P["hands"]["b"];
                                  w: [Turn] extends ["w"]
                                    ? NextHand
                                    : P["hands"]["w"];
                                };
                                turn: Opponent<Turn>;
                              }
                          : never
                      : never
                : never
          : // 移動先が空マス
            MovePiece<
                P["board"],
                M["from"],
                M["to"],
                M["promote"]
              > extends infer NextBoard extends Board
            ? [NextBoard] extends [never]
              ? never
              : {
                  board: NextBoard;
                  hands: P["hands"];
                  turn: Opponent<Turn>;
                }
            : never
        : never
      : never
  : never;

type ApplyDropMoveCore<
  P extends Position,
  M extends DropMove,
  Turn extends Side = P["turn"],
> = RemoveFromHand<
  P["hands"][Turn],
  M["piece"],
  1
> extends infer NextHand extends Hand
  ? [NextHand] extends [never]
    ? never
    : PutPiece<
          P["board"],
          M["to"],
          `${Turn}${M["piece"]}`
        > extends infer NextBoard extends Board
      ? [NextBoard] extends [never]
        ? never
        : {
            board: NextBoard;
            hands: {
              b: [Turn] extends ["b"] ? NextHand : P["hands"]["b"];
              w: [Turn] extends ["w"] ? NextHand : P["hands"]["w"];
            };
            turn: Opponent<Turn>;
          }
      : never
  : never;

type ApplyDropMoveUnchecked<
  P extends Position,
  M extends DropMove,
  Turn extends Side = P["turn"],
> = M["to"] extends keyof P["board"]
  ? [P["board"][M["to"]]] extends [never]
    ? never
    : [P["board"][M["to"]]] extends [undefined]
      ? ApplyDropMoveCore<P, M, Turn>
      : never
  : ApplyDropMoveCore<P, M, Turn>;

/**
 * 構造検証済みの単一局面・単一指し手に対する内部用高速適用ヘルパー。
 */
export type ApplyMoveUnchecked<P extends Position, M extends Move> = [
  M["kind"],
] extends [never]
  ? never
  : [M] extends [BoardMove]
    ? ApplyBoardMoveUnchecked<P, M>
    : [M] extends [DropMove]
      ? ApplyDropMoveUnchecked<P, M>
      : never;

/**
 * 単一局面・単一の指し手を受け取り、盤面・持ち駒・手番を更新した次の局面を返す。
 * 移動元に自駒がない、自駒を取る、玉を取る、持ち駒不足、空きマス以外に打つ、成れない駒を成る、
 * 引数や局面内部フィールドが `never` / Union の場合は `never`。
 * 合法性検証（王手放置・二歩・打ち歩詰め等）は `IsLegalMove` / `GenerateLegalMoves` が担う。
 */
export type ApplyMove<P extends Position, M extends Move> = [P] extends [never]
  ? never
  : [M] extends [never]
    ? never
    : IsUnion<P> extends true
      ? never
      : IsUnion<M> extends true
        ? never
        : [P["board"]] extends [never]
          ? never
          : [P["hands"]] extends [never]
            ? never
            : [P["turn"]] extends [never]
              ? never
              : IsUnion<P["board"]> extends true
                ? never
                : IsUnion<P["hands"]> extends true
                  ? never
                  : IsUnion<P["turn"]> extends true
                    ? never
                    : ApplyMoveUnchecked<P, M>;
