import type { Equal, IsUnion } from "../core/types";
import type {
  DiagramHandSpec,
  DiagramParseError,
  DiagramTurnSpec,
  ParseDiagramRaw,
} from "../notation/diagram";
import type { USIMove } from "../notation/usi";
import type { Board } from "../position/board";
import type { Hand } from "../position/hand";
import type { Opponent, Side } from "../position/piece";
import type { DropMove, Move, Position } from "../position/position";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  CheckmateInternalErrorReason,
  CheckmateOutcome,
  EvaluateCheckmateUnchecked,
} from "../tsume/mate";
import type { IsUselessDropInterpositionUnchecked } from "../tsume/useless-interposition";
import type { InferMoveFromBoardUnchecked } from "./infer-move";
import type { ResolveInitialPuzzlePosition } from "./resolve-initial";
import type {
  FormatCheckmateInternalErrorMessage,
  FormatDiagramErrorMessage,
  FormatPlyPrefix,
  IsValidPuzzleOptions,
  MoveInferenceError,
  PuzzleErrorReason,
  PuzzleInternalErrorReason,
  PuzzleInternalErrorResult,
  PuzzleInvalidResult,
  PuzzleOptions,
  PuzzleRulesMode,
} from "./types";

/**
 * 1 手分の盤面遷移検証の詳細結果。
 * ユーザーの誤答（`status: "invalid"` / `status` なし互換）と内部エラー（`status: "internal-error"`）を区別する。
 */
export type ValidateTransitionOutcome =
  | {
      ok: true;
      ply: number;
      move: Move;
      usi: USIMove;
      nextPosition: Position;
    }
  | {
      ok: false;
      status?: "invalid";
      ply: number;
      reason: Exclude<PuzzleErrorReason, "internal-error">;
      message: string;
    }
  | {
      ok: false;
      status: "internal-error";
      ply: number;
      reason: "internal-error";
      internalReason?: PuzzleInternalErrorReason;
      message: string;
    };

/**
 * 途中局面に明示された持ち駒が、推定・適用後の実持ち駒と一致しているかを検証する。
 * `kind: "omitted"` の場合は自動引き継ぎとして無条件に `true`。
 * `kind: "attacker-only"`（例: `持駒：なし`）は省略とは区別し、攻め方の実持ち駒と厳密一致を要求する。
 */
type VerifyAnnotatedHands<
  HS extends DiagramHandSpec,
  NextPos extends Position,
  Attacker extends Side,
> = HS extends { kind: "omitted" }
  ? true
  : HS extends { kind: "attacker-only"; hand: infer H extends Hand }
    ? Equal<H, NextPos["hands"][Attacker]>
    : HS extends { kind: "explicit" }
      ? (HS extends { b: infer BH extends Hand }
          ? Equal<BH, NextPos["hands"]["b"]>
          : true) extends true
        ? HS extends { w: infer WH extends Hand }
          ? Equal<WH, NextPos["hands"]["w"]>
          : true
        : false
      : false;

type VerifyAnnotatedTurn<
  TS extends DiagramTurnSpec,
  NextPos extends Position,
> = TS extends { specified: true; turn: infer T extends Side }
  ? [T] extends [NextPos["turn"]]
    ? true
    : false
  : true;

type VerifyAnnotatedHandsAndTurn<
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
  NextPos extends Position,
  Attacker extends Side,
  M extends Move,
  USI extends USIMove,
  Ply extends number,
> = VerifyAnnotatedHands<HS, NextPos, Attacker> extends true
  ? VerifyAnnotatedTurn<TS, NextPos> extends true
    ? {
        ok: true;
        ply: Ply;
        move: M;
        usi: USI;
        nextPosition: NextPos;
      }
    : {
        ok: false;
        ply: Ply;
        reason: "turn-mismatch";
        message: `${FormatPlyPrefix<Ply>}記述された手番が実際の手番と一致しません`;
      }
  : {
      ok: false;
      ply: Ply;
      reason: "hand-mismatch";
      message: `${FormatPlyPrefix<Ply>}記述された持ち駒が実際の持ち駒と一致しません`;
    };

type VerifyStepAfterInference<
  BeforePos extends Position,
  NextPos extends Position,
  M extends Move,
  USI extends USIMove,
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
> = [BeforePos["turn"]] extends [Attacker]
  ? // 攻め方の手番：王手になっていることを必須検証
    IsInCheckUnchecked<NextPos["board"], Opponent<Attacker>> extends infer InCheck
    ? [InCheck] extends [never]
      ? {
          ok: false;
          status: "internal-error";
          ply: Ply;
          reason: "internal-error";
          internalReason: "unexpected-state";
          message: `${FormatPlyPrefix<Ply>}内部エラー：王手判定の計算に失敗しました`;
        }
      : [InCheck] extends [true]
        ? VerifyAnnotatedHandsAndTurn<HS, TS, NextPos, Attacker, M, USI, Ply>
        : {
            ok: false;
            ply: Ply;
            reason: "not-checking";
            message: `${FormatPlyPrefix<Ply>}攻め方の指し手が王手になっていません`;
          }
    : {
        ok: false;
        status: "internal-error";
        ply: Ply;
        reason: "internal-error";
        internalReason: "unexpected-state";
        message: `${FormatPlyPrefix<Ply>}内部エラー：王手判定の計算に失敗しました`;
      }
  : // 玉方の手番：`rules: "tsume"` では既存の無駄合判定と整合させ、`never` 失敗は内部エラーとして伝播する
    [Rules] extends ["tsume"]
    ? [M] extends [DropMove]
      ? IsUselessDropInterpositionUnchecked<BeforePos, M> extends infer IsUseless
        ? [IsUseless] extends [never]
          ? {
              ok: false;
              status: "internal-error";
              ply: Ply;
              reason: "internal-error";
              internalReason: "useless-interposition-check-failed";
              message: `${FormatPlyPrefix<Ply>}内部エラー：無駄合判定の計算に失敗しました`;
            }
          : [IsUseless] extends [true]
            ? {
                ok: false;
                ply: Ply;
                reason: "useless-interposition";
                message: `${FormatPlyPrefix<Ply>}無駄合の応手です（rules: "tsume" では除外されます）`;
              }
            : [IsUseless] extends [false]
              ? VerifyAnnotatedHandsAndTurn<HS, TS, NextPos, Attacker, M, USI, Ply>
              : {
                  ok: false;
                  status: "internal-error";
                  ply: Ply;
                  reason: "internal-error";
                  internalReason: "useless-interposition-check-failed";
                  message: `${FormatPlyPrefix<Ply>}内部エラー：無駄合判定の計算に失敗しました`;
                }
        : {
            ok: false;
            status: "internal-error";
            ply: Ply;
            reason: "internal-error";
            internalReason: "useless-interposition-check-failed";
            message: `${FormatPlyPrefix<Ply>}内部エラー：無駄合判定の計算に失敗しました`;
          }
      : VerifyAnnotatedHandsAndTurn<HS, TS, NextPos, Attacker, M, USI, Ply>
    : VerifyAnnotatedHandsAndTurn<HS, TS, NextPos, Attacker, M, USI, Ply>;

type ContinueTransitionAfterNotCheckmate<
  BeforePos extends Position,
  AfterDiagram extends string,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
> = ParseDiagramRaw<AfterDiagram> extends infer Raw
  ? Raw extends { ok: false; reason: infer Reason extends DiagramParseError }
    ? {
        ok: false;
        ply: Ply;
        reason: Reason;
        message: FormatDiagramErrorMessage<Reason, Ply>;
      }
    : Raw extends {
          ok: true;
          board: infer AfterBoard extends Board;
          handSpec: infer HS extends DiagramHandSpec;
          turnSpec: infer TS extends DiagramTurnSpec;
        }
      ? InferMoveFromBoardUnchecked<BeforePos, AfterBoard, Ply> extends infer Inf
        ? Inf extends {
            ok: false;
            reason: infer Reason extends MoveInferenceError;
            message: infer Msg extends string;
          }
          ? {
              ok: false;
              ply: Ply;
              reason: Reason;
              message: Msg;
            }
          : Inf extends {
                ok: true;
                move: infer M extends Move;
                usi: infer USI extends USIMove;
                nextPosition: infer NextPos extends Position;
              }
            ? VerifyStepAfterInference<
                BeforePos,
                NextPos,
                M,
                USI,
                HS,
                TS,
                Attacker,
                Rules,
                Ply
              >
            : {
                ok: false;
                status: "internal-error";
                ply: Ply;
                reason: "internal-error";
                internalReason: "move-inference-failed";
                message: `${FormatPlyPrefix<Ply>}内部エラー：指し手推定中に内部エラーが発生しました`;
              }
        : {
            ok: false;
            status: "internal-error";
            ply: Ply;
            reason: "internal-error";
            internalReason: "move-inference-failed";
            message: `${FormatPlyPrefix<Ply>}内部エラー：指し手推定中に内部エラーが発生しました`;
          }
      : {
          ok: false;
          ply: Ply;
          reason: "invalid-diagram-format";
          message: FormatDiagramErrorMessage<"invalid-diagram-format", Ply>;
        }
  : {
      ok: false;
      ply: Ply;
      reason: "invalid-diagram-format";
      message: FormatDiagramErrorMessage<"invalid-diagram-format", Ply>;
    };

/**
 * 内部用：3 状態の詰み判定結果（`CheckmateOutcome`）を受け取って遷移検証を振り分けるディスパッチャ。
 * - `internal-error` や `never` を「未詰み」と混同せず、即座に `status: "internal-error"` を返して後続処理を停止する。
 * - `checkmate` なら `"already-checkmate"` で拒否する。
 * - `not-checkmate` の場合のみ次盤面の解析・指し手推定へ進む。
 */
export type DispatchTransitionWithCheckmateOutcome<
  Outcome extends CheckmateOutcome,
  BeforePos extends Position,
  AfterDiagram extends string,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
> = [Outcome] extends [never]
  ? {
      ok: false;
      status: "internal-error";
      ply: Ply;
      reason: "internal-error";
      internalReason: "unexpected-state";
      message: `${FormatPlyPrefix<Ply>}内部エラー：詰み判定の計算に失敗しました`;
    }
  : Outcome extends {
        status: "internal-error";
        reason: infer ErrReason extends CheckmateInternalErrorReason;
      }
    ? {
        ok: false;
        status: "internal-error";
        ply: Ply;
        reason: "internal-error";
        internalReason: ErrReason;
        message: FormatCheckmateInternalErrorMessage<ErrReason, Ply>;
      }
    : Outcome extends { status: "checkmate" }
      ? {
          ok: false;
          ply: Ply;
          reason: "already-checkmate";
          message: `${FormatPlyPrefix<Ply>}既に詰んでいる局面から指し手が続いています`;
        }
      : Outcome extends { status: "not-checkmate" }
        ? ContinueTransitionAfterNotCheckmate<
            BeforePos,
            AfterDiagram,
            Attacker,
            Rules,
            Ply
          >
        : {
            ok: false;
            status: "internal-error";
            ply: Ply;
            reason: "internal-error";
            internalReason: "unexpected-state";
            message: `${FormatPlyPrefix<Ply>}内部エラー：詰み判定の計算に失敗しました`;
          };

/**
 * 内部用：検証済み局面 `BeforePos` から次の日本語盤面 `AfterDiagram` への 1 手遷移を検証する。
 * - 共通詰み判定 `EvaluateCheckmateUnchecked` を利用し、詰み・未詰み・内部エラーの 3 状態を厳密に扱う。
 * - 既に詰み（`rules: "tsume"` の無駄合のみによる実質詰み含む）なら `"already-checkmate"` で拒否。
 * - 詰み判定で内部エラーが発生した場合は後続の指し手推定へ進まず即座に内部エラーを伝播する。
 */
export type ValidateTransitionUnchecked<
  BeforePos extends Position,
  AfterDiagram extends string,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
> = [BeforePos["turn"]] extends [Opponent<Attacker>]
  ? DispatchTransitionWithCheckmateOutcome<
      EvaluateCheckmateUnchecked<BeforePos, Rules>,
      BeforePos,
      AfterDiagram,
      Attacker,
      Rules,
      Ply
    >
  : ContinueTransitionAfterNotCheckmate<
      BeforePos,
      AfterDiagram,
      Attacker,
      Rules,
      Ply
    >;

type IsAny<T> = Equal<T, any>;

type ResolveTransitionRules<Options extends PuzzleOptions> =
  "rules" extends keyof Options
    ? [Options["rules"]] extends [undefined]
      ? "tsume"
      : Options["rules"] extends PuzzleRulesMode
        ? Options["rules"]
        : "tsume"
    : "tsume";

/**
 * 初期局面（日本語盤面または `Position`）から次の日本語盤面への 1 手遷移を検証する公開 API。
 * 初期局面の解決・検証（`ValidatePosition`・`fillDefenderHand`・初期王手チェック）は
 * `ResolveInitialPuzzlePosition` を共有する。
 */
export type ValidateTransition<
  Before extends Position | string,
  After extends string,
  Options extends PuzzleOptions = {},
> = IsAny<Before> extends true
  ? { ok: false; ply: 0; reason: "invalid-input"; message: "初期局面：不正な入力（any）です" }
  : IsAny<After> extends true
    ? { ok: false; ply: 1; reason: "invalid-input"; message: "1手目：不正な入力（any）です" }
    : [Before] extends [never]
      ? { ok: false; ply: 0; reason: "invalid-input"; message: "初期局面：不正な入力（never）です" }
      : [After] extends [never]
        ? { ok: false; ply: 1; reason: "invalid-input"; message: "1手目：不正な入力（never）です" }
        : IsUnion<Before> extends true
          ? { ok: false; ply: 0; reason: "invalid-input"; message: "初期局面：入力が曖昧な Union 型です" }
          : IsUnion<After> extends true
            ? { ok: false; ply: 1; reason: "invalid-input"; message: "1手目：入力が曖昧な Union 型です" }
            : IsValidPuzzleOptions<Options> extends false
              ? { ok: false; ply: 0; reason: "invalid-options"; message: "初期局面：オプション指定が不正です" }
              : ResolveInitialPuzzlePosition<Before, Options> extends infer InitRes
                ? InitRes extends { ok: true; position: infer InitPos extends Position }
                  ? ValidateTransitionUnchecked<
                      InitPos,
                      After,
                      InitPos["turn"],
                      ResolveTransitionRules<Options>,
                      1
                    >
                  : InitRes extends {
                        ok: false;
                        error: infer Err extends PuzzleInternalErrorResult;
                      }
                    ? {
                        ok: false;
                        status: "internal-error";
                        ply: Err["ply"];
                        reason: "internal-error";
                        internalReason: Err["internalReason"];
                        message: Err["message"];
                      }
                    : InitRes extends {
                          ok: false;
                          error: infer Err extends PuzzleInvalidResult;
                        }
                      ? {
                          ok: false;
                          ply: Err["ply"];
                          reason: Err["reason"];
                          message: Err["message"];
                        }
                      : { ok: false; ply: 0; reason: "invalid-position"; message: "初期局面：初期盤面が不正です" }
                : { ok: false; ply: 0; reason: "invalid-position"; message: "初期局面：初期盤面が不正です" };
