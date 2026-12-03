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
import type { GenerateDefenseMovesTupleUnchecked } from "../tsume/defense-moves";
import type {
  FilterUselessInterpositionsUnchecked,
  IsUselessDropInterpositionUnchecked,
} from "../tsume/useless-interposition";
import type { InferMoveFromBoardUnchecked } from "./infer-move";
import type { ResolveInitialPuzzlePosition } from "./resolve-initial";
import type {
  FormatDiagramErrorMessage,
  FormatPlyPrefix,
  IsValidPuzzleOptions,
  MoveInferenceError,
  PuzzleErrorReason,
  PuzzleInvalidResult,
  PuzzleOptions,
  PuzzleRulesMode,
} from "./types";

/**
 * 1 手分の盤面遷移検証の詳細結果。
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
      ply: number;
      reason: PuzzleErrorReason;
      message: string;
    };

/**
 * 指定ルールモード（`"tsume"` / `"all-defenses"`）における玉方の有効応手タプルを取得する（内部用）。
 * 既存の `GenerateDefenseMovesTupleUnchecked` と `FilterUselessInterpositionsUnchecked` を再利用する。
 * `never` は生成失敗として保持し、空タプル（詰み）と混同しない。
 */
export type EffectiveDefenseMovesUnchecked<
  P extends Position,
  Rules extends PuzzleRulesMode,
> = GenerateDefenseMovesTupleUnchecked<P> extends infer Moves extends readonly Move[]
  ? [Moves] extends [never]
    ? never
    : [Rules] extends ["all-defenses"]
      ? Moves
      : FilterUselessInterpositionsUnchecked<P, Moves>
  : never;

/**
 * 指定ルールモードにおいて、手番側（玉方）が実質的に詰んでいるかを判定する（内部用）。
 * - 王手がかかっており、かつ有効応手が空タプル（`readonly []`）であること。
 * - 応手生成結果が `never` の場合は `"error"` 相当として `false` を返し、詰みと誤認しない。
 */
export type IsEffectiveCheckmateUnchecked<
  P extends Position,
  Rules extends PuzzleRulesMode,
> = IsInCheckUnchecked<P["board"], P["turn"]> extends true
  ? EffectiveDefenseMovesUnchecked<P, Rules> extends infer DefMoves extends readonly Move[]
    ? [DefMoves] extends [never]
      ? false
      : [DefMoves] extends [readonly []]
        ? true
        : false
    : false
  : false;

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
    IsInCheckUnchecked<NextPos["board"], Opponent<Attacker>> extends true
    ? VerifyAnnotatedHands<HS, NextPos, Attacker> extends true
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
        }
    : {
        ok: false;
        ply: Ply;
        reason: "not-checking";
        message: `${FormatPlyPrefix<Ply>}攻め方の指し手が王手になっていません`;
      }
  : // 玉方の手番：`rules: "tsume"` では既存の無駄合判定と整合させる
    ([Rules] extends ["tsume"]
        ? [M] extends [DropMove]
          ? IsUselessDropInterpositionUnchecked<BeforePos, M>
          : false
        : false) extends true
    ? {
        ok: false;
        ply: Ply;
        reason: "useless-interposition";
        message: `${FormatPlyPrefix<Ply>}無駄合の応手です（rules: "tsume" では除外されます）`;
      }
    : VerifyAnnotatedHands<HS, NextPos, Attacker> extends true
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

/**
 * 内部用：検証済み局面 `BeforePos` から次の日本語盤面 `AfterDiagram` への 1 手遷移を検証する。
 * - 既に詰み（`rules: "tsume"` の無駄合のみによる実質詰み含む）なら `"already-checkmate"` で拒否。
 * - 盤面差分から指し手を推定し、合法性・連続王手・無駄合・明示持ち駒/手番一致を検証。
 */
export type ValidateTransitionUnchecked<
  BeforePos extends Position,
  AfterDiagram extends string,
  Attacker extends Side,
  Rules extends PuzzleRulesMode,
  Ply extends number,
> = ([BeforePos["turn"]] extends [Opponent<Attacker>]
  ? IsEffectiveCheckmateUnchecked<BeforePos, Rules>
  : false) extends true
  ? {
      ok: false;
      ply: Ply;
      reason: "already-checkmate";
      message: `${FormatPlyPrefix<Ply>}既に詰んでいる局面から指し手が続いています`;
    }
  : ParseDiagramRaw<AfterDiagram> extends infer Raw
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
                  ply: Ply;
                  reason: "internal-error";
                  message: `${FormatPlyPrefix<Ply>}指し手推定中に内部エラーが発生しました`;
                }
          : {
              ok: false;
              ply: Ply;
              reason: "internal-error";
              message: `${FormatPlyPrefix<Ply>}指し手推定中に内部エラーが発生しました`;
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
