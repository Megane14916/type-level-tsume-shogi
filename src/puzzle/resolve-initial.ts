import type { Equal, IsUnion } from "../core/types";
import type {
  BuildRawPositionFromParsed,
  DiagramHandSpec,
  DiagramParseError,
  DiagramTurnSpec,
  ParseDiagramRaw,
  ResolveParsedDiagramOutcome,
} from "../notation/diagram";
import type {
  ResolvePositionOutcomeInternal,
  SFENParseError,
} from "../notation/sfen";
import type { Board } from "../position/board";
import type { Hand } from "../position/hand";
import type { FillDefenderHandUnchecked } from "../position/inventory";
import type { Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { ValidatePosition, ValidationError } from "../position/validate";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  FormatDiagramErrorMessage,
  PuzzleOptions,
} from "./types";

type IsAny<T> = Equal<T, any>;

type ResolveFill<
  Options extends PuzzleOptions,
  DefaultFill extends boolean,
> = "fillDefenderHand" extends keyof Options
  ? [Options["fillDefenderHand"]] extends [undefined]
    ? DefaultFill
    : Options["fillDefenderHand"] extends boolean
      ? Options["fillDefenderHand"]
      : DefaultFill
  : DefaultFill;

type MapSFENErr<E extends SFENParseError> =
  E extends ValidationError ? E : "invalid-position";

/**
 * 初期局面（手番＝攻め方、相手＝玉方）におけるデフォルトの残り駒補完判定。
 * 玉方側の持ち駒が `explicit` で明示されている場合のみ `false`、それ以外は `true`。
 */
type DefaultFillForAttackerDiagram<
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
> = (TS extends { specified: true; turn: infer T extends Side } ? T : "b") extends infer Turn extends Side
  ? [Turn] extends ["b"]
    ? HS extends { kind: "explicit"; w: Hand }
      ? false
      : true
    : HS extends { kind: "explicit"; b: Hand }
      ? false
      : true
  : true;

/**
 * 初期局面（日本語盤面または `Position`）を解決・検証する共通ヘルパー。
 * - 日本語盤面で玉方持ち駒が明示されている場合（両持ち駒明示または玉方のみの明示）はデフォルト `fillDefenderHand: false`。
 * - `持駒：`（攻め方のみ）や持ち駒省略時は詰将棋規約どおりデフォルト `fillDefenderHand: true`。
 * - 残り駒補完は初期局面解決時にのみ実施し、途中局面では一切再補完しない。
 * - 初期局面で既に玉方が王手を受けている違法局面は `initial-position-already-in-check` として拒否する。
 */
export type ResolveInitialPuzzlePosition<
  Problem extends string | Position,
  Options extends PuzzleOptions,
> = IsAny<Problem> extends true
  ? {
      ok: false;
      error: {
        valid: false;
        status: "invalid";
        ply: 0;
        reason: "invalid-input";
        message: "初期局面：初期盤面が不正です（any）";
      };
    }
  : [Problem] extends [never]
    ? {
        ok: false;
        error: {
          valid: false;
          status: "invalid";
          ply: 0;
          reason: "invalid-input";
          message: "初期局面：初期盤面が不正です（never）";
        };
      }
    : IsUnion<Problem> extends true
      ? {
          ok: false;
          error: {
            valid: false;
            status: "invalid";
            ply: 0;
            reason: "invalid-input";
            message: "初期局面：初期盤面が曖昧な Union 型です";
          };
        }
      : [Problem] extends [string]
        ? string extends Problem
          ? {
              ok: false;
              error: {
                valid: false;
                status: "invalid";
                ply: 0;
                reason: "invalid-diagram-format";
                message: "初期局面：具体的なリテラル型として盤面を記述してください";
              };
            }
          : ParseDiagramRaw<Problem> extends infer PreRaw
            ? PreRaw extends { ok: false; reason: infer R extends DiagramParseError }
              ? {
                  ok: false;
                  error: {
                    valid: false;
                    status: "invalid";
                    ply: 0;
                    reason: R;
                    message: FormatDiagramErrorMessage<R, 0>;
                  };
                }
              : PreRaw extends {
                    ok: true;
                    board: infer InitBoard extends Board;
                    handSpec: infer HS extends DiagramHandSpec;
                    turnSpec: infer TS extends DiagramTurnSpec;
                  }
                ? ResolveFill<
                    Options,
                    DefaultFillForAttackerDiagram<HS, TS>
                  > extends infer Fill extends boolean
                  ? ResolveParsedDiagramOutcome<
                      InitBoard,
                      HS,
                      TS,
                      { fillDefenderHand: Fill; mode: "tsume" },
                      Fill
                    > extends infer Res
                    ? Res extends { ok: true; position: infer InitPos extends Position }
                      ? IsInCheckUnchecked<
                          InitPos["board"],
                          Opponent<InitPos["turn"]>
                        > extends true
                        ? {
                            ok: false;
                            error: {
                              valid: false;
                              status: "invalid";
                              ply: 0;
                              reason: "initial-position-already-in-check";
                              message: "初期局面：最初から玉方に王手がかかっています";
                            };
                          }
                        : { ok: true; position: InitPos }
                      : Res extends { ok: false; reason: infer R extends DiagramParseError }
                        ? {
                            ok: false;
                            error: {
                              valid: false;
                              status: "invalid";
                              ply: 0;
                              reason: R;
                              message: FormatDiagramErrorMessage<R, 0>;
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
                      }
                  : never
                : {
                    ok: false;
                    error: {
                      valid: false;
                      status: "invalid";
                      ply: 0;
                      reason: "invalid-diagram-format";
                      message: "初期局面：初期盤面が不正です";
                    };
                  }
            : {
                ok: false;
                error: {
                  valid: false;
                  status: "invalid";
                  ply: 0;
                  reason: "invalid-diagram-format";
                  message: "初期局面：初期盤面が不正です";
                };
              }
        : [Problem] extends [Position]
          ? ResolveFill<Options, false> extends infer Fill extends boolean
            ? ResolvePositionOutcomeInternal<
                Problem,
                { fillDefenderHand: Fill; mode: "tsume" },
                Fill,
                "tsume"
              > extends infer Res
              ? Res extends { ok: true; position: infer InitPos extends Position }
                ? IsInCheckUnchecked<
                    InitPos["board"],
                    Opponent<InitPos["turn"]>
                  > extends true
                  ? {
                      ok: false;
                      error: {
                        valid: false;
                        status: "invalid";
                        ply: 0;
                        reason: "initial-position-already-in-check";
                        message: "初期局面：最初から玉方に王手がかかっています";
                      };
                    }
                  : { ok: true; position: InitPos }
                : Res extends { ok: false; reason: infer R extends SFENParseError }
                  ? {
                      ok: false;
                      error: {
                        valid: false;
                        status: "invalid";
                        ply: 0;
                        reason: MapSFENErr<R>;
                        message: FormatDiagramErrorMessage<MapSFENErr<R>, 0>;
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
                }
            : never
          : {
              ok: false;
              error: {
                valid: false;
                status: "invalid";
                ply: 0;
                reason: "invalid-input";
                message: "初期局面：不正な入力です";
              };
            };

/**
 * 玉方手番の局面（`turn` 側が玉方）におけるデフォルト残り駒補完判定。
 * 玉方側（`turn` 側）の持ち駒が明示されている（`持駒：` または該当手番の `explicit`）場合は `false`。
 */
type DefaultFillForDefenderDiagram<
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
> = HS extends { kind: "attacker-only" }
  ? false
  : (TS extends { specified: true; turn: infer T extends Side } ? T : "b") extends infer Turn extends Side
    ? [Turn] extends ["b"]
      ? HS extends { kind: "explicit"; b: Hand }
        ? false
        : true
      : HS extends { kind: "explicit"; w: Hand }
        ? false
        : true
    : true;

type ValidateAndOptionallyFillDefender<
  RawPos extends Position,
  Fill extends boolean,
> = ValidatePosition<
  RawPos,
  { mode: "tsume"; defender: RawPos["turn"] }
> extends { valid: true; position: infer ValidPos extends Position }
  ? [Fill] extends [true]
    ? { ok: true; position: FillDefenderHandUnchecked<ValidPos, ValidPos["turn"]> }
    : { ok: true; position: ValidPos }
  : { ok: false };

/**
 * 玉方手番の局面（`DefenseMovesUSI` 用）を解決・検証するヘルパー。
 * 手番側（`turn`）を玉方として `ValidatePosition`（`mode: "tsume", defender: turn`）および
 * 任意の `FillDefenderHandUnchecked` を適用するため、片玉（`v玉` のみ）の日本語盤面や `Position` でも正しく動作する。
 */
export type ResolveDefenderPosition<
  Input extends string | Position,
  Options extends PuzzleOptions,
> = IsAny<Input> extends true
  ? { ok: false }
  : [Input] extends [never]
    ? { ok: false }
    : IsUnion<Input> extends true
      ? { ok: false }
      : [Input] extends [string]
        ? string extends Input
          ? { ok: false }
          : ParseDiagramRaw<Input> extends {
                ok: true;
                board: infer B extends Board;
                handSpec: infer HS extends DiagramHandSpec;
                turnSpec: infer TS extends DiagramTurnSpec;
              }
            ? BuildRawPositionFromParsed<B, HS, TS> extends infer RawPos extends Position
              ? ResolveFill<
                  Options,
                  DefaultFillForDefenderDiagram<HS, TS>
                > extends infer Fill extends boolean
                ? ValidateAndOptionallyFillDefender<RawPos, Fill>
                : { ok: false }
              : { ok: false }
            : { ok: false }
        : [Input] extends [Position]
          ? ResolveFill<Options, false> extends infer Fill extends boolean
            ? ValidateAndOptionallyFillDefender<Input, Fill>
            : { ok: false }
          : { ok: false };
