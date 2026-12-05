import type { Equal } from "../core/types";
import type { DiagramHandSpec, DiagramTurnSpec } from "../notation/diagram";
import type {
  Board as ShogiBoard,
  NormalizeBoardUnchecked,
} from "../position/board";
import type { Position } from "../position/position";
import type { CreateBudget, NodeBudget } from "../search/budget";
import type { MatchTargetBoardInSolutionTree } from "./match-board";
import type {
  MatchesTargetHands,
  MatchesTargetTurn,
  ResolveLiveProblem,
  ResolveLiveTargetBoard,
} from "./resolve-inputs";
import type {
  BuildOptimalSolutionTree,
  SolutionTreeSearchResult,
} from "./solution-tree";
import type {
  CheckBoardOptions,
  IsValidCheckBoardOptions,
  LiveBoardInternalErrorReason,
  LivePuzzleRulesMode,
  SolutionTreeNode,
} from "./types";

type DefaultMaxDepth = 7;
type DefaultMaxNodes = 500;

type ResolveMaxDepth<Options extends CheckBoardOptions> =
  "maxDepth" extends keyof Options
    ? [Options["maxDepth"]] extends [undefined]
      ? DefaultMaxDepth
      : Options["maxDepth"] extends number
        ? Options["maxDepth"]
        : DefaultMaxDepth
    : DefaultMaxDepth;

type ResolveMaxNodes<Options extends CheckBoardOptions> =
  "maxNodes" extends keyof Options
    ? [Options["maxNodes"]] extends [undefined]
      ? DefaultMaxNodes
      : Options["maxNodes"] extends number
        ? Options["maxNodes"]
        : DefaultMaxNodes
    : DefaultMaxNodes;

type ResolveRules<Options extends CheckBoardOptions> =
  "rules" extends keyof Options
    ? [Options["rules"]] extends [undefined]
      ? "tsume"
      : Options["rules"] extends LivePuzzleRulesMode
        ? Options["rules"]
        : "tsume"
    : "tsume";

type ResolveSkipInitialSolve<Options extends CheckBoardOptions> =
  "skipInitialSolve" extends keyof Options
    ? [Options["skipInitialSolve"]] extends [undefined]
      ? false
      : Options["skipInitialSolve"] extends boolean
        ? Options["skipInitialSolve"]
        : false
    : false;

type FormatLiveInternalError<Reason extends LiveBoardInternalErrorReason> =
  [Reason] extends ["move-generation-failed"]
    ? "内部エラー：探索中の指し手生成に失敗しました"
    : [Reason] extends ["move-application-failed"]
      ? "内部エラー：探索中の指し手適用に失敗しました"
      : "内部エラー：詰み筋探索中に予期しない状態が発生しました";

type IsExactInitialBoardMatch<
  InitPos extends Position,
  TargetBoard extends ShogiBoard,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
> = Equal<NormalizeBoardUnchecked<InitPos["board"]>, TargetBoard> extends true
  ? MatchesTargetTurn<TargetTS, InitPos["turn"]> extends true
    ? MatchesTargetHands<TargetHS, InitPos["hands"], InitPos["turn"]>
    : false
  : false;

type HandleTreeSearchResult<
  SearchRes extends SolutionTreeSearchResult,
  InitPos extends Position,
  TargetBoard extends ShogiBoard,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
> = [SearchRes] extends [never]
  ? {
      readonly valid: false;
      readonly status: "internal-error";
      readonly reason: "internal-error";
      readonly internalReason: "unexpected-search-state";
      readonly message: "内部エラー：詰み筋探索が予期せず終了しました";
    }
  : SearchRes extends {
        readonly status: "solved";
        readonly tree: infer RootTree extends SolutionTreeNode;
      }
    ? MatchTargetBoardInSolutionTree<
        RootTree,
        TargetBoard,
        TargetHS,
        TargetTS,
        InitPos["turn"]
      >
    : SearchRes extends { readonly status: "no-mate" }
      ? {
          readonly valid: false;
          readonly status: "no-mate";
          readonly reason: "no-mate";
          readonly message: "初期局面は不詰です（強制詰みが存在しません）";
        }
      : SearchRes extends { readonly status: "depth-limit" }
        ? {
            readonly valid: false;
            readonly status: "depth-limit";
            readonly reason: "depth-limit";
            readonly message: "探索深さ制限に達したため判定を完了できませんでした";
          }
        : SearchRes extends { readonly status: "node-limit" }
          ? {
              readonly valid: false;
              readonly status: "node-limit";
              readonly reason: "node-limit";
              readonly message: "探索ノード予算に達したため判定を完了できませんでした";
            }
          : SearchRes extends {
                readonly status: "internal-error";
                readonly reason: infer R extends LiveBoardInternalErrorReason;
              }
            ? {
                readonly valid: false;
                readonly status: "internal-error";
                readonly reason: "internal-error";
                readonly internalReason: R;
                readonly message: FormatLiveInternalError<R>;
              }
            : {
                readonly valid: false;
                readonly status: "internal-error";
                readonly reason: "internal-error";
                readonly internalReason: "unexpected-search-state";
                readonly message: "内部エラー：詰み筋探索中に予期しない状態が発生しました";
              };

type ExecuteCheckBoard<
  InitPos extends Position,
  TargetBoard extends ShogiBoard,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Options extends CheckBoardOptions,
> = ResolveSkipInitialSolve<Options> extends true
  ? IsExactInitialBoardMatch<
      InitPos,
      TargetBoard,
      TargetHS,
      TargetTS
    > extends true
    ? {
        readonly valid: true;
        readonly status: "valid";
        readonly ply: 0;
        readonly turn: InitPos["turn"];
        readonly remainingMateIn: "unverified";
        readonly estimatedHands: InitPos["hands"];
        readonly line: readonly [];
        readonly nextMoves: readonly [];
        readonly optimalityVerified: false;
        readonly ambiguous: false;
        readonly matchCount: 1;
        readonly note: "初期局面と一致したため求解を省略しました（強制詰み・最短手数は未検証）";
      }
    : RunFullCheckBoard<InitPos, TargetBoard, TargetHS, TargetTS, Options>
  : RunFullCheckBoard<InitPos, TargetBoard, TargetHS, TargetTS, Options>;

type RunFullCheckBoard<
  InitPos extends Position,
  TargetBoard extends ShogiBoard,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Options extends CheckBoardOptions,
> = CreateBudget<ResolveMaxNodes<Options>> extends infer Budget extends NodeBudget
  ? [Budget] extends [never]
    ? {
        readonly valid: false;
        readonly status: "invalid-position";
        readonly target: "options";
        readonly reason: "invalid-options";
        readonly message: "オプション指定（maxNodes）が不正です";
      }
    : HandleTreeSearchResult<
        BuildOptimalSolutionTree<
          InitPos,
          ResolveMaxDepth<Options>,
          Budget,
          ResolveRules<Options>
        >,
        InitPos,
        TargetBoard,
        TargetHS,
        TargetTS
      >
  : {
      readonly valid: false;
      readonly status: "invalid-position";
      readonly target: "options";
      readonly reason: "invalid-options";
      readonly message: "オプション指定（maxNodes）が不正です";
    };

/**
 * 固定された初期局面 `Problem` に対して、ユーザーが編集した単一日本語テキスト盤面 `Board` が
 * 正解の詰み筋上（攻め方最短・玉方全有効応手の最適解答木上）に存在するかを型レベルで判定する。
 */
export type CheckBoard<
  Problem extends string | Position,
  Board extends string,
  Options extends CheckBoardOptions = {},
> = IsValidCheckBoardOptions<Options> extends false
  ? {
      readonly valid: false;
      readonly status: "invalid-position";
      readonly target: "options";
      readonly reason: "invalid-options";
      readonly message: "オプション指定が不正です";
    }
  : ResolveLiveProblem<Problem, Options> extends infer ProbRes
    ? ProbRes extends { readonly ok: false; readonly error: infer Err }
      ? Err
      : ProbRes extends {
            readonly ok: true;
            readonly position: infer InitPos extends Position;
          }
        ? ResolveLiveTargetBoard<Board, InitPos["turn"]> extends infer TargetRes
          ? TargetRes extends { readonly ok: false; readonly error: infer Err }
            ? Err
            : TargetRes extends {
                  readonly ok: true;
                  readonly board: infer TargetBoard extends ShogiBoard;
                  readonly handSpec: infer TargetHS extends DiagramHandSpec;
                  readonly turnSpec: infer TargetTS extends DiagramTurnSpec;
                }
              ? ExecuteCheckBoard<
                  InitPos,
                  TargetBoard,
                  TargetHS,
                  TargetTS,
                  Options
                >
              : {
                  readonly valid: false;
                  readonly status: "internal-error";
                  readonly reason: "internal-error";
                  readonly internalReason: "unexpected-search-state";
                  readonly message: "内部エラー：編集盤面の解析に失敗しました";
                }
          : {
              readonly valid: false;
              readonly status: "internal-error";
              readonly reason: "internal-error";
              readonly internalReason: "unexpected-search-state";
              readonly message: "内部エラー：編集盤面の解析に失敗しました";
            }
        : {
            readonly valid: false;
            readonly status: "internal-error";
            readonly reason: "internal-error";
            readonly internalReason: "unexpected-search-state";
            readonly message: "内部エラー：初期局面の解析に失敗しました";
          }
    : {
        readonly valid: false;
        readonly status: "internal-error";
        readonly reason: "internal-error";
        readonly internalReason: "unexpected-search-state";
        readonly message: "内部エラー：初期局面の解析に失敗しました";
      };
