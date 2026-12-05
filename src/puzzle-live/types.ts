import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { Equal, IsUnion } from "../core/types";
import type { DiagramParseError } from "../notation/diagram";
import type { SFENParseError } from "../notation/sfen";
import type { USIMove } from "../notation/usi";
import type { Hands } from "../position/hand";
import type { Side } from "../position/piece";
import type { Move, Position } from "../position/position";
import type { TsumeRulesMode } from "../tsume/mate";

/**
 * 単一テキスト盤面詰将棋のルールモード（共通定義 `TsumeRulesMode` を再利用）。
 */
export type LivePuzzleRulesMode = TsumeRulesMode;

/**
 * `CheckBoard` の設定オプション。
 */
export type CheckBoardOptions = {
  /** 探索最大深さ（デフォルト: `7`） */
  maxDepth?: number;
  /** 探索ノード予算（デフォルト: `500`） */
  maxNodes?: number;
  /** 詰将棋ルールモード（デフォルト: `"tsume"`） */
  rules?: LivePuzzleRulesMode;
  /**
   * 初期局面での玉方残り駒補完の有無。
   * 省略時：SFEN 入力・`持駒：`／持ち駒省略の日本語盤面では `true`、
   * 玉方持ち駒が明示された日本語盤面・`Position` 入力時は `false`。
   */
  fillDefenderHand?: boolean;
  /**
   * 入力盤面が初期局面と完全一致する場合に求解を省略して正常扱いとするか（デフォルト: `false`）。
   * `true` にした場合は強制詰み・最短手数が未検証であることを結果型へ明示する。
   */
  skipInitialSolve?: boolean;
};

type IsAny<T> = Equal<T, any>;

type IsValidNonNegSlot<
  Options extends CheckBoardOptions,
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

type IsValidBoolSlot<
  Options extends CheckBoardOptions,
  K extends "fillDefenderHand" | "skipInitialSolve",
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

type IsValidRulesSlot<Options extends CheckBoardOptions> =
  "rules" extends keyof Options
    ? IsAny<Options["rules"]> extends true
      ? false
      : [Options["rules"]] extends [never]
        ? false
        : [Options["rules"]] extends [undefined]
          ? true
          : [Options["rules"]] extends [LivePuzzleRulesMode]
            ? IsUnion<Options["rules"]> extends true
              ? false
              : true
            : false
    : true;

/**
 * `CheckBoardOptions` の構造的妥当性を検証する。
 */
export type IsValidCheckBoardOptions<Options extends CheckBoardOptions> =
  IsAny<Options> extends true
    ? false
    : [Options] extends [never]
      ? false
      : IsUnion<Options> extends true
        ? false
        : [Exclude<keyof Options, keyof CheckBoardOptions>] extends [never]
          ? All<
              [
                IsValidNonNegSlot<Options, "maxDepth">,
                IsValidNonNegSlot<Options, "maxNodes">,
                IsValidRulesSlot<Options>,
                IsValidBoolSlot<Options, "fillDefenderHand">,
                IsValidBoolSlot<Options, "skipInitialSolve">,
              ]
            >
          : false;

/**
 * 最適解答木における 1 本の枝（指し手と子局面ノード）。
 */
export type SolutionBranch = {
  readonly move: Move;
  readonly child: SolutionTreeNode;
};

/**
 * 最適解答木のノード（現在局面・その局面からの最短詰み／最長抵抗手数・有効な後続枝）。
 * 詰み終端では `remMate: 0`・`branches: readonly []` となる。
 */
export type SolutionTreeNode = {
  readonly pos: Position;
  readonly remMate: number;
  readonly branches: readonly SolutionBranch[];
};

/**
 * 不正解答の理由。
 */
export type LiveBoardInvalidReason =
  | "not-on-solution-path"
  | "hand-mismatch"
  | "turn-mismatch";

/**
 * 入力形式・局面妥当性エラーの理由。
 */
export type LiveInvalidPositionReason =
  | DiagramParseError
  | SFENParseError
  | "initial-position-already-in-check"
  | "invalid-input"
  | "invalid-options";

/**
 * 内部エラー理由。
 */
export type LiveBoardInternalErrorReason =
  | "move-generation-failed"
  | "move-application-failed"
  | "unexpected-search-state";

/**
 * 正解の詰み筋上にある局面（途中局面・詰み局面・求解省略の初期局面）の結果。
 */
export type CheckBoardValidResult = {
  readonly valid: true;
  readonly status: "valid" | "checkmate";
  readonly ply: number;
  readonly turn: Side;
  readonly remainingMateIn: number | "unverified";
  readonly estimatedHands: Hands;
  readonly line: readonly USIMove[];
  readonly nextMoves: readonly USIMove[];
  readonly optimalityVerified: boolean;
  readonly ambiguous: boolean;
  readonly matchCount: number;
  readonly note?: string;
};

/**
 * 正解の詰み筋上に存在しない確定不正解の結果。
 */
export type CheckBoardInvalidResult = {
  readonly valid: false;
  readonly status: "invalid";
  readonly reason: LiveBoardInvalidReason;
  readonly message: string;
};

/**
 * 初期局面・入力盤面・オプションの形式または内容が不正な場合の結果。
 */
export type CheckBoardInvalidPositionResult = {
  readonly valid: false;
  readonly status: "invalid-position";
  readonly target: "problem" | "board" | "options";
  readonly reason: LiveInvalidPositionReason;
  readonly message: string;
};

/**
 * 初期局面の不詰が確定した場合の結果。
 */
export type CheckBoardNoMateResult = {
  readonly valid: false;
  readonly status: "no-mate";
  readonly reason: "no-mate";
  readonly message: string;
};

/**
 * 深さ制限内で判定が完了しなかった場合の結果。
 */
export type CheckBoardDepthLimitResult = {
  readonly valid: false;
  readonly status: "depth-limit";
  readonly reason: "depth-limit";
  readonly message: string;
};

/**
 * ノード予算内で判定が完了しなかった場合の結果。
 */
export type CheckBoardNodeLimitResult = {
  readonly valid: false;
  readonly status: "node-limit";
  readonly reason: "node-limit";
  readonly message: string;
};

/**
 * 内部計算が失敗した場合の結果（不正解や探索上限と厳密に区別）。
 */
export type CheckBoardInternalErrorResult = {
  readonly valid: false;
  readonly status: "internal-error";
  readonly reason: "internal-error";
  readonly internalReason: LiveBoardInternalErrorReason;
  readonly message: string;
};

/**
 * `CheckBoard` が返す全 8 ステータスの判別可能 Union 結果型。
 */
export type CheckBoardResult =
  | CheckBoardValidResult
  | CheckBoardInvalidResult
  | CheckBoardInvalidPositionResult
  | CheckBoardNoMateResult
  | CheckBoardDepthLimitResult
  | CheckBoardNodeLimitResult
  | CheckBoardInternalErrorResult;
