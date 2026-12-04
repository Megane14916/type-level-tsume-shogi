import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { Equal, IsUnion } from "../core/types";
import type { DiagramParseError } from "../notation/diagram";
import type { USIMove } from "../notation/usi";
import type { Hand } from "../position/hand";
import type { Side } from "../position/piece";
import type { Position } from "../position/position";
import type {
  CheckmateInternalErrorReason,
  TsumeRulesMode,
} from "../tsume/mate";

/**
 * 対話型詰将棋のルールモード（共通詰将棋ルール `src/tsume/mate.ts` の `TsumeRulesMode` を再利用）。
 */
export type PuzzleRulesMode = TsumeRulesMode;

/**
 * 対話型詰将棋検証のオプション。
 */
export type PuzzleOptions = {
  /** ルールモード（デフォルト: `"tsume"`） */
  rules?: PuzzleRulesMode;
  /**
   * 初期局面での玉方残り駒補完の有無。
   * 省略時：初期盤面で玉方持ち駒が明示されている場合（`先手持駒：` と `後手持駒：` の両方、
   * または玉方側の明示）および `Position` 入力時は `false`、それ以外（`持駒：` や省略時）は `true`。
   */
  fillDefenderHand?: boolean;
  /**
   * 既存 `Solve` を用いて初期局面の強制詰み・最短手数・最短初手を検証するか（デフォルト: `false`）。
   * 通常の盤面編集・合法性検証では `Solve` を呼び出さない。
   */
  verifyOptimality?: boolean;
  /**
   * `verifyOptimality` に加えて、途中局面の攻め方最短・玉方最長も `Solve` で検証するか（デフォルト: `false`）。
   */
  verifyIntermediateOptimality?: boolean;
  /** `verifyOptimality: true` 時の探索最大手数（省略時は解答手数と 7 の大きい方） */
  maxDepth?: number;
  /** `verifyOptimality: true` 時の探索ノード予算（デフォルト: `500`） */
  maxNodes?: number;
};

type IsAny<T> = Equal<T, any>;

type IsValidBoolSlot<
  Options extends PuzzleOptions,
  K extends "fillDefenderHand" | "verifyOptimality" | "verifyIntermediateOptimality",
> = K extends keyof Options
  ? IsAny<Options[K]> extends true
    ? false
    : [Options[K]] extends [never]
      ? false
      : [Options[K]] extends [undefined]
        ? true
        : [Options[K]] extends [boolean]
          ? IsUnion<Options[K]> extends true
            ? false
            : true
          : false
  : true;

type IsValidNonNegSlot<
  Options extends PuzzleOptions,
  K extends "maxDepth" | "maxNodes",
> = K extends keyof Options
  ? IsAny<Options[K]> extends true
    ? false
    : [Options[K]] extends [never]
      ? false
      : [Options[K]] extends [undefined]
        ? true
        : [Options[K]] extends [number]
          ? IsNonNegativeInteger<Options[K]>
          : false
  : true;

type IsValidRulesSlot<Options extends PuzzleOptions> = "rules" extends keyof Options
  ? IsAny<Options["rules"]> extends true
    ? false
    : [Options["rules"]] extends [never]
      ? false
      : [Options["rules"]] extends [undefined]
        ? true
        : [Options["rules"]] extends [PuzzleRulesMode]
          ? IsUnion<Options["rules"]> extends true
            ? false
            : true
          : false
  : true;

/**
 * `PuzzleOptions` の構造的妥当性を検証する。
 */
export type IsValidPuzzleOptions<Options extends PuzzleOptions> =
  IsAny<Options> extends true
    ? false
    : [Options] extends [never]
      ? false
      : IsUnion<Options> extends true
        ? false
        : [Exclude<keyof Options, keyof PuzzleOptions>] extends [never]
          ? All<
              [
                IsValidRulesSlot<Options>,
                IsValidBoolSlot<Options, "fillDefenderHand">,
                IsValidBoolSlot<Options, "verifyOptimality">,
                IsValidBoolSlot<Options, "verifyIntermediateOptimality">,
                IsValidNonNegSlot<Options, "maxDepth">,
                IsValidNonNegSlot<Options, "maxNodes">,
              ]
            >
          : false;

/**
 * 指し手推定および盤面遷移のエラー理由。
 */
export type MoveInferenceError =
  | "invalid-input"
  | "no-change"
  | "multiple-changes"
  | "wrong-side-move"
  | "invalid-drop-piece"
  | "invalid-piece-change"
  | "invalid-board-transition"
  | "missing-hand-piece"
  | "immobile-drop"
  | "double-pawn"
  | "drop-pawn-mate"
  | "illegal-piece-movement"
  | "illegal-promotion"
  | "mandatory-promotion"
  | "check-not-resolved"
  | "leaves-king-in-check"
  | "illegal-move";

/**
 * 対話型詰将棋検証の全エラー理由。
 */
export type PuzzleErrorReason =
  | DiagramParseError
  | MoveInferenceError
  | "initial-position-already-in-check"
  | "hand-mismatch"
  | "turn-mismatch"
  | "not-checking"
  | "useless-interposition"
  | "already-checkmate"
  | "not-checkmate"
  | "ended-on-defender-turn"
  | "empty-answer"
  | "not-forced-mate"
  | "not-shortest-mate"
  | "not-optimal-first-move"
  | "intermediate-not-optimal"
  | "optimality-unverified"
  | "invalid-options"
  | "internal-error";

/**
 * 強制詰み・最短性検証の実施範囲と結果。
 * 未検証の範囲を検証済みとして誤解されないよう `scope` と `status` を明示する。
 */
export type OptimalityReport =
  | {
      checked: false;
      scope: "none";
      status: "not-checked";
    }
  | {
      checked: true;
      scope: "root-only";
      status: "root-verified";
      shortestMateIn: number;
      shortestFirstMoves: readonly USIMove[];
      note: "初期局面の強制詰み・最短手数・最短初手のみ検証済み（途中局面の最適性は未検証）";
    }
  | {
      checked: true;
      scope: "intermediate";
      status: "verified";
      shortestMateIn: number;
      shortestFirstMoves: readonly USIMove[];
    }
  | {
      checked: true;
      scope: "root-only" | "intermediate";
      status: "unverified";
      solverStatus: "depth-limit" | "node-limit";
    };

export type PuzzleValidCheckmateResult = {
  valid: true;
  status: "checkmate";
  moves: readonly USIMove[];
  moveCount: number;
  positions: readonly Position[];
  initialPosition: Position;
  finalPosition: Position;
  remainingAttackerHand: Hand;
  turn: Side;
  optimality: OptimalityReport;
};

export type PuzzleValidInProgressResult = {
  valid: true;
  status: "in-progress";
  moves: readonly USIMove[];
  moveCount: number;
  positions: readonly Position[];
  initialPosition: Position;
  finalPosition: Position;
  remainingAttackerHand: Hand;
  turn: Side;
};

export type PuzzleInvalidResult = {
  valid: false;
  status: "invalid";
  ply: number;
  reason: PuzzleErrorReason;
  message: string;
  moves?: readonly USIMove[];
};

/**
 * 対話型検証器内部の計算不整合を表す詳細理由。
 */
export type PuzzleInternalErrorReason =
  | CheckmateInternalErrorReason
  | "useless-interposition-check-failed"
  | "move-inference-failed"
  | "unexpected-state";

/**
 * 対話型検証器の内部エラー結果。
 * ユーザーの誤答（`status: "invalid"`）・未完手順（`status: "in-progress"`）・探索上限未検証（`status: "unverified"`）
 * と厳密に区別する。
 */
export type PuzzleInternalErrorResult = {
  valid: false;
  status: "internal-error";
  ply: number;
  reason: "internal-error";
  internalReason?: PuzzleInternalErrorReason;
  message: string;
  moves?: readonly USIMove[];
};

export type PuzzleUnverifiedResult = {
  valid: false;
  status: "unverified";
  ply: number;
  reason: "optimality-unverified";
  message: string;
  moves: readonly USIMove[];
  moveCount: number;
  positions: readonly Position[];
  initialPosition: Position;
  finalPosition: Position;
  remainingAttackerHand: Hand;
  turn: Side;
  optimality: {
    checked: true;
    scope: "root-only" | "intermediate";
    status: "unverified";
    solverStatus: "depth-limit" | "node-limit";
  };
};

export type ValidateLineResult =
  | PuzzleValidInProgressResult
  | Omit<PuzzleValidCheckmateResult, "optimality">
  | PuzzleInvalidResult
  | PuzzleInternalErrorResult;

export type PuzzleCheckResult =
  | PuzzleValidCheckmateResult
  | PuzzleInvalidResult
  | PuzzleInternalErrorResult
  | PuzzleUnverifiedResult;

/**
 * 共通エラー理由に対応する日本語メッセージを生成する。
 */
export type FormatPlyPrefix<Ply extends number> = [Ply] extends [0]
  ? "初期局面："
  : `${Ply}手目：`;

/**
 * 詰み判定の内部エラー理由に対応する日本語メッセージを生成する。
 */
export type FormatCheckmateInternalErrorMessage<
  Reason extends CheckmateInternalErrorReason,
  Ply extends number = 0,
> = [Reason] extends ["move-generation-failed"]
  ? `${FormatPlyPrefix<Ply>}内部エラー：玉方の合法応手生成に失敗したため詰みを判定できませんでした`
  : [Reason] extends ["useless-interposition-filter-failed"]
    ? `${FormatPlyPrefix<Ply>}内部エラー：無駄合判定のフィルタリングに失敗したため詰みを判定できませんでした`
    : `${FormatPlyPrefix<Ply>}内部エラー：詰み判定の計算に失敗しました`;

export type FormatDiagramErrorMessage<
  Reason extends DiagramParseError,
  Ply extends number = 0,
> = [Reason] extends ["invalid-diagram-coordinates"]
  ? `${FormatPlyPrefix<Ply>}座標ラベルが不正です`
  : [Reason] extends ["invalid-diagram-board"]
    ? `${FormatPlyPrefix<Ply>}盤面が9段×9マスになっていません`
    : [Reason] extends ["invalid-diagram-piece"]
      ? `${FormatPlyPrefix<Ply>}存在しない駒表記または不正な v 指定が含まれています`
      : [Reason] extends ["invalid-diagram-hand"]
        ? `${FormatPlyPrefix<Ply>}持ち駒の表記または枚数が不正です`
        : [Reason] extends ["invalid-diagram-turn"]
          ? `${FormatPlyPrefix<Ply>}手番の指定が不正です`
          : [Reason] extends ["missing-king"]
            ? `${FormatPlyPrefix<Ply>}必要な玉が存在しません`
            : [Reason] extends ["too-many-kings"]
              ? `${FormatPlyPrefix<Ply>}玉の枚数が上限を超えています`
              : [Reason] extends ["piece-limit-exceeded"]
                ? `${FormatPlyPrefix<Ply>}駒の総数が将棋のルール上限を超えています`
                : [Reason] extends ["immobile-piece"]
                  ? `${FormatPlyPrefix<Ply>}行き所のない駒が存在します`
                  : [Reason] extends ["double-pawn"]
                    ? `${FormatPlyPrefix<Ply>}二歩の局面です`
                    : `${FormatPlyPrefix<Ply>}初期盤面または局面表記が不正です`;

export type FormatMoveInferenceErrorMessage<
  Reason extends MoveInferenceError,
  Ply extends number = 1,
> = [Reason] extends ["no-change"]
  ? `${FormatPlyPrefix<Ply>}盤面が変化していません`
  : [Reason] extends ["multiple-changes"]
    ? `${FormatPlyPrefix<Ply>}一度に複数の駒が変化しています`
    : [Reason] extends ["wrong-side-move"]
      ? `${FormatPlyPrefix<Ply>}手番ではない側の駒を動かしています`
      : [Reason] extends ["invalid-drop-piece"]
        ? `${FormatPlyPrefix<Ply>}打つことができない駒種（成駒・玉など）が追加されています`
        : [Reason] extends ["invalid-piece-change"]
          ? `${FormatPlyPrefix<Ply>}駒の種類が不正に変化しています`
          : [Reason] extends ["missing-hand-piece"]
            ? `${FormatPlyPrefix<Ply>}持ち駒が不足しています`
            : [Reason] extends ["immobile-drop"]
              ? `${FormatPlyPrefix<Ply>}行き所のない駒打ちです`
              : [Reason] extends ["double-pawn"]
                ? `${FormatPlyPrefix<Ply>}二歩の反則です`
                : [Reason] extends ["drop-pawn-mate"]
                  ? `${FormatPlyPrefix<Ply>}打ち歩詰めの反則です`
                  : [Reason] extends ["illegal-piece-movement"]
                    ? `${FormatPlyPrefix<Ply>}駒の動ける位置ではありません`
                    : [Reason] extends ["illegal-promotion"]
                      ? `${FormatPlyPrefix<Ply>}成ることができない位置または駒です`
                      : [Reason] extends ["mandatory-promotion"]
                        ? `${FormatPlyPrefix<Ply>}行き所がなくなるため成る必要があります`
                        : [Reason] extends ["check-not-resolved"]
                          ? `${FormatPlyPrefix<Ply>}王手を解除していません`
                          : [Reason] extends ["leaves-king-in-check"]
                            ? `${FormatPlyPrefix<Ply>}自玉が王手になる反則手です`
                            : [Reason] extends ["invalid-board-transition"]
                              ? `${FormatPlyPrefix<Ply>}盤面の変化が1手分の指し手に対応していません`
                              : `${FormatPlyPrefix<Ply>}合法な指し手ではありません`;
