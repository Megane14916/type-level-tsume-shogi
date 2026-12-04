import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { Equal, IsUnion } from "../core/types";
import type {
  ResolvePositionOutcomeInternal,
  SFENParseError,
} from "../notation/sfen";
import type { MovesToUSI, MoveToUSI, USIMove } from "../notation/usi";
import type { Hand } from "../position/hand";
import type { Opponent } from "../position/piece";
import type { Move, Position } from "../position/position";
import type { IsInCheckUnchecked } from "../rules/check";
import type { CreateBudget, NodeBudget } from "./budget";
import type { DispatchSearchAlgorithmUnchecked } from "./dispatcher";
import type {
  DefaultSearchAlgorithm,
  DefenseVariation,
  SearchAlgorithm,
  SearchOptions,
  SearchRulesMode,
  SolutionEntry,
  USIDefenseVariation,
  USISolutionEntry,
} from "./types";

type DefaultMaxDepth = 7;
type DefaultMaxNodes = 500;

type IsValidNonNegOptionSlot<
  Options extends SearchOptions,
  K extends "maxDepth" | "maxNodes",
> = K extends keyof Options
  ? Equal<Options[K], any> extends true
    ? false
    : [Options[K]] extends [never]
      ? false
      : [Options[K]] extends [undefined]
        ? true
        : [Options[K]] extends [number]
          ? IsNonNegativeInteger<Options[K]>
          : false
  : true;

type IsValidBoolOptionSlot<
  Options extends SearchOptions,
  K extends "variations" | "fillDefenderHand",
> = K extends keyof Options
  ? Equal<Options[K], any> extends true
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

type IsValidRulesSlot<Options extends SearchOptions> =
  "rules" extends keyof Options
    ? Equal<Options["rules"], any> extends true
      ? false
      : [Options["rules"]] extends [never]
        ? false
        : [Options["rules"]] extends [undefined]
          ? true
          : [Options["rules"]] extends [SearchRulesMode]
            ? IsUnion<Options["rules"]> extends true
              ? false
              : true
            : false
    : true;

type IsValidAlgorithmSlot<Options extends SearchOptions> =
  "algorithm" extends keyof Options
    ? Equal<Options["algorithm"], any> extends true
      ? false
      : [Options["algorithm"]] extends [never]
        ? false
        : [Options["algorithm"]] extends [undefined]
          ? true
          : [Options["algorithm"]] extends [SearchAlgorithm]
            ? IsUnion<Options["algorithm"]> extends true
              ? false
              : true
            : false
    : true;

/**
 * `SearchOptions` の構造的妥当性を検証する。
 * `any`・`never`・Union・余剰キー・省略可能値（`T | undefined`）・Union 値・
 * 不正／未実装アルゴリズム・負数／小数を拒否する。
 */
export type IsValidSearchOptions<Options extends SearchOptions> =
  Equal<Options, any> extends true
    ? false
    : [Options] extends [never]
      ? false
      : IsUnion<Options> extends true
        ? false
        : [Exclude<keyof Options, keyof SearchOptions>] extends [never]
          ? All<
              [
                IsValidAlgorithmSlot<Options>,
                IsValidNonNegOptionSlot<Options, "maxDepth">,
                IsValidNonNegOptionSlot<Options, "maxNodes">,
                IsValidBoolOptionSlot<Options, "variations">,
                IsValidBoolOptionSlot<Options, "fillDefenderHand">,
                IsValidRulesSlot<Options>,
              ]
            >
          : false;

type ResolveAlgorithmUnchecked<Options extends SearchOptions> =
  "algorithm" extends keyof Options
    ? [Options["algorithm"]] extends [undefined]
      ? DefaultSearchAlgorithm
      : Options["algorithm"] extends SearchAlgorithm
        ? Options["algorithm"]
        : never
    : DefaultSearchAlgorithm;

type ResolveMaxDepthUnchecked<Options extends SearchOptions> =
  "maxDepth" extends keyof Options
    ? [Options["maxDepth"]] extends [undefined]
      ? DefaultMaxDepth
      : Options["maxDepth"] extends number
        ? Options["maxDepth"]
        : DefaultMaxDepth
    : DefaultMaxDepth;

type ResolveMaxNodesUnchecked<Options extends SearchOptions> =
  "maxNodes" extends keyof Options
    ? [Options["maxNodes"]] extends [undefined]
      ? DefaultMaxNodes
      : Options["maxNodes"] extends number
        ? Options["maxNodes"]
        : DefaultMaxNodes
    : DefaultMaxNodes;

type ResolveRulesUnchecked<Options extends SearchOptions> =
  "rules" extends keyof Options
    ? [Options["rules"]] extends [undefined]
      ? "tsume"
      : Options["rules"] extends SearchRulesMode
        ? Options["rules"]
        : "tsume"
    : "tsume";

type ResolveBoolUnchecked<
  Options extends SearchOptions,
  K extends "variations" | "fillDefenderHand",
  Default extends boolean = false,
> = K extends keyof Options
  ? [Options[K]] extends [undefined]
    ? Default
    : Options[K] extends boolean
      ? Options[K]
      : Default
  : Default;

type IsValidSolveInput<Input extends string | Position> =
  [Input] extends [never]
    ? false
    : Equal<Input, any> extends true
      ? false
      : IsUnion<Input> extends true
        ? false
        : true;

/**
 * 探索前の入力検証・共通局面解決（`ResolvePositionOutcomeInternal`）・王手確認・
 * 予算生成・オプション解決を 1 段階で完了させ、探索本体の型再帰スタックへ
 * 不要な条件型ネストを持ち込まないための事前準備ヘルパー。
 */
type PrepareSearchInput<
  Input extends string | Position,
  Options extends SearchOptions,
  DefaultFill extends boolean,
> = IsValidSolveInput<Input> extends true
  ? IsValidSearchOptions<Options> extends true
    ? ResolvePositionOutcomeInternal<
        Input,
        {
          fillDefenderHand: ResolveBoolUnchecked<
            Options,
            "fillDefenderHand",
            DefaultFill
          >;
          mode: "tsume";
        },
        DefaultFill,
        "tsume"
      > extends infer Resolved
      ? Resolved extends {
          ok: false;
          status: "invalid-position";
          reason: infer Reason extends SFENParseError;
        }
        ? { ok: false; error: { status: "invalid-position"; reason: Reason } }
        : Resolved extends { ok: true; position: infer ReadyPos extends Position }
          ? IsInCheckUnchecked<
              ReadyPos["board"],
              Opponent<ReadyPos["turn"]>
            > extends true
            ? {
                ok: false;
                error: { status: "invalid-position"; reason: "invalid-position" };
              }
            : CreateBudget<ResolveMaxNodesUnchecked<Options>> extends infer Budget extends NodeBudget
              ? [Budget] extends [never]
                ? {
                    ok: false;
                    error: { status: "invalid-position"; reason: "invalid-position" };
                  }
                : {
                    ok: true;
                    algorithm: ResolveAlgorithmUnchecked<Options>;
                    position: ReadyPos;
                    maxDepth: ResolveMaxDepthUnchecked<Options>;
                    budget: Budget;
                    rules: ResolveRulesUnchecked<Options>;
                    includeVariations: ResolveBoolUnchecked<
                      Options,
                      "variations",
                      false
                    >;
                  }
              : {
                  ok: false;
                  error: { status: "invalid-position"; reason: "invalid-position" };
                }
          : {
              ok: false;
              error: { status: "invalid-position"; reason: "invalid-position" };
            }
      : {
          ok: false;
          error: { status: "invalid-position"; reason: "invalid-position" };
        }
    : {
        ok: false;
        error: { status: "invalid-position"; reason: "invalid-position" };
      }
  : {
      ok: false;
      error: { status: "invalid-position"; reason: "invalid-position" };
    };

type RunPreparedSearch<Prep> = Prep extends {
  ok: true;
  algorithm: infer Alg extends SearchAlgorithm;
  position: infer Pos extends Position;
  maxDepth: infer MaxDepth extends number;
  budget: infer Budget extends NodeBudget;
  rules: infer Rules extends SearchRulesMode;
  includeVariations: infer IncludeVariations extends boolean;
}
  ? DispatchSearchAlgorithmUnchecked<
      Alg,
      Pos,
      MaxDepth,
      Budget,
      Rules,
      IncludeVariations
    >
  : Prep extends { ok: false; error: infer Err }
    ? Err
    : { status: "invalid-position"; reason: "invalid-position" };

/**
 * 構造化された `Position` を入力として汎用詰将棋探索を実行する。
 * - 共通パイプラインにより構造・基本ルールを検証（不正時は `invalid-position`）
 * - `fillDefenderHand: true` の場合、盤上と攻め方持ち駒の残り駒を玉方持ち駒に補完（デフォルト `false`）
 * - 初期局面で既に玉方が王手を受けている違法局面も `invalid-position` として拒否
 * - 連続王手の千日手・無駄合（`rules: "tsume"` / `"all-defenses"`）・駒余り・最短複数初手・変化手順に対応
 */
export type SolvePosition<
  P extends Position,
  Options extends SearchOptions = {},
> = RunPreparedSearch<PrepareSearchInput<P, Options, false>>;

type ConvertSolutionEntriesToUSI<
  Entries extends readonly SolutionEntry[],
  Acc extends readonly USISolutionEntry[] = [],
> = Entries extends readonly [
  infer E extends SolutionEntry,
  ...infer Rest extends readonly SolutionEntry[],
]
  ? MoveToUSI<E["firstMove"]> extends infer FM extends USIMove
    ? [FM] extends [never]
      ? never
      : MovesToUSI<E["line"]> extends infer Line extends readonly USIMove[]
        ? [Line] extends [never]
          ? never
          : ConvertSolutionEntriesToUSI<
              Rest,
              [
                ...Acc,
                {
                  firstMove: FM;
                  mateIn: E["mateIn"];
                  line: Line;
                  remainingAttackerHand: E["remainingAttackerHand"];
                  hasExtraPieces: E["hasExtraPieces"];
                },
              ]
            >
        : never
    : never
  : Acc;

type ConvertVariationsToUSI<
  Vars extends readonly DefenseVariation[],
  Acc extends readonly USIDefenseVariation[] = [],
> = Vars extends readonly [
  infer V extends DefenseVariation,
  ...infer Rest extends readonly DefenseVariation[],
]
  ? MoveToUSI<V["reply"]> extends infer Rep extends USIMove
    ? [Rep] extends [never]
      ? never
      : MovesToUSI<V["line"]> extends infer Line extends readonly USIMove[]
        ? [Line] extends [never]
          ? never
          : ConvertVariationsToUSI<
              Rest,
              [
                ...Acc,
                {
                  reply: Rep;
                  mateIn: V["mateIn"];
                  line: Line;
                  remainingAttackerHand: V["remainingAttackerHand"];
                },
              ]
            >
        : never
    : never
  : Acc;

/**
 * 内部探索結果（`SolvePositionResult` 相当）を USI 形式の `SolveResult` へ変換する内部ヘルパー
 * （`src/index.ts` 非公開）。`internal-error`・`no-mate`・`depth-limit`・`node-limit`・
 * `invalid-position` をそのまま伝播させ、USI 変換が予期せず `never` になった場合は `internal-error` とする。
 */
export type FormatSolveResultToUSI<Res> = [Res] extends [never]
  ? { status: "internal-error"; reason: "unexpected-search-state" }
  : Res extends {
        status: "solved";
        mateIn: infer M extends number;
        solution: infer Sol extends readonly Move[];
        firstMoves: infer First extends readonly Move[];
        remainingAttackerHand: infer RemHand extends Hand;
        hasExtraPieces: infer Extra extends boolean;
        hasMultipleShortestFirstMoves: infer MultiFirst extends boolean;
        hasMultipleSolutions: infer Multi extends boolean;
        solutions: infer Sols extends readonly SolutionEntry[];
        variations: infer Vars extends readonly DefenseVariation[];
      }
    ? MovesToUSI<Sol> extends infer USISol extends readonly USIMove[]
      ? [USISol] extends [never]
        ? { status: "internal-error"; reason: "unexpected-search-state" }
        : MovesToUSI<First> extends infer USIFirst extends readonly USIMove[]
          ? [USIFirst] extends [never]
            ? { status: "internal-error"; reason: "unexpected-search-state" }
            : ConvertSolutionEntriesToUSI<Sols> extends infer USISols extends readonly USISolutionEntry[]
              ? [USISols] extends [never]
                ? {
                    status: "internal-error";
                    reason: "unexpected-search-state";
                  }
                : ConvertVariationsToUSI<Vars> extends infer USIVars extends readonly USIDefenseVariation[]
                  ? [USIVars] extends [never]
                    ? {
                        status: "internal-error";
                        reason: "unexpected-search-state";
                      }
                    : {
                        status: "solved";
                        mateIn: M;
                        solution: USISol;
                        firstMoves: USIFirst;
                        remainingAttackerHand: RemHand;
                        hasExtraPieces: Extra;
                        hasMultipleShortestFirstMoves: MultiFirst;
                        hasMultipleSolutions: Multi;
                        solutions: USISols;
                        variations: USIVars;
                      }
                  : {
                      status: "internal-error";
                      reason: "unexpected-search-state";
                    }
              : { status: "internal-error"; reason: "unexpected-search-state" }
          : { status: "internal-error"; reason: "unexpected-search-state" }
      : { status: "internal-error"; reason: "unexpected-search-state" }
    : Res extends {
          status: "solved";
          mateIn: infer M extends number;
          solution: infer Sol extends readonly Move[];
          firstMoves: infer First extends readonly Move[];
          remainingAttackerHand: infer RemHand extends Hand;
          hasExtraPieces: infer Extra extends boolean;
          hasMultipleShortestFirstMoves: infer MultiFirst extends boolean;
          hasMultipleSolutions: infer Multi extends boolean;
        }
      ? MovesToUSI<Sol> extends infer USISol extends readonly USIMove[]
        ? [USISol] extends [never]
          ? { status: "internal-error"; reason: "unexpected-search-state" }
          : MovesToUSI<First> extends infer USIFirst extends readonly USIMove[]
            ? [USIFirst] extends [never]
              ? { status: "internal-error"; reason: "unexpected-search-state" }
              : {
                  status: "solved";
                  mateIn: M;
                  solution: USISol;
                  firstMoves: USIFirst;
                  remainingAttackerHand: RemHand;
                  hasExtraPieces: Extra;
                  hasMultipleShortestFirstMoves: MultiFirst;
                  hasMultipleSolutions: Multi;
                }
            : { status: "internal-error"; reason: "unexpected-search-state" }
        : { status: "internal-error"; reason: "unexpected-search-state" }
      : Res;

/**
 * 公開トップレベル API: SFEN 文字列（または `Position`）を受け取り、
 * TypeScript の型評価のみで詰将棋を解いて USI 形式の解答を返す。
 *
 * - SFEN 文字列入力時はデフォルトで詰将棋仕様どおり残り駒を玉方持ち駒に補完する
 *   （`{ fillDefenderHand: false }` で SFEN 記載どおりの持ち駒に切替可能）。
 * - `Position` 入力時はデフォルトでは既存持ち駒をそのまま使用する（`{ fillDefenderHand: true }` で補完可）。
 * - 同じ局面解釈で盤面表示・手順再生を行う場合は `Render<Input, { fillDefenderHand: ... }>`・
 *   `RenderAfterMoves<Input, Moves, { fillDefenderHand: ... }>`・`ResolvePosition<Input, { fillDefenderHand: ... }>` を使用する。
 * - 不正な SFEN・不正局面・不正オプションに対しては `{ status: "invalid-position"; reason: ... }` を返す。
 */
export type Solve<
  Input extends string | Position,
  Options extends SearchOptions = {},
> = FormatSolveResultToUSI<
  RunPreparedSearch<
    PrepareSearchInput<
      Input,
      Options,
      [Input] extends [string] ? true : false
    >
  >
>;
