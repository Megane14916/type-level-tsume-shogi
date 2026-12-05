import type { Inc } from "../core/arithmetic";
import type { Any } from "../core/boolean";
import type { Equal, IsUnion } from "../core/types";
import type { DiagramHandSpec, DiagramTurnSpec } from "../notation/diagram";
import type { MovesToUSI, USIMove } from "../notation/usi";
import type { Board, NormalizeBoardUnchecked } from "../position/board";
import type { Hands } from "../position/hand";
import type { Side } from "../position/piece";
import type { Move } from "../position/position";
import type {
  MatchesTargetHands,
  MatchesTargetTurn,
} from "./resolve-inputs";
import type {
  CheckBoardInternalErrorResult,
  CheckBoardInvalidResult,
  CheckBoardValidResult,
  SolutionBranch,
  SolutionTreeNode,
} from "./types";

type MatchedNodeEntry = {
  readonly ply: number;
  readonly turn: Side;
  readonly hands: Hands;
  readonly remainingMateIn: number;
  readonly isCheckmate: boolean;
  readonly line: readonly USIMove[];
  readonly nextMoves: readonly USIMove[];
};

type MismatchKind = "none" | "turn-mismatch" | "hand-mismatch";

type MergeMismatchKind<
  Current extends MismatchKind,
  Next extends MismatchKind,
> = [Current] extends ["none"]
  ? Next
  : [Current] extends ["hand-mismatch"]
    ? "hand-mismatch"
    : [Next] extends ["hand-mismatch"]
      ? "hand-mismatch"
      : Current;

type ExtractBranchMoves<
  Branches extends readonly SolutionBranch[],
  Acc extends readonly Move[] = readonly [],
> = Branches extends readonly [
  infer B extends SolutionBranch,
  ...infer Rest extends readonly SolutionBranch[],
]
  ? ExtractBranchMoves<Rest, readonly [...Acc, B["move"]]>
  : Acc;

type BuildMatchedEntry<
  Node extends SolutionTreeNode,
  Ply extends number,
  PathMoves extends readonly Move[],
> = MovesToUSI<PathMoves> extends infer LineUSI extends readonly USIMove[]
  ? [LineUSI] extends [never]
    ? { readonly ok: false }
    : ExtractBranchMoves<Node["branches"]> extends infer NextRaw extends
          readonly Move[]
      ? MovesToUSI<NextRaw> extends infer NextUSI extends readonly USIMove[]
        ? [NextUSI] extends [never]
          ? { readonly ok: false }
          : {
              readonly ok: true;
              readonly entry: {
                readonly ply: Ply;
                readonly turn: Node["pos"]["turn"];
                readonly hands: Node["pos"]["hands"];
                readonly remainingMateIn: Node["remMate"];
                readonly isCheckmate: [Node["remMate"]] extends [0]
                  ? true
                  : false;
                readonly line: LineUSI;
                readonly nextMoves: NextUSI;
              };
            }
        : { readonly ok: false }
      : { readonly ok: false }
  : { readonly ok: false };

type MatchNodeOutcome =
  | {
      readonly ok: true;
      readonly matches: readonly MatchedNodeEntry[];
      readonly mismatch: MismatchKind;
    }
  | { readonly ok: false };

type CollectBranchesMatches<
  Branches extends readonly SolutionBranch[],
  Ply extends number,
  PathMoves extends readonly Move[],
  TargetBoard extends Board,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Attacker extends Side,
  AccMatches extends readonly MatchedNodeEntry[],
  AccMismatch extends MismatchKind,
> = Branches extends readonly [
  infer B extends SolutionBranch,
  ...infer Rest extends readonly SolutionBranch[],
]
  ? TraverseSolutionNode<
      B["child"],
      Inc<Ply>,
      readonly [...PathMoves, B["move"]],
      TargetBoard,
      TargetHS,
      TargetTS,
      Attacker,
      AccMatches,
      AccMismatch
    > extends infer ChildRes extends MatchNodeOutcome
    ? ChildRes extends {
        readonly ok: true;
        readonly matches: infer NextMatches extends readonly MatchedNodeEntry[];
        readonly mismatch: infer NextMismatch extends MismatchKind;
      }
      ? CollectBranchesMatches<
          Rest,
          Ply,
          PathMoves,
          TargetBoard,
          TargetHS,
          TargetTS,
          Attacker,
          NextMatches,
          NextMismatch
        >
      : { readonly ok: false }
    : { readonly ok: false }
  : {
      readonly ok: true;
      readonly matches: AccMatches;
      readonly mismatch: AccMismatch;
    };

type EvaluateCurrentNodeMatch<
  Node extends SolutionTreeNode,
  Ply extends number,
  PathMoves extends readonly Move[],
  TargetBoard extends Board,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Attacker extends Side,
  AccMatches extends readonly MatchedNodeEntry[],
  AccMismatch extends MismatchKind,
> = Equal<
  NormalizeBoardUnchecked<Node["pos"]["board"]>,
  TargetBoard
> extends true
  ? MatchesTargetTurn<TargetTS, Node["pos"]["turn"]> extends true
    ? MatchesTargetHands<TargetHS, Node["pos"]["hands"], Attacker> extends true
      ? BuildMatchedEntry<Node, Ply, PathMoves> extends infer Built
        ? Built extends {
            readonly ok: true;
            readonly entry: infer E extends MatchedNodeEntry;
          }
          ? {
              readonly ok: true;
              readonly matches: readonly [...AccMatches, E];
              readonly mismatch: AccMismatch;
            }
          : { readonly ok: false }
        : { readonly ok: false }
      : {
          readonly ok: true;
          readonly matches: AccMatches;
          readonly mismatch: MergeMismatchKind<AccMismatch, "hand-mismatch">;
        }
    : {
        readonly ok: true;
        readonly matches: AccMatches;
        readonly mismatch: MergeMismatchKind<AccMismatch, "turn-mismatch">;
      }
  : {
      readonly ok: true;
      readonly matches: AccMatches;
      readonly mismatch: AccMismatch;
    };

type TraverseSolutionNode<
  Node extends SolutionTreeNode,
  Ply extends number,
  PathMoves extends readonly Move[],
  TargetBoard extends Board,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Attacker extends Side,
  AccMatches extends readonly MatchedNodeEntry[] = readonly [],
  AccMismatch extends MismatchKind = "none",
> = EvaluateCurrentNodeMatch<
  Node,
  Ply,
  PathMoves,
  TargetBoard,
  TargetHS,
  TargetTS,
  Attacker,
  AccMatches,
  AccMismatch
> extends infer SelfRes extends MatchNodeOutcome
  ? SelfRes extends {
      readonly ok: true;
      readonly matches: infer SelfMatches extends readonly MatchedNodeEntry[];
      readonly mismatch: infer SelfMismatch extends MismatchKind;
    }
    ? CollectBranchesMatches<
        Node["branches"],
        Ply,
        PathMoves,
        TargetBoard,
        TargetHS,
        TargetTS,
        Attacker,
        SelfMatches,
        SelfMismatch
      >
    : { readonly ok: false }
  : { readonly ok: false };

type SummarizeMatches<
  Matches extends readonly [
    MatchedNodeEntry,
    ...readonly MatchedNodeEntry[],
  ],
> = Matches[number] extends infer Item extends MatchedNodeEntry
  ? (Equal<Item["isCheckmate"], true> extends true
      ? "checkmate"
      : Equal<Item["isCheckmate"], false> extends true
        ? "valid"
        : "valid" | "checkmate") extends infer Status extends
      "valid" | "checkmate"
    ? Item["ply"] extends infer P extends number
      ? Item["turn"] extends infer T extends Side
        ? Item["remainingMateIn"] extends infer RM extends number
          ? Item["hands"] extends infer EH extends Hands
            ? {
                readonly valid: true;
                readonly status: Status;
                readonly ply: P;
                readonly turn: T;
                readonly remainingMateIn: RM;
                readonly estimatedHands: EH;
                readonly line: Item["line"];
                readonly nextMoves: Item["nextMoves"];
                readonly optimalityVerified: true;
                readonly ambiguous: Any<
                  [
                    IsUnion<Status>,
                    IsUnion<P>,
                    IsUnion<T>,
                    IsUnion<RM>,
                    IsUnion<EH>,
                  ]
                >;
                readonly matchCount: Matches["length"];
              }
            : never
          : never
        : never
      : never
    : never
  : never;

/**
 * 構築済み最適解答木 `RootTree` の中に、ユーザーが編集した盤面 `TargetBoard`
 * （および明示された持ち駒・手番）と一致する局面が存在するかを判定し、補助情報を含めて返す。
 */
export type MatchTargetBoardInSolutionTree<
  RootTree extends SolutionTreeNode,
  TargetBoard extends Board,
  TargetHS extends DiagramHandSpec,
  TargetTS extends DiagramTurnSpec,
  Attacker extends Side,
> = [RootTree] extends [never]
  ? {
      readonly valid: false;
      readonly status: "internal-error";
      readonly reason: "internal-error";
      readonly internalReason: "unexpected-search-state";
      readonly message: "内部エラー：正解局面との照合処理に失敗しました";
    }
  : TraverseSolutionNode<
  RootTree,
  0,
  readonly [],
  TargetBoard,
  TargetHS,
  TargetTS,
  Attacker
> extends infer Res extends MatchNodeOutcome
  ? Res extends {
      readonly ok: true;
      readonly matches: infer Matches extends readonly MatchedNodeEntry[];
      readonly mismatch: infer Mismatch extends MismatchKind;
    }
    ? Matches extends readonly [
        MatchedNodeEntry,
        ...readonly MatchedNodeEntry[],
      ]
      ? SummarizeMatches<Matches>
      : [Mismatch] extends ["hand-mismatch"]
        ? {
            readonly valid: false;
            readonly status: "invalid";
            readonly reason: "hand-mismatch";
            readonly message: "不正解：盤面は正解筋に一致していますが、記述された持ち駒が一致しません";
          }
        : [Mismatch] extends ["turn-mismatch"]
          ? {
              readonly valid: false;
              readonly status: "invalid";
              readonly reason: "turn-mismatch";
              readonly message: "不正解：盤面は正解筋に一致していますが、記述された手番が一致しません";
            }
          : {
              readonly valid: false;
              readonly status: "invalid";
              readonly reason: "not-on-solution-path";
              readonly message: "不正解：現在の盤面は正しい詰み筋上に存在しません";
            }
    : {
        readonly valid: false;
        readonly status: "internal-error";
        readonly reason: "internal-error";
        readonly internalReason: "unexpected-search-state";
        readonly message: "内部エラー：正解局面との照合処理に失敗しました";
      }
  : {
      readonly valid: false;
      readonly status: "internal-error";
      readonly reason: "internal-error";
      readonly internalReason: "unexpected-search-state";
      readonly message: "内部エラー：正解局面との照合処理に失敗しました";
    };

export type MatchBoardOutput =
  | CheckBoardValidResult
  | CheckBoardInvalidResult
  | CheckBoardInternalErrorResult;
