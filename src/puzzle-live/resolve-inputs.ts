import type { Equal, IsUnion } from "../core/types";
import type {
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
import type {
  EmptyHand,
  Hand,
  NormalizeHandUnchecked,
} from "../position/hand";
import type { Opponent, Side } from "../position/piece";
import type { Position } from "../position/position";
import type { ValidatePosition, ValidationError } from "../position/validate";
import type { FormatDiagramErrorMessage } from "../puzzle/types";
import type { IsInCheckUnchecked } from "../rules/check";
import type {
  CheckBoardInvalidPositionResult,
  CheckBoardOptions,
  LiveInvalidPositionReason,
} from "./types";

type IsAny<T> = Equal<T, any>;

type ResolveFillOpt<
  Options extends CheckBoardOptions,
  DefaultFill extends boolean,
> = "fillDefenderHand" extends keyof Options
  ? [Options["fillDefenderHand"]] extends [undefined]
    ? DefaultFill
    : Options["fillDefenderHand"] extends boolean
      ? Options["fillDefenderHand"]
      : DefaultFill
  : DefaultFill;

type DefaultFillForAttackerDiagram<
  HS extends DiagramHandSpec,
  TS extends DiagramTurnSpec,
> = (TS extends { specified: true; turn: infer T extends Side }
  ? T
  : "b") extends infer Turn extends Side
  ? [Turn] extends ["b"]
    ? HS extends { kind: "explicit"; w: Hand }
      ? false
      : true
    : HS extends { kind: "explicit"; b: Hand }
      ? false
      : true
  : true;

type FormatProblemError<
  Reason extends LiveInvalidPositionReason,
  Msg extends string,
> = {
  ok: false;
  error: {
    readonly valid: false;
    readonly status: "invalid-position";
    readonly target: "problem";
    readonly reason: Reason;
    readonly message: Msg;
  };
};

type FormatBoardError<
  Reason extends LiveInvalidPositionReason,
  Msg extends string,
> = {
  ok: false;
  error: {
    readonly valid: false;
    readonly status: "invalid-position";
    readonly target: "board";
    readonly reason: Reason;
    readonly message: Msg;
  };
};

type FormatSFENErrorMessage<Reason extends SFENParseError> =
  Reason extends ValidationError
    ? FormatDiagramErrorMessage<Reason, 0>
    : [Reason] extends ["invalid-sfen-format"]
      ? "初期局面：SFEN 形式が不正です"
      : [Reason] extends ["invalid-sfen-board"]
        ? "初期局面：SFEN の盤面表記が不正です"
        : [Reason] extends ["invalid-sfen-turn"]
          ? "初期局面：SFEN の手番表記が不正です"
          : [Reason] extends ["invalid-sfen-hand"]
            ? "初期局面：SFEN の持ち駒表記が不正です"
            : [Reason] extends ["invalid-sfen-move-number"]
              ? "初期局面：SFEN の手数表記が不正です"
              : "初期局面：初期盤面が不正です";

type FinalizeInitialPositionCheck<InitPos extends Position> =
  IsInCheckUnchecked<
    InitPos["board"],
    Opponent<InitPos["turn"]>
  > extends true
    ? FormatProblemError<
        "initial-position-already-in-check",
        "初期局面：最初から玉方に王手がかかっています"
      >
    : { ok: true; position: InitPos };

type ResolveDiagramProblem<
  Problem extends string,
  Options extends CheckBoardOptions,
> = ParseDiagramRaw<Problem> extends infer PreRaw
  ? PreRaw extends { ok: false; reason: infer R extends DiagramParseError }
    ? FormatProblemError<R, FormatDiagramErrorMessage<R, 0>>
    : PreRaw extends {
          ok: true;
          board: infer InitBoard extends Board;
          handSpec: infer HS extends DiagramHandSpec;
          turnSpec: infer TS extends DiagramTurnSpec;
        }
      ? ResolveFillOpt<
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
            ? FinalizeInitialPositionCheck<InitPos>
            : Res extends {
                  ok: false;
                  reason: infer R extends DiagramParseError;
                }
              ? FormatProblemError<R, FormatDiagramErrorMessage<R, 0>>
              : FormatProblemError<
                  "invalid-position",
                  "初期局面：初期盤面が不正です"
                >
          : FormatProblemError<
              "invalid-position",
              "初期局面：初期盤面が不正です"
            >
        : never
      : FormatProblemError<
          "invalid-diagram-format",
          "初期局面：初期盤面が不正です"
        >
  : FormatProblemError<
      "invalid-diagram-format",
      "初期局面：初期盤面が不正です"
    >;

type ResolveSFENOrPositionProblem<
  Problem extends string | Position,
  Options extends CheckBoardOptions,
  DefaultFill extends boolean,
> = ResolveFillOpt<Options, DefaultFill> extends infer Fill extends boolean
  ? ResolvePositionOutcomeInternal<
      Problem,
      { fillDefenderHand: Fill; mode: "tsume" },
      DefaultFill,
      "tsume"
    > extends infer Res
    ? Res extends { ok: true; position: infer InitPos extends Position }
      ? FinalizeInitialPositionCheck<InitPos>
      : Res extends {
            ok: false;
            status: "invalid-position";
            reason: infer R extends SFENParseError;
          }
        ? FormatProblemError<R, FormatSFENErrorMessage<R>>
        : FormatProblemError<
            "invalid-position",
            "初期局面：初期盤面が不正です"
          >
    : FormatProblemError<"invalid-position", "初期局面：初期盤面が不正です">
  : never;

/**
 * 初期局面（SFEN 文字列・日本語テキスト盤面・`Position` 型）を共通パイプラインで解決・検証する。
 */
export type ResolveLiveProblem<
  Problem extends string | Position,
  Options extends CheckBoardOptions,
> = IsAny<Problem> extends true
  ? FormatProblemError<"invalid-input", "初期局面：初期盤面が不正です（any）">
  : [Problem] extends [never]
    ? FormatProblemError<
        "invalid-input",
        "初期局面：初期盤面が不正です（never）"
      >
    : IsUnion<Problem> extends true
      ? FormatProblemError<
          "invalid-input",
          "初期局面：初期盤面が曖昧な Union 型です"
        >
      : [Problem] extends [string]
        ? string extends Problem
          ? FormatProblemError<
              "invalid-diagram-format",
              "初期局面：具体的なリテラル型として盤面を記述してください"
            >
          : Problem extends `${string}\n${string}`
            ? ResolveDiagramProblem<Problem, Options>
            : ResolveSFENOrPositionProblem<Problem, Options, true>
        : [Problem] extends [Position]
          ? ResolveSFENOrPositionProblem<Problem, Options, false>
          : FormatProblemError<"invalid-input", "初期局面：不正な入力です">;

type BuildBoardValidationHands<
  HS extends DiagramHandSpec,
  Attacker extends Side,
> = HS extends { kind: "omitted" }
  ? { b: EmptyHand; w: EmptyHand }
  : HS extends { kind: "attacker-only"; hand: infer H extends Hand }
    ? {
        b: [Attacker] extends ["b"] ? H : EmptyHand;
        w: [Attacker] extends ["w"] ? H : EmptyHand;
      }
    : HS extends { kind: "explicit" }
      ? {
          b: HS extends { b: infer BH extends Hand } ? BH : EmptyHand;
          w: HS extends { w: infer WH extends Hand } ? WH : EmptyHand;
        }
      : { b: EmptyHand; w: EmptyHand };

type NormalizeDiagramHandSpec<HS extends DiagramHandSpec> = HS extends {
  kind: "omitted";
}
  ? { kind: "omitted" }
  : HS extends { kind: "attacker-only"; hand: infer H extends Hand }
    ? { kind: "attacker-only"; hand: NormalizeHandUnchecked<H> }
    : HS extends { kind: "explicit" }
      ? HS extends { b: infer BH extends Hand; w: infer WH extends Hand }
        ? {
            kind: "explicit";
            b: NormalizeHandUnchecked<BH>;
            w: NormalizeHandUnchecked<WH>;
          }
        : HS extends { b: infer BH extends Hand }
          ? { kind: "explicit"; b: NormalizeHandUnchecked<BH> }
          : HS extends { w: infer WH extends Hand }
            ? { kind: "explicit"; w: NormalizeHandUnchecked<WH> }
            : { kind: "omitted" }
      : { kind: "omitted" };

type FormatTargetBoardError<Reason extends DiagramParseError> =
  Reason extends ValidationError
    ? [Reason] extends ["missing-king"]
      ? "編集盤面：必要な玉が存在しません"
      : [Reason] extends ["too-many-kings"]
        ? "編集盤面：玉の枚数が上限を超えています"
        : [Reason] extends ["piece-limit-exceeded"]
          ? "編集盤面：駒の総数が将棋のルール上限を超えています"
          : [Reason] extends ["immobile-piece"]
            ? "編集盤面：行き所のない駒が存在します"
            : [Reason] extends ["double-pawn"]
              ? "編集盤面：二歩の局面です"
              : "編集盤面：盤面の局面内容が不正です"
    : [Reason] extends ["invalid-diagram-coordinates"]
      ? "編集盤面：座標ラベルが不正です"
      : [Reason] extends ["invalid-diagram-board"]
        ? "編集盤面：盤面が9段×9マスになっていません"
        : [Reason] extends ["invalid-diagram-piece"]
          ? "編集盤面：存在しない駒表記または不正な v 指定が含まれています"
          : [Reason] extends ["invalid-diagram-hand"]
            ? "編集盤面：持ち駒の表記または枚数が不正です"
            : [Reason] extends ["invalid-diagram-turn"]
              ? "編集盤面：手番の指定が不正です"
              : "編集盤面：テキスト盤面の形式が不正です";

/**
 * ユーザーが編集した単一日本語テキスト盤面を解析・正規化・構造検証する。
 * 玉方の残り駒補完はここでは適用せず、省略された持ち駒・手番は `handSpec` / `turnSpec` に保持する。
 */
export type ResolveLiveTargetBoard<
  BoardInput extends string,
  Attacker extends Side,
> = IsAny<BoardInput> extends true
  ? FormatBoardError<"invalid-input", "編集盤面：盤面が不正です（any）">
  : [BoardInput] extends [never]
    ? FormatBoardError<"invalid-input", "編集盤面：盤面が不正です（never）">
    : IsUnion<BoardInput> extends true
      ? FormatBoardError<
          "invalid-input",
          "編集盤面：盤面が曖昧な Union 型です"
        >
      : string extends BoardInput
        ? FormatBoardError<
            "invalid-diagram-format",
            "編集盤面：具体的なリテラル型として盤面を記述してください"
          >
        : ParseDiagramRaw<BoardInput> extends infer Raw
          ? Raw extends {
              ok: false;
              reason: infer R extends DiagramParseError;
            }
            ? FormatBoardError<R, FormatTargetBoardError<R>>
            : Raw extends {
                  ok: true;
                  board: infer RawBoard extends Board;
                  handSpec: infer HS extends DiagramHandSpec;
                  turnSpec: infer TS extends DiagramTurnSpec;
                }
              ? ValidatePosition<
                  {
                    board: RawBoard;
                    hands: BuildBoardValidationHands<HS, Attacker>;
                    turn: TS extends { specified: true; turn: infer T extends Side }
                      ? T
                      : Attacker;
                  },
                  { mode: "tsume"; defender: Opponent<Attacker> }
                > extends infer Val
                ? Val extends { valid: true; position: infer ValidPos extends Position }
                  ? {
                      ok: true;
                      board: ValidPos["board"];
                      handSpec: NormalizeDiagramHandSpec<HS>;
                      turnSpec: TS;
                    }
                  : Val extends {
                        valid: false;
                        reason: infer VErr extends ValidationError;
                      }
                    ? FormatBoardError<VErr, FormatTargetBoardError<VErr>>
                    : FormatBoardError<
                        "invalid-position",
                        "編集盤面：盤面の局面内容が不正です"
                      >
                : FormatBoardError<
                    "invalid-position",
                    "編集盤面：盤面の局面内容が不正です"
                  >
              : FormatBoardError<
                  "invalid-diagram-format",
                  "編集盤面：テキスト盤面の形式が不正です"
                >
          : FormatBoardError<
              "invalid-diagram-format",
              "編集盤面：テキスト盤面の形式が不正です"
            >;

export type ResolveLiveProblemResult =
  | { ok: true; position: Position }
  | { ok: false; error: CheckBoardInvalidPositionResult };

export type ResolveLiveTargetBoardResult =
  | {
      ok: true;
      board: Board;
      handSpec: DiagramHandSpec;
      turnSpec: DiagramTurnSpec;
    }
  | { ok: false; error: CheckBoardInvalidPositionResult };

/**
 * ターゲット盤面の手番指定が候補局面の手番と一致するか判定する。
 */
export type MatchesTargetTurn<
  TS extends DiagramTurnSpec,
  PosTurn extends Side,
> = TS extends { specified: true; turn: infer T extends Side }
  ? [T] extends [PosTurn]
    ? true
    : false
  : true;

/**
 * ターゲット盤面の持ち駒指定が候補局面の持ち駒と一致するか判定する。
 * 省略（`omitted`）時は任意の持ち駒に一致し、明示された側のみ厳密一致を要求する。
 */
export type MatchesTargetHands<
  HS extends DiagramHandSpec,
  PosHands extends Position["hands"],
  Attacker extends Side,
> = HS extends { kind: "omitted" }
  ? true
  : HS extends { kind: "attacker-only"; hand: infer H extends Hand }
    ? Equal<H, NormalizeHandUnchecked<PosHands[Attacker]>>
    : HS extends { kind: "explicit" }
      ? (HS extends { b: infer BH extends Hand }
          ? Equal<BH, NormalizeHandUnchecked<PosHands["b"]>>
          : true) extends true
        ? HS extends { w: infer WH extends Hand }
          ? Equal<WH, NormalizeHandUnchecked<PosHands["w"]>>
          : true
        : false
      : false;
