import type { Move, Position } from "../../../position/position";
import type { GenerateAttackMovesTupleUnchecked } from "../../../tsume/attack-moves";
import type { IsBudgetExhausted, NodeBudget } from "../../budget";
import type { OrderAttackMoves } from "../../ordering";
import type { SearchRulesMode } from "../../types";
import type { HandleDfPnRootOutcome } from "./extract-result";
import type {
  DfPnIterativeDeepeningLoop,
  NormalizeDfPnOddMaxDepth,
} from "./iterative-deepening";
import type { DfPnCacheStrategy, DfPnRootSearchOutcome } from "./types";

/**
 * 正式採用するデフォルトの df-pn 置換表戦略。
 * 開発データセット比較実験（`smoke` 16問＋`development`/`standard-dev` 24問）において、
 * Strategy A (`"none"`) が正答数・TS2589 0件・タイムアウト最少・チェック時間最速のすべてで
 * Strategy B (`"all"`) および Strategy C (`"selective"`) を上回ったため `"none"` を採用する。
 */
export type DefaultDfPnCacheStrategy = "none";

/**
 * 任意のキャッシュ戦略（`"none"` / `"all"` / `"selective"`）を指定して df-pn を実行する内部エントリポイント。
 * 開発データセットでの戦略比較実験および単体テストから直接利用する。
 */
export type RunDfPnWithStrategy<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
  Strategy extends DfPnCacheStrategy = DefaultDfPnCacheStrategy,
> = [MaxDepth] extends [0]
  ? { status: "depth-limit" }
  : IsBudgetExhausted<Budget> extends true
    ? { status: "node-limit" }
    : GenerateAttackMovesTupleUnchecked<Pos> extends infer RawMoves extends
          readonly Move[]
      ? [RawMoves] extends [never]
        ? { status: "internal-error"; reason: "move-generation-failed" }
        : [RawMoves] extends [readonly []]
          ? { status: "no-mate" }
          : OrderAttackMoves<Pos, RawMoves> extends infer Ordered extends
                readonly Move[]
            ? [Ordered] extends [never]
              ? { status: "internal-error"; reason: "move-generation-failed" }
              : NormalizeDfPnOddMaxDepth<MaxDepth> extends infer OddMax extends
                    number
                ? [OddMax] extends [never]
                  ? {
                      status: "internal-error";
                      reason: "unexpected-search-state";
                    }
                  : DfPnIterativeDeepeningLoop<
                      Pos,
                      Ordered,
                      1,
                      OddMax,
                      Budget,
                      Rules,
                      IncludeVariations,
                      Strategy
                    > extends infer Res extends DfPnRootSearchOutcome
                    ? HandleDfPnRootOutcome<IncludeVariations, Res>
                    : {
                        status: "internal-error";
                        reason: "unexpected-search-state";
                      }
                : {
                    status: "internal-error";
                    reason: "unexpected-search-state";
                  }
            : { status: "internal-error"; reason: "move-generation-failed" }
      : { status: "internal-error"; reason: "move-generation-failed" };

/**
 * df-pn（深さ優先証明数探索、`"df-pn"`）の正式アルゴリズムエントリポイント。
 */
export type RunDfPn<
  Pos extends Position,
  MaxDepth extends number,
  Budget extends NodeBudget,
  Rules extends SearchRulesMode = "tsume",
  IncludeVariations extends boolean = false,
> = RunDfPnWithStrategy<
  Pos,
  MaxDepth,
  Budget,
  Rules,
  IncludeVariations,
  DefaultDfPnCacheStrategy
>;

export type {
  ArtificialDfPnSpec,
  ArtificialDfPnSpecNode,
  DfPnANDInternalMateWitness,
  DfPnCache,
  DfPnCacheEntry,
  DfPnCacheItem,
  DfPnCacheStrategy,
  DfPnChildEntry,
  DfPnExtractedLine,
  DfPnNodeOutcome,
  DfPnORMateWitness,
  DfPnProvedANDWitness,
  DfPnRootMateOutcome,
  DfPnRootSearchOutcome,
  DfPnStats,
  DfPnStatus,
  DfPnTerminalMateWitness,
  EmptyDfPnCache,
  PNInf,
  ProofNumber,
} from "./types";

export type {
  AggregateANDProofNumbers,
  AggregateORProofNumbers,
  PNAdd,
  PNCompare,
  PNIsInf,
  PNIsZero,
  PNLt,
  PNLte,
  PNMin,
  PNMinList,
  PNSumList,
  PNThresholdSub,
} from "./proof-number";

export type {
  ComputeANDChildThDN,
  ComputeANDChildThPN,
  ComputeORChildThDN,
  ComputeORChildThPN,
  IsThresholdExceeded,
  RootThDN,
  RootThPN,
} from "./thresholds";

export type { InspectANDChildren, InspectORChildren } from "./selection";

export type {
  ExtendPathKey,
  LookupDfPnCache,
  MovePathToken,
  ShouldCacheAtChildRem,
  ShouldCacheAtPly,
  StoreDfPnCache,
  StoreDfPnCacheAtChildRem,
} from "./cache";

export type {
  DfPnANDNode,
  DfPnORNode,
  DfPnProveShorterSubtree,
  DfPnRootORLoop,
  DfPnRootORLoopOutcome,
  DfPnSubtreeProveOutcome,
  DispatchDfPnAttackMoves,
  DispatchDfPnDefenseMoves,
  RunArtificialDfPn,
  VerifyDfPnRootFirstMoves,
} from "./search";

export type {
  ExtractANDWitnessMinimax,
  ExtractDfPnRootMateOutcome,
  FormatDfPnSolvedResult,
  HandleDfPnRootOutcome,
} from "./extract-result";

export type {
  DfPnIterativeDeepeningLoop,
  NormalizeDfPnOddMaxDepth,
} from "./iterative-deepening";

export type { DfPnWithStatsResult, RunDfPnWithStats } from "./stats";
