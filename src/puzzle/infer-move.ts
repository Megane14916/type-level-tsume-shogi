import type { Square } from "../core/coordinate";
import type { Equal, IsUnion } from "../core/types";
import type {
  DiagramParseError,
  ParseDiagramOutcome,
  ParseDiagramRaw,
} from "../notation/diagram";
import type {
  PositionResolveOptions,
  ResolvePositionOutcomeInternal,
  SFENParseError,
} from "../notation/sfen";
import type { MoveToUSI, USIMove } from "../notation/usi";
import type {
  Board,
  IsValidBoardInput,
  NormalizeBoardUnchecked,
} from "../position/board";
import type { HasInHand } from "../position/hand";
import type {
  HandKind,
  Piece,
  PieceSide,
  PromotePiece,
  Side,
} from "../position/piece";
import type {
  BoardMove,
  DropMove,
  Move,
  NormalizePosition,
  Position,
} from "../position/position";
import type { ValidationError } from "../position/validate";
import type { ApplyMoveUnchecked } from "../rules/apply";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  IsDoublePawnDrop,
  IsDropPawnMate,
  IsImmobileDrop,
} from "../rules/drop";
import type { IsLegalMove } from "../rules/legal";
import type { PieceDestinationsFrom } from "../rules/movement";
import type { PromotionOptions } from "../rules/promotion";
import type {
  FormatDiagramErrorMessage,
  FormatMoveInferenceErrorMessage,
  MoveInferenceError,
} from "./types";

/**
 * 指し手推定の詳細結果。
 */
export type InferMoveOutcomeResult =
  | {
      ok: true;
      move: Move;
      usi: USIMove;
      nextPosition: Position;
    }
  | {
      ok: false;
      reason: MoveInferenceError | DiagramParseError;
      message: string;
    };

type RawPieceAt<B extends Board, Sq extends Square> = Sq extends keyof B
  ? [B[Sq]] extends [never]
    ? undefined
    : [B[Sq]] extends [Piece]
      ? B[Sq]
      : undefined
  : undefined;

/**
 * 2つの盤面の間で駒の有無・種類が異なるマス集合を O(|占有マス|) で抽出する。
 * 81 マス全走査を避け、占有マスの和集合のみを比較する。
 */
type DiffSquares<B1 extends Board, B2 extends Board> = {
  [K in (keyof B1 | keyof B2) & Square]: Equal<
    RawPieceAt<B1, K>,
    RawPieceAt<B2, K>
  > extends true
    ? never
    : K;
}[(keyof B1 | keyof B2) & Square];

/**
 * 変化マスのうち、`AfterBoard` で空きマスになったマス（＝移動元候補）。
 */
type EmptiedSquares<
  Changed extends Square,
  AfterBoard extends Board,
> = {
  [K in Changed]: [RawPieceAt<AfterBoard, K>] extends [undefined] ? K : never;
}[Changed];

/**
 * 変化マスのうち、`AfterBoard` で駒が存在するマス（＝移動先／打ち先候補）。
 */
type OccupiedAfterSquares<
  Changed extends Square,
  AfterBoard extends Board,
> = {
  [K in Changed]: [RawPieceAt<AfterBoard, K>] extends [Piece] ? K : never;
}[Changed];

type IsAny<T> = Equal<T, any>;

type MapInferSFENError<E extends SFENParseError> =
  E extends ValidationError ? E : "invalid-position";

type DiagnoseIllegalDrop<
  BeforePos extends Position,
  M extends DropMove,
  Turn extends Side = BeforePos["turn"],
> = HasInHand<BeforePos["hands"][Turn], M["piece"]> extends false
  ? "missing-hand-piece"
  : IsImmobileDrop<Turn, M["piece"], M["to"]> extends true
    ? "immobile-drop"
    : ([M["piece"]] extends ["P"]
        ? IsDoublePawnDrop<BeforePos["board"], Turn, M["to"]>
        : false) extends true
      ? "double-pawn"
      : (ApplyMoveUnchecked<BeforePos, M> extends infer NextPos extends Position
            ? IsInCheckUnchecked<NextPos["board"], Turn>
            : false) extends true
        ? IsInCheckUnchecked<BeforePos["board"], Turn> extends true
          ? "check-not-resolved"
          : "leaves-king-in-check"
        : ([M["piece"]] extends ["P"]
            ? IsDropPawnMate<BeforePos["board"], Turn, M["to"]>
            : false) extends true
          ? "drop-pawn-mate"
          : "illegal-drop";

type DiagnoseIllegalBoardMove<
  BeforePos extends Position,
  M extends BoardMove,
  MovedPiece extends Piece,
  Turn extends Side = BeforePos["turn"],
> = M["to"] extends PieceDestinationsFrom<BeforePos["board"], M["from"], MovedPiece>
  ? M["promote"] extends PromotionOptions<MovedPiece, M["from"], M["to"]>
    ? IsInCheckUnchecked<BeforePos["board"], Turn> extends true
      ? "check-not-resolved"
      : "leaves-king-in-check"
    : [M["promote"]] extends [true]
      ? "illegal-promotion"
      : "mandatory-promotion"
  : "illegal-piece-movement";

type FinalizeCandidateMove<
  BeforePos extends Position,
  AfterBoard extends Board,
  M extends Move,
  MovedPiece extends Piece | undefined,
  Ply extends number,
> = IsLegalMove<BeforePos, M> extends true
  ? ApplyMoveUnchecked<BeforePos, M> extends infer NextPos extends Position
    ? [NextPos] extends [never]
      ? {
          ok: false;
          reason: "illegal-move";
          message: FormatMoveInferenceErrorMessage<"illegal-move", Ply>;
        }
      : Equal<
            NormalizeBoardUnchecked<NextPos["board"]>,
            NormalizeBoardUnchecked<AfterBoard>
          > extends true
        ? MoveToUSI<M> extends infer USI extends USIMove
          ? [USI] extends [never]
            ? {
                ok: false;
                reason: "illegal-move";
                message: FormatMoveInferenceErrorMessage<"illegal-move", Ply>;
              }
            : {
                ok: true;
                move: M;
                usi: USI;
                nextPosition: NextPos;
              }
          : {
              ok: false;
              reason: "illegal-move";
              message: FormatMoveInferenceErrorMessage<"illegal-move", Ply>;
            }
        : {
            ok: false;
            reason: "invalid-board-transition";
            message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
          }
    : {
        ok: false;
        reason: "illegal-move";
        message: FormatMoveInferenceErrorMessage<"illegal-move", Ply>;
      }
  : ([M] extends [DropMove]
      ? DiagnoseIllegalDrop<BeforePos, M>
      : [M] extends [BoardMove]
        ? [MovedPiece] extends [Piece]
          ? DiagnoseIllegalBoardMove<BeforePos, M, MovedPiece>
          : "illegal-move"
        : "illegal-move") extends infer Err extends MoveInferenceError
    ? {
        ok: false;
        reason: Err;
        message: FormatMoveInferenceErrorMessage<Err, Ply>;
      }
    : {
        ok: false;
        reason: "illegal-move";
        message: FormatMoveInferenceErrorMessage<"illegal-move", Ply>;
      };

type InferDropCandidate<
  BeforePos extends Position,
  AfterBoard extends Board,
  ToSq extends Square,
  Ply extends number,
  Turn extends Side = BeforePos["turn"],
> = [RawPieceAt<BeforePos["board"], ToSq>] extends [undefined]
  ? RawPieceAt<AfterBoard, ToSq> extends infer Added extends Piece
    ? [PieceSide<Added>] extends [Turn]
      ? Added extends `${Turn}${infer K extends HandKind}`
        ? FinalizeCandidateMove<
            BeforePos,
            AfterBoard,
            { kind: "drop"; piece: K; to: ToSq },
            undefined,
            Ply
          >
        : {
            ok: false;
            reason: "invalid-drop-piece";
            message: FormatMoveInferenceErrorMessage<"invalid-drop-piece", Ply>;
          }
      : {
          ok: false;
          reason: "wrong-side-move";
          message: FormatMoveInferenceErrorMessage<"wrong-side-move", Ply>;
        }
    : {
        ok: false;
        reason: "invalid-board-transition";
        message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
      }
  : {
      ok: false;
      reason: "invalid-piece-change";
      message: FormatMoveInferenceErrorMessage<"invalid-piece-change", Ply>;
    };

type InferBoardMoveCandidate<
  BeforePos extends Position,
  AfterBoard extends Board,
  FromSq extends Square,
  ToSq extends Square,
  Ply extends number,
  Turn extends Side = BeforePos["turn"],
> = RawPieceAt<BeforePos["board"], FromSq> extends infer BeforeP extends Piece
  ? [PieceSide<BeforeP>] extends [Turn]
    ? RawPieceAt<AfterBoard, ToSq> extends infer AfterP extends Piece
      ? [PieceSide<AfterP>] extends [Turn]
        ? Equal<AfterP, BeforeP> extends true
          ? FinalizeCandidateMove<
              BeforePos,
              AfterBoard,
              { kind: "move"; from: FromSq; to: ToSq; promote: false },
              BeforeP,
              Ply
            >
          : Equal<AfterP, PromotePiece<BeforeP>> extends true
            ? FinalizeCandidateMove<
                BeforePos,
                AfterBoard,
                { kind: "move"; from: FromSq; to: ToSq; promote: true },
                BeforeP,
                Ply
              >
            : {
                ok: false;
                reason: "invalid-piece-change";
                message: FormatMoveInferenceErrorMessage<"invalid-piece-change", Ply>;
              }
        : {
            ok: false;
            reason: "invalid-board-transition";
            message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
          }
      : {
          ok: false;
          reason: "invalid-board-transition";
          message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
        }
    : {
        ok: false;
        reason: "wrong-side-move";
        message: FormatMoveInferenceErrorMessage<"wrong-side-move", Ply>;
      }
  : {
      ok: false;
      reason: "invalid-board-transition";
      message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
    };

/**
 * 内部用：検証済み `BeforePos` と `AfterBoard` の差分から 1 手の指し手を推定し、
 * 既存ルールエンジン（`IsLegalMove` + `ApplyMoveUnchecked`）で合法性と盤面一致を検証する。
 */
export type InferMoveFromBoardUnchecked<
  BeforePos extends Position,
  AfterBoard extends Board,
  Ply extends number = 1,
> = DiffSquares<BeforePos["board"], AfterBoard> extends infer Changed extends Square
  ? [Changed] extends [never]
    ? {
        ok: false;
        reason: "no-change";
        message: FormatMoveInferenceErrorMessage<"no-change", Ply>;
      }
    : EmptiedSquares<Changed, AfterBoard> extends infer FromSqs extends Square
      ? OccupiedAfterSquares<Changed, AfterBoard> extends infer ToSqs extends Square
        ? IsUnion<FromSqs> extends true
          ? {
              ok: false;
              reason: "multiple-changes";
              message: FormatMoveInferenceErrorMessage<"multiple-changes", Ply>;
            }
          : IsUnion<ToSqs> extends true
            ? {
                ok: false;
                reason: "multiple-changes";
                message: FormatMoveInferenceErrorMessage<"multiple-changes", Ply>;
              }
            : [FromSqs] extends [never]
              ? [ToSqs] extends [Square]
                ? InferDropCandidate<BeforePos, AfterBoard, ToSqs, Ply>
                : {
                    ok: false;
                    reason: "invalid-board-transition";
                    message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
                  }
              : [ToSqs] extends [never]
                ? {
                    ok: false;
                    reason: "invalid-board-transition";
                    message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
                  }
                : InferBoardMoveCandidate<BeforePos, AfterBoard, FromSqs, ToSqs, Ply>
        : {
            ok: false;
            reason: "invalid-board-transition";
            message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
          }
      : {
          ok: false;
          reason: "invalid-board-transition";
          message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
        }
  : {
      ok: false;
      reason: "invalid-board-transition";
      message: FormatMoveInferenceErrorMessage<"invalid-board-transition", Ply>;
    };

type ResolveBeforeForInfer<
  Before extends Position | string,
  Options extends PositionResolveOptions,
> = IsAny<Before> extends true
  ? { ok: false; reason: "invalid-input"; message: "初期局面：不正な入力（any）です" }
  : IsAny<Options> extends true
    ? { ok: false; reason: "invalid-options"; message: "初期局面：オプション指定が不正です" }
    : [Before] extends [never]
      ? { ok: false; reason: "invalid-input"; message: "初期局面：不正な入力（never）です" }
      : IsUnion<Before> extends true
        ? { ok: false; reason: "invalid-input"; message: "初期局面：入力が曖昧な Union 型です" }
        : [Before] extends [string]
          ? ParseDiagramOutcome<Before, Options> extends infer R
            ? R extends { ok: true; position: infer P extends Position }
              ? { ok: true; position: P }
              : R extends { ok: false; reason: infer Reason extends DiagramParseError }
                ? {
                    ok: false;
                    reason: Reason;
                    message: FormatDiagramErrorMessage<Reason, 0>;
                  }
                : { ok: false; reason: "invalid-input"; message: "初期局面：盤面解析に失敗しました" }
            : { ok: false; reason: "invalid-input"; message: "初期局面：盤面解析に失敗しました" }
          : [Before] extends [Position]
            ? ResolvePositionOutcomeInternal<Before, Options, false, "none"> extends infer R
              ? R extends { ok: true; position: infer P extends Position }
                ? { ok: true; position: P }
                : R extends { ok: false; reason: infer Reason extends SFENParseError }
                  ? {
                      ok: false;
                      reason: MapInferSFENError<Reason>;
                      message: FormatDiagramErrorMessage<MapInferSFENError<Reason>, 0>;
                    }
                  : { ok: false; reason: "invalid-input"; message: "初期局面：不正な Position です" }
              : { ok: false; reason: "invalid-input"; message: "初期局面：不正な Position です" }
            : { ok: false; reason: "invalid-input"; message: "初期局面：不正な入力です" };

type ResolveAfterBoardForInfer<After extends Board | Position | string> =
  IsAny<After> extends true
    ? { ok: false; reason: "invalid-input"; message: "1手目：不正な入力（any）です" }
    : [After] extends [never]
      ? { ok: false; reason: "invalid-input"; message: "1手目：不正な入力（never）です" }
      : IsUnion<After> extends true
        ? { ok: false; reason: "invalid-input"; message: "1手目：入力が曖昧な Union 型です" }
        : [After] extends [string]
          ? ParseDiagramRaw<After> extends infer R
            ? R extends { ok: true; board: infer B extends Board }
              ? { ok: true; board: B }
              : R extends { ok: false; reason: infer Reason extends DiagramParseError }
                ? {
                    ok: false;
                    reason: Reason;
                    message: FormatDiagramErrorMessage<Reason, 1>;
                  }
                : { ok: false; reason: "invalid-input"; message: "1手目：盤面解析に失敗しました" }
            : { ok: false; reason: "invalid-input"; message: "1手目：盤面解析に失敗しました" }
          : [After] extends [Position]
            ? NormalizePosition<After> extends infer Norm extends Position
              ? [Norm] extends [never]
                ? { ok: false; reason: "invalid-input"; message: "1手目：不正な Position です" }
                : { ok: true; board: Norm["board"] }
              : { ok: false; reason: "invalid-input"; message: "1手目：不正な Position です" }
            : [After] extends [Board]
              ? IsValidBoardInput<After> extends true
                ? { ok: true; board: NormalizeBoardUnchecked<After> }
                : { ok: false; reason: "invalid-input"; message: "1手目：不正な Board です" }
              : { ok: false; reason: "invalid-input"; message: "1手目：不正な入力です" };

/**
 * 前後の盤面（日本語盤面文字列または `Position` / `Board`）から 1 手の指し手を推定し、
 * 詳細結果（`{ ok: true; move; usi; nextPosition }` または `{ ok: false; reason; message }`）を返す公開 API。
 */
export type InferMoveOutcome<
  Before extends Position | string,
  After extends Board | Position | string,
  Options extends PositionResolveOptions = {},
> = ResolveBeforeForInfer<Before, Options> extends infer BRes
  ? BRes extends { ok: false; reason: infer R extends MoveInferenceError | DiagramParseError; message: infer M extends string }
    ? { ok: false; reason: R; message: M }
    : BRes extends { ok: true; position: infer BeforePos extends Position }
      ? ResolveAfterBoardForInfer<After> extends infer ARes
        ? ARes extends { ok: false; reason: infer R extends MoveInferenceError | DiagramParseError; message: infer M extends string }
          ? { ok: false; reason: R; message: M }
          : ARes extends { ok: true; board: infer AfterBoard extends Board }
            ? InferMoveFromBoardUnchecked<BeforePos, AfterBoard, 1>
            : { ok: false; reason: "invalid-input"; message: "1手目：盤面解析に失敗しました" }
        : { ok: false; reason: "invalid-input"; message: "1手目：盤面解析に失敗しました" }
      : { ok: false; reason: "invalid-input"; message: "初期局面：盤面解析に失敗しました" }
  : { ok: false; reason: "invalid-input"; message: "初期局面：盤面解析に失敗しました" };

/**
 * 前後の盤面から USI 形式の指し手を推定する公開 API。
 * 推定・合法性確認に成功した場合は `USIMove`（例: `"G*5b"`）を返し、
 * 失敗した場合は `{ ok: false; reason; message }` を返す。
 */
export type InferMove<
  Before extends Position | string,
  After extends Board | Position | string,
  Options extends PositionResolveOptions = {},
> = InferMoveOutcome<Before, After, Options> extends infer R
  ? R extends { ok: true; usi: infer USI extends USIMove }
    ? USI
    : R
  : { ok: false; reason: "invalid-input"; message: "1手目：指し手推定に失敗しました" };
