import type { Dec, Gt, Inc } from "../core/arithmetic";
import type { USIMove } from "../notation/usi";
import type { Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { Solve } from "../search/solve";
import type {
  CheckmateInternalErrorReason,
  CheckmateOutcome,
  EvaluateCheckmateUnchecked,
} from "../tsume/mate";
import type {
  FormatCheckmateInternalErrorMessage,
  FormatPlyPrefix,
  PuzzleInternalErrorResult,
  PuzzleInvalidResult,
  PuzzleOptions,
  PuzzleRulesMode,
} from "./types";
import type { ValidateLineCore } from "./validate-line";

type ResolveBoolOpt<
  Options extends PuzzleOptions,
  K extends "verifyOptimality" | "verifyIntermediateOptimality",
> = K extends keyof Options
  ? [Options[K]] extends [undefined]
    ? false
    : Options[K] extends boolean
      ? Options[K]
      : false
  : false;

type ResolveOptMaxDepth<
  Options extends PuzzleOptions,
  MoveCount extends number,
> = "maxDepth" extends keyof Options
  ? [Options["maxDepth"]] extends [undefined]
    ? Gt<MoveCount, 7> extends true
      ? MoveCount
      : 7
    : Options["maxDepth"] extends number
      ? Options["maxDepth"]
      : 7
  : Gt<MoveCount, 7> extends true
    ? MoveCount
    : 7;

type ResolveOptMaxNodes<Options extends PuzzleOptions> =
  "maxNodes" extends keyof Options
    ? [Options["maxNodes"]] extends [undefined]
      ? 500
      : Options["maxNodes"] extends number
        ? Options["maxNodes"]
        : 500
    : 500;

/**
 * 途中局面（2手目以降）の攻め方最短・玉方最長を `Solve` で検証する（`verifyIntermediateOptimality: true` 時のみ実行）。
 *
 * `PosList` は `[PosAfterPly1, PosAfterPly2, ..., FinalPos]`、
 * `Moves` は `[Move1, Move2, ..., MoveN]`（`Ply = 1` の攻め方初手はルート検証済み）。
 * - 偶数手後（攻め方手番、残手数 `Rem`）：`Solve` の `mateIn === Rem` かつ `Moves[idx]` が `firstMoves` に含まれること。
 * - 奇数手後（玉方手番、残手数 `Rem`）：玉方が指した直後の攻め方局面（`PosAfterPly_{2k}`）の `Solve` の
 *   `mateIn === Rem - 1` であること（それより短く詰むなら玉方の最長応手ではない）。
 */
type FormatIntermediateNonOptimalMove<
  Ply extends number,
  M extends string,
> = `${Ply}手目：途中局面の指し手（${M}）は最短詰みの手ではありません`;

type FormatNonOptimalFirstMove<M extends string> =
  `1手目：指し手（${M}）は最短詰みを保証する初手ではありません`;

type VerifyIntermediateLoop<
  RemPositions extends readonly Position[],
  RemMoves extends readonly string[],
  CurPly extends number,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  MaxNodes extends number,
> = RemMoves extends readonly []
  ? { ok: true }
  : RemPositions extends readonly [
        infer Pos extends Position,
        ...infer RestPos extends readonly Position[],
      ]
    ? RemMoves extends readonly [
        infer NextMove extends string,
        ...infer RestMoves extends readonly string[],
      ]
      ? [Pos["turn"]] extends [Attacker]
        ? // 攻め方の途中局面：残手数 RemMoves["length"] で最短詰みかつ NextMove が最短初手かを確認
          Solve<
            Pos,
            {
              rules: Rules;
              maxDepth: RemMoves["length"];
              maxNodes: MaxNodes;
              fillDefenderHand: false;
            }
          > extends infer SRes
          ? SRes extends {
              status: "solved";
              mateIn: infer M extends number;
              firstMoves: infer FMs extends readonly string[];
            }
            ? [M] extends [RemMoves["length"]]
              ? NextMove extends FMs[number]
                ? VerifyIntermediateLoop<
                    RestPos,
                    RestMoves,
                    Inc<CurPly>,
                    Attacker,
                    Rules,
                    MaxNodes
                  >
                : {
                    ok: false;
                    status: "invalid";
                    ply: CurPly;
                    reason: "intermediate-not-optimal";
                    message: FormatIntermediateNonOptimalMove<CurPly, NextMove>;
                  }
              : {
                  ok: false;
                  status: "invalid";
                  ply: Dec<CurPly>;
                  reason: "intermediate-not-optimal";
                  message: `${Dec<CurPly>}手目：玉方の応手が最長ではありません（残り${M}手詰の筋があります）`;
                }
            : SRes extends { status: "no-mate" }
              ? {
                  ok: false;
                  status: "invalid";
                  ply: Dec<CurPly>;
                  reason: "intermediate-not-optimal";
                  message: `${Dec<CurPly>}手目：この局面以降は強制詰みではありません`;
                }
              : SRes extends { status: infer Lim extends "depth-limit" | "node-limit" }
                ? {
                    ok: false;
                    status: "unverified";
                    ply: CurPly;
                    solverStatus: Lim;
                  }
                : {
                    ok: false;
                    status: "internal-error";
                    ply: CurPly;
                    reason: "internal-error";
                    message: `${CurPly}手目：内部エラー：途中最適性の検証中に内部エラーが発生しました`;
                  }
          : {
              ok: false;
              status: "internal-error";
              ply: CurPly;
              reason: "internal-error";
              message: `${CurPly}手目：内部エラー：途中最適性の検証中に内部エラーが発生しました`;
            }
        : // 玉方の途中局面：次の攻め方局面（RestPos[0]）の検証で玉方最長を検証するため1手進める
          VerifyIntermediateLoop<
            RestPos,
            RestMoves,
            Inc<CurPly>,
            Attacker,
            Rules,
            MaxNodes
          >
      : { ok: true }
    : { ok: true };

type RunOptimalityCheck<
  InitPos extends Position,
  FinalPos extends Position,
  Positions extends readonly Position[],
  Moves extends readonly string[],
  MoveCount extends number,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  CheckIntermediate extends boolean,
  MaxDepth extends number,
  MaxNodes extends number,
> = Solve<
  InitPos,
  {
    rules: Rules;
    maxDepth: MaxDepth;
    maxNodes: MaxNodes;
    fillDefenderHand: false;
  }
> extends infer RootRes
  ? RootRes extends { status: "no-mate" }
    ? {
        valid: false;
        status: "invalid";
        ply: 0;
        reason: "not-forced-mate";
        message: "初期局面：強制詰みではありません（玉方に逃れがあります）";
        moves: Moves;
      }
    : RootRes extends { status: infer Lim extends "depth-limit" | "node-limit" }
      ? {
          valid: false;
          status: "unverified";
          ply: 0;
          reason: "optimality-unverified";
          message: "探索上限に達したため強制詰み・最短性の検証が完了していません";
          moves: Moves;
          moveCount: MoveCount;
          positions: Positions;
          initialPosition: InitPos;
          finalPosition: FinalPos;
          remainingAttackerHand: FinalPos["hands"][Attacker];
          turn: FinalPos["turn"];
          // ルート探索時点で上限到達し途中局面へ未到達のため scope は "root-only"
          optimality: {
            checked: true;
            scope: "root-only";
            status: "unverified";
            solverStatus: Lim;
          };
        }
      : RootRes extends {
            status: "solved";
            mateIn: infer ShortestMate extends number;
            firstMoves: infer ShortestFirstMoves extends readonly string[];
          }
        ? [MoveCount] extends [ShortestMate]
          ? Moves extends readonly [
              infer FirstMove extends string,
              ...infer TailMoves extends readonly string[],
            ]
            ? FirstMove extends ShortestFirstMoves[number]
              ? [CheckIntermediate] extends [true]
                ? VerifyIntermediateLoop<
                    Positions,
                    TailMoves,
                    2,
                    Attacker,
                    Rules,
                    MaxNodes
                  > extends infer MidRes
                  ? MidRes extends { ok: true }
                    ? {
                        valid: true;
                        status: "checkmate";
                        moves: Moves;
                        moveCount: MoveCount;
                        positions: Positions;
                        initialPosition: InitPos;
                        finalPosition: FinalPos;
                        remainingAttackerHand: FinalPos["hands"][Attacker];
                        turn: FinalPos["turn"];
                        optimality: {
                          checked: true;
                          scope: "intermediate";
                          status: "verified";
                          shortestMateIn: ShortestMate;
                          shortestFirstMoves: ShortestFirstMoves;
                        };
                      }
                    : MidRes extends {
                          ok: false;
                          status: "unverified";
                          ply: infer UnvPly extends number;
                          solverStatus: infer Lim extends "depth-limit" | "node-limit";
                        }
                      ? {
                          valid: false;
                          status: "unverified";
                          ply: UnvPly;
                          reason: "optimality-unverified";
                          message: `${UnvPly}手目：探索上限に達したため途中局面の最適性を検証できませんでした`;
                          moves: Moves;
                          moveCount: MoveCount;
                          positions: Positions;
                          initialPosition: InitPos;
                          finalPosition: FinalPos;
                          remainingAttackerHand: FinalPos["hands"][Attacker];
                          turn: FinalPos["turn"];
                          optimality: {
                            checked: true;
                            scope: "intermediate";
                            status: "unverified";
                            solverStatus: Lim;
                          };
                        }
                      : MidRes extends {
                            ok: false;
                            status: "internal-error";
                            ply: infer ErrPly extends number;
                            message: infer Msg extends string;
                          }
                        ? {
                            valid: false;
                            status: "internal-error";
                            ply: ErrPly;
                            reason: "internal-error";
                            internalReason: "unexpected-state";
                            message: Msg;
                            moves: Moves;
                          }
                        : MidRes extends {
                              ok: false;
                              status: "invalid";
                              ply: infer ErrPly extends number;
                              reason: infer Reason extends "intermediate-not-optimal";
                              message: infer Msg extends string;
                            }
                          ? {
                              valid: false;
                              status: "invalid";
                              ply: ErrPly;
                              reason: Reason;
                              message: Msg;
                              moves: Moves;
                            }
                          : {
                              valid: false;
                              status: "internal-error";
                              ply: 0;
                              reason: "internal-error";
                              internalReason: "unexpected-state";
                              message: "内部エラー：途中最適性の検証中に内部エラーが発生しました";
                              moves: Moves;
                            }
                  : {
                      valid: false;
                      status: "internal-error";
                      ply: 0;
                      reason: "internal-error";
                      internalReason: "unexpected-state";
                      message: "内部エラー：途中最適性の検証中に内部エラーが発生しました";
                      moves: Moves;
                    }
                : {
                    valid: true;
                    status: "checkmate";
                    moves: Moves;
                    moveCount: MoveCount;
                    positions: Positions;
                    initialPosition: InitPos;
                    finalPosition: FinalPos;
                    remainingAttackerHand: FinalPos["hands"][Attacker];
                    turn: FinalPos["turn"];
                    optimality: {
                      checked: true;
                      scope: "root-only";
                      status: "root-verified";
                      shortestMateIn: ShortestMate;
                      shortestFirstMoves: ShortestFirstMoves;
                      note: "初期局面の強制詰み・最短手数・最短初手のみ検証済み（途中局面の最適性は未検証）";
                    };
                  }
              : {
                  valid: false;
                  status: "invalid";
                  ply: 1;
                  reason: "not-optimal-first-move";
                  message: FormatNonOptimalFirstMove<FirstMove>;
                  moves: Moves;
                }
            : {
                valid: false;
                status: "invalid";
                ply: 0;
                reason: "empty-answer";
                message: "手順が空です";
              }
          : {
              valid: false;
              status: "invalid";
              ply: 0;
              reason: "not-shortest-mate";
              message: `最短詰み手数（${ShortestMate}手）と一致しません（入力は${MoveCount}手）`;
              moves: Moves;
            }
        : {
            valid: false;
            status: "internal-error";
            ply: 0;
            reason: "internal-error";
            internalReason: "unexpected-state";
            message: "内部エラー：強制詰み検証中に探索エンジンが内部エラーを返しました";
            moves: Moves;
          }
  : {
      valid: false;
      status: "internal-error";
      ply: 0;
      reason: "internal-error";
      internalReason: "unexpected-state";
      message: "内部エラー：強制詰み検証中に内部エラーが発生しました";
      moves: Moves;
    };

/**
 * 内部用：最終局面の 3 状態詰み判定結果（`CheckmateOutcome`）を受け取って
 * `CheckPuzzle` の最終結果を組み立てるディスパッチャ。
 * 内部エラーや `never` を「未詰み（ユーザー誤答）」と混同せず、`status: "internal-error"` として伝播する。
 */
export type FinalizeCheckPuzzleWithCheckmateOutcome<
  Outcome extends CheckmateOutcome,
  InitPos extends Position,
  FinalPos extends Position,
  Positions extends readonly Position[],
  Moves extends readonly USIMove[],
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Options extends PuzzleOptions = {},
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
      ? (ResolveBoolOpt<Options, "verifyOptimality"> extends true
          ? true
          : ResolveBoolOpt<Options, "verifyIntermediateOptimality">) extends true
        ? RunOptimalityCheck<
            InitPos,
            FinalPos,
            Positions,
            Moves,
            Moves["length"],
            Attacker,
            Rules,
            ResolveBoolOpt<Options, "verifyIntermediateOptimality">,
            ResolveOptMaxDepth<Options, Moves["length"]>,
            ResolveOptMaxNodes<Options>
          >
        : {
            valid: true;
            status: "checkmate";
            moves: Moves;
            moveCount: Moves["length"];
            positions: Positions;
            initialPosition: InitPos;
            finalPosition: FinalPos;
            remainingAttackerHand: FinalPos["hands"][Attacker];
            turn: FinalPos["turn"];
            optimality: {
              checked: false;
              scope: "none";
              status: "not-checked";
            };
          }
      : Outcome extends { status: "not-checkmate" }
        ? {
            valid: false;
            status: "invalid";
            ply: Moves["length"];
            reason: "not-checkmate";
            message: "最終局面が詰んでいません";
            moves: Moves;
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
 * 完成した詰め筋の検証 API（Section 9.2 & 9.3）。
 *
 * - デフォルト（`verifyOptimality: false`）では `Solve` を呼び出さず、
 *   1手ごとの合法性・連続王手・持ち駒/手番引き継ぎ・最終局面の詰みのみを高速検証する。
 * - `{ verifyOptimality: true }` を明示した場合のみ既存 `Solve` を呼び出し、
 *   初期局面の強制詰み・最短手数・最短初手を検証する（`verifyIntermediateOptimality: true` で途中最適性も検証可）。
 * - 詰み判定で内部エラーが発生した場合は誤答（`status: "invalid"`）と区別し、`status: "internal-error"` を返す。
 * - 探索上限に到達した場合は誤答（`status: "invalid"`）と区別し、`status: "unverified"` を返す。
 */
export type CheckPuzzle<
  Problem extends string | Position,
  Answer extends readonly string[],
  Options extends PuzzleOptions = {},
> = ValidateLineCore<Problem, Answer, Options> extends infer Core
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
            valid: false;
            status: "invalid";
            ply: 0;
            reason: "empty-answer";
            message: "解答手順が空です（1手以上の盤面を記述してください）";
          }
        : [FinalPos["turn"]] extends [Opponent<Attacker>]
          ? FinalizeCheckPuzzleWithCheckmateOutcome<
              EvaluateCheckmateUnchecked<FinalPos, Rules>,
              InitPos,
              FinalPos,
              Positions,
              Moves,
              Attacker,
              Rules,
              Options
            >
          : {
              valid: false;
              status: "invalid";
              ply: Moves["length"];
              reason: "ended-on-defender-turn";
              message: "最終手が玉方の指し手で終わっています（攻め方の王手で詰ませてください）";
              moves: Moves;
            }
      : {
          valid: false;
          status: "internal-error";
          ply: 0;
          reason: "internal-error";
          internalReason: "unexpected-state";
          message: "内部エラー：詰将棋検証中に内部エラーが発生しました";
        }
  : {
      valid: false;
      status: "internal-error";
      ply: 0;
      reason: "internal-error";
      internalReason: "unexpected-state";
      message: "内部エラー：詰将棋検証中に内部エラーが発生しました";
    };
