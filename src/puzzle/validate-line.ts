import type { Inc } from "../core/arithmetic";
import type { Equal, IsUnion } from "../core/types";
import type { USIMove } from "../notation/usi";
import type { Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type {
  CheckmateInternalErrorReason,
  CheckmateOutcome,
  EvaluateCheckmateUnchecked,
} from "../tsume/mate";
import type { ResolveInitialPuzzlePosition } from "./resolve-initial";
import type { ValidateTransitionUnchecked } from "./transition";
import type {
  FormatCheckmateInternalErrorMessage,
  FormatPlyPrefix,
  IsValidPuzzleOptions,
  PuzzleErrorReason,
  PuzzleInternalErrorReason,
  PuzzleInternalErrorResult,
  PuzzleInvalidResult,
  PuzzleOptions,
  PuzzleRulesMode,
} from "./types";

export type { ResolveInitialPuzzlePosition } from "./resolve-initial";

type IsAny<T> = Equal<T, any>;

type ResolveRules<Options extends PuzzleOptions> = "rules" extends keyof Options
  ? [Options["rules"]] extends [undefined]
    ? "tsume"
    : Options["rules"] extends PuzzleRulesMode
      ? Options["rules"]
      : "tsume"
  : "tsume";

/**
 * 内部用：1 手遷移検証の結果（`TRes`）を評価し、失敗・内部エラーなら即座にループを停止して伝播し、
 * 成功時のみ残りの手順 `Rest` へ継続するディスパッチャ。
 */
export type DispatchValidateStepOutcome<
  TRes,
  Rest extends readonly string[],
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
  InitPos extends Position,
  MovesAcc extends readonly USIMove[],
  PosAcc extends readonly Position[],
> = [TRes] extends [never]
  ? {
      ok: false;
      error: {
        valid: false;
        status: "internal-error";
        ply: Ply;
        reason: "internal-error";
        internalReason: "unexpected-state";
        message: `${FormatPlyPrefix<Ply>}内部エラー：遷移検証中に予期しない状態が発生しました`;
        moves: MovesAcc;
      };
    }
  : TRes extends {
        ok: false;
        status: "internal-error";
        ply: infer ErrPly extends number;
        message: infer Msg extends string;
      }
    ? {
        ok: false;
        error: TRes extends {
          internalReason: infer IR extends PuzzleInternalErrorReason;
        }
          ? {
              valid: false;
              status: "internal-error";
              ply: ErrPly;
              reason: "internal-error";
              internalReason: IR;
              message: Msg;
              moves: MovesAcc;
            }
          : {
              valid: false;
              status: "internal-error";
              ply: ErrPly;
              reason: "internal-error";
              message: Msg;
              moves: MovesAcc;
            };
      }
    : TRes extends {
          ok: false;
          ply: infer ErrPly extends number;
          reason: infer Reason extends PuzzleErrorReason;
          message: infer Msg extends string;
        }
      ? {
          ok: false;
          error: {
            valid: false;
            status: "invalid";
            ply: ErrPly;
            reason: Reason;
            message: Msg;
            moves: MovesAcc;
          };
        }
      : TRes extends {
            ok: true;
            usi: infer USI extends USIMove;
            nextPosition: infer NextPos extends Position;
          }
        ? ValidateStepsLoop<
            NextPos,
            Rest,
            Attacker,
            Rules,
            Inc<Ply>,
            InitPos,
            [...MovesAcc, USI],
            [...PosAcc, NextPos]
          >
        : {
            ok: false;
            error: {
              valid: false;
              status: "internal-error";
              ply: Ply;
              reason: "internal-error";
              internalReason: "unexpected-state";
              message: `${FormatPlyPrefix<Ply>}内部エラー：遷移検証中に内部エラーが発生しました`;
              moves: MovesAcc;
            };
          };

type ValidateStepsLoop<
  CurPos extends Position,
  Steps extends readonly string[],
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
  InitPos extends Position,
  MovesAcc extends readonly USIMove[] = [],
  PosAcc extends readonly Position[] = [],
> = Steps extends readonly [
  infer Step extends string,
  ...infer Rest extends readonly string[],
]
  ? IsAny<Step> extends true
    ? {
        ok: false;
        error: {
          valid: false;
          status: "invalid";
          ply: Ply;
          reason: "invalid-input";
          message: `${Ply}手目：盤面が不正です（any）`;
          moves: MovesAcc;
        };
      }
    : [Step] extends [never]
      ? {
          ok: false;
          error: {
            valid: false;
            status: "invalid";
            ply: Ply;
            reason: "invalid-input";
            message: `${Ply}手目：盤面が不正です（never）`;
            moves: MovesAcc;
          };
        }
      : IsUnion<Step> extends true
        ? {
            ok: false;
            error: {
              valid: false;
              status: "invalid";
              ply: Ply;
              reason: "invalid-input";
              message: `${Ply}手目：盤面が曖昧な Union 型です`;
              moves: MovesAcc;
            };
          }
        : string extends Step
          ? {
              ok: false;
              error: {
                valid: false;
                status: "invalid";
                ply: Ply;
                reason: "invalid-diagram-format";
                message: `${Ply}手目：具体的なリテラル型として盤面を記述してください`;
                moves: MovesAcc;
              };
            }
          : DispatchValidateStepOutcome<
              ValidateTransitionUnchecked<CurPos, Step, Attacker, Rules, Ply>,
              Rest,
              Attacker,
              Rules,
              Ply,
              InitPos,
              MovesAcc,
              PosAcc
            >
  : {
      ok: true;
      moves: MovesAcc;
      positions: PosAcc;
      initialPosition: InitPos;
      finalPosition: CurPos;
      attacker: Attacker;
      rules: Rules;
    };

/**
 * 内部用：初期局面と任意長の手順タプルを検証する共通コア。
 * `ValidateLine` と `CheckPuzzle` で完全に共有し、同一局面の重複解析を避ける。
 */
export type ValidateLineCore<
  Problem extends string | Position,
  Steps extends readonly string[],
  Options extends PuzzleOptions = {},
> = IsAny<Steps> extends true
  ? {
      ok: false;
      error: {
        valid: false;
        status: "invalid";
        ply: 0;
        reason: "invalid-input";
        message: "手順：手順タプルが不正です（any）";
      };
    }
  : [Steps] extends [never]
    ? {
        ok: false;
        error: {
          valid: false;
          status: "invalid";
          ply: 0;
          reason: "invalid-input";
          message: "手順：手順タプルが不正です（never）";
        };
      }
    : IsUnion<Steps> extends true
      ? {
          ok: false;
          error: {
            valid: false;
            status: "invalid";
            ply: 0;
            reason: "invalid-input";
            message: "手順：手順タプルが曖昧な Union 型です";
          };
        }
      : number extends Steps["length"]
        ? {
            ok: false;
            error: {
              valid: false;
              status: "invalid";
              ply: 0;
              reason: "invalid-input";
              message: "手順：固定長の盤面タプル（[盤面1, 盤面2, ...]）で記述してください";
            };
          }
        : IsUnion<Steps["length"]> extends true
          ? {
              ok: false;
              error: {
                valid: false;
                status: "invalid";
                ply: 0;
                reason: "invalid-input";
                message: "手順：省略可能要素を含まない固定長の盤面タプルで記述してください";
              };
            }
          : IsValidPuzzleOptions<Options> extends false
            ? {
                ok: false;
                error: {
                  valid: false;
                  status: "invalid";
                  ply: 0;
                  reason: "invalid-options";
                  message: "初期局面：オプション指定が不正です";
                };
              }
            : ResolveInitialPuzzlePosition<Problem, Options> extends infer InitRes
              ? InitRes extends {
                  ok: false;
                  error: infer Err extends
                    | PuzzleInvalidResult
                    | PuzzleInternalErrorResult;
                }
                ? { ok: false; error: Err }
                : InitRes extends { ok: true; position: infer InitPos extends Position }
                  ? ValidateStepsLoop<
                      InitPos,
                      Steps,
                      InitPos["turn"],
                      ResolveRules<Options>,
                      1,
                      InitPos
                    >
                  : {
                      ok: false;
                      error: {
                        valid: false;
                        status: "invalid";
                        ply: 0;
                        reason: "invalid-position";
                        message: "初期局面：初期盤面が不正です";
                      };
                    }
              : {
                  ok: false;
                  error: {
                    valid: false;
                    status: "invalid";
                    ply: 0;
                    reason: "invalid-position";
                    message: "初期局面：初期盤面が不正です";
                  };
                };

/**
 * 内部用：最終局面の 3 状態詰み判定結果（`CheckmateOutcome`）を受け取って
 * `ValidateLine` の最終結果を組み立てるディスパッチャ。
 * 内部エラーや `never` を未完手順（`in-progress`）や詰み（`checkmate`）と混同せず、
 * `status: "internal-error"` として伝播させる。
 */
export type FinalizeValidateLineWithCheckmateOutcome<
  Outcome extends CheckmateOutcome,
  Moves extends readonly USIMove[],
  Positions extends readonly Position[],
  InitPos extends Position,
  FinalPos extends Position,
  Attacker extends Side,
> = [Outcome] extends [never]
  ? {
      valid: false;
      status: "internal-error";
      ply: Moves["length"];
      reason: "internal-error";
      internalReason: "unexpected-state";
      message: `${FormatPlyPrefix<Moves["length"]>}内部エラー：最終局面の詰み判定に失敗しました`;
      moves: Moves;
    }
  : Outcome extends {
        status: "internal-error";
        reason: infer ErrReason extends CheckmateInternalErrorReason;
      }
    ? {
        valid: false;
        status: "internal-error";
        ply: Moves["length"];
        reason: "internal-error";
        internalReason: ErrReason;
        message: FormatCheckmateInternalErrorMessage<ErrReason, Moves["length"]>;
        moves: Moves;
      }
    : Outcome extends { status: "checkmate" }
      ? {
          valid: true;
          status: "checkmate";
          moves: Moves;
          moveCount: Moves["length"];
          positions: Positions;
          initialPosition: InitPos;
          finalPosition: FinalPos;
          remainingAttackerHand: FinalPos["hands"][Attacker];
          turn: FinalPos["turn"];
        }
      : Outcome extends { status: "not-checkmate" }
        ? {
            valid: true;
            status: "in-progress";
            moves: Moves;
            moveCount: Moves["length"];
            positions: Positions;
            initialPosition: InitPos;
            finalPosition: FinalPos;
            remainingAttackerHand: FinalPos["hands"][Attacker];
            turn: FinalPos["turn"];
          }
        : {
            valid: false;
            status: "internal-error";
            ply: Moves["length"];
            reason: "internal-error";
            internalReason: "unexpected-state";
            message: `${FormatPlyPrefix<Moves["length"]>}内部エラー：最終局面の詰み判定に失敗しました`;
            moves: Moves;
          };

/**
 * 途中手順の検証 API（Section 9.1）。
 * - 1手ずつ盤面を編集している途中で、まだ最終局面が詰んでいなくても
 *   そこまでの合法性・連続王手・持ち駒引き継ぎが正しければ `valid: true, status: "in-progress"` を返す。
 * - 最終局面が詰んでいれば `valid: true, status: "checkmate"` を返す。
 * - 詰み判定で内部エラーが発生した場合は `in-progress` ではなく `valid: false, status: "internal-error"` を返す。
 * - 通常の検証では `Solve` を呼び出さない。
 */
export type ValidateLine<
  Problem extends string | Position,
  Steps extends readonly string[],
  Options extends PuzzleOptions = {},
> = ValidateLineCore<Problem, Steps, Options> extends infer Core
  ? Core extends {
      ok: false;
      error: infer Err extends PuzzleInvalidResult | PuzzleInternalErrorResult;
    }
    ? Err
    : Core extends {
          ok: true;
          moves: infer Moves extends readonly USIMove[];
          positions: infer Positions extends readonly Position[];
          initialPosition: infer InitPos extends Position;
          finalPosition: infer FinalPos extends Position;
          attacker: infer Attacker extends Side;
          rules: infer Rules extends PuzzleRulesMode;
        }
      ? [Moves["length"]] extends [0]
        ? {
            valid: true;
            status: "in-progress";
            moves: Moves;
            moveCount: Moves["length"];
            positions: Positions;
            initialPosition: InitPos;
            finalPosition: FinalPos;
            remainingAttackerHand: FinalPos["hands"][Attacker];
            turn: FinalPos["turn"];
          }
        : [FinalPos["turn"]] extends [Opponent<Attacker>]
          ? FinalizeValidateLineWithCheckmateOutcome<
              EvaluateCheckmateUnchecked<FinalPos, Rules>,
              Moves,
              Positions,
              InitPos,
              FinalPos,
              Attacker
            >
          : {
              valid: true;
              status: "in-progress";
              moves: Moves;
              moveCount: Moves["length"];
              positions: Positions;
              initialPosition: InitPos;
              finalPosition: FinalPos;
              remainingAttackerHand: FinalPos["hands"][Attacker];
              turn: FinalPos["turn"];
            }
      : {
          valid: false;
          status: "internal-error";
          ply: 0;
          reason: "internal-error";
          internalReason: "unexpected-state";
          message: "手順検証中に内部エラーが発生しました";
        }
  : {
      valid: false;
      status: "internal-error";
      ply: 0;
      reason: "internal-error";
      internalReason: "unexpected-state";
      message: "手順検証中に内部エラーが発生しました";
    };
