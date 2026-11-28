import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { IsUnion } from "../core/types";
import type { FillDefenderHand } from "../position/inventory";
import type { Opponent } from "../position/piece";
import type { IsValidTurn, Position } from "../position/position";
import type { ValidatePosition } from "../position/validate";
import type { IsInCheckUnchecked } from "../rules/check";
import type { CreateBudget, NodeBudget } from "./budget";
import type { IterativeDeepening } from "./iterative-deepening";
import type { SearchOptions, SearchRulesMode } from "./types";

type DefaultMaxDepth = 7;
type DefaultMaxNodes = 500;

type IsValidNonNegOptionSlot<
  Options extends SearchOptions,
  K extends "maxDepth" | "maxNodes",
> = K extends keyof Options
  ? [Options[K]] extends [never]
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
  ? [Options[K]] extends [never]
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
    ? [Options["rules"]] extends [never]
      ? false
      : [Options["rules"]] extends [undefined]
        ? true
        : [Options["rules"]] extends [SearchRulesMode]
          ? IsUnion<Options["rules"]> extends true
            ? false
            : true
          : false
    : true;

/**
 * `SearchOptions` の構造的妥当性を検証する。
 * `never`・Union・余剰キー・省略可能値（`T | undefined`）・Union 値・負数／小数を拒否する。
 */
export type IsValidSearchOptions<Options extends SearchOptions> = [
  Options,
] extends [never]
  ? false
  : IsUnion<Options> extends true
    ? false
    : [Exclude<keyof Options, keyof SearchOptions>] extends [never]
      ? All<
          [
            IsValidNonNegOptionSlot<Options, "maxDepth">,
            IsValidNonNegOptionSlot<Options, "maxNodes">,
            IsValidBoolOptionSlot<Options, "variations">,
            IsValidBoolOptionSlot<Options, "fillDefenderHand">,
            IsValidRulesSlot<Options>,
          ]
        >
      : false;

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
> = K extends keyof Options
  ? [Options[K]] extends [undefined]
    ? false
    : Options[K] extends boolean
      ? Options[K]
      : false
  : false;

type RunSearchOnValidated<
  ValidPos extends Position,
  Options extends SearchOptions,
> = IsInCheckUnchecked<
  ValidPos["board"],
  Opponent<ValidPos["turn"]>
> extends true
  ? { status: "invalid-position"; reason: "invalid-position" }
  : ResolveMaxDepthUnchecked<Options> extends infer MaxDepth extends number
    ? ResolveMaxNodesUnchecked<Options> extends infer MaxNodes extends number
      ? CreateBudget<MaxNodes> extends infer Budget extends NodeBudget
        ? [Budget] extends [never]
          ? { status: "invalid-position"; reason: "invalid-position" }
          : IterativeDeepening<
              ValidPos,
              MaxDepth,
              Budget,
              ResolveRulesUnchecked<Options>,
              ResolveBoolUnchecked<Options, "variations">
            >
        : { status: "invalid-position"; reason: "invalid-position" }
      : { status: "invalid-position"; reason: "invalid-position" }
    : { status: "invalid-position"; reason: "invalid-position" };

/**
 * 構造化された `Position` を入力として汎用詰将棋探索を実行する。
 * - `ValidatePosition` で構造・基本ルールを検証（不正時は `invalid-position`）
 * - `fillDefenderHand: true` の場合、盤上と攻め方持ち駒の残り駒を玉方持ち駒に補完
 * - 初期局面で既に玉方が王手を受けている違法局面も `invalid-position` として拒否
 * - 連続王手の千日手・無駄合（`rules: "tsume"` / `"all-defenses"`）・駒余り・余詰・変化手順に対応
 */
export type SolvePosition<
  P extends Position,
  Options extends SearchOptions = {},
> = [P] extends [never]
  ? { status: "invalid-position"; reason: "invalid-position" }
  : IsUnion<P> extends true
    ? { status: "invalid-position"; reason: "invalid-position" }
    : IsValidSearchOptions<Options> extends true
      ? ValidatePosition<
          P,
          {
            mode: "tsume";
            defender: IsValidTurn<P["turn"]> extends true
              ? Opponent<P["turn"]>
              : "w";
          }
        > extends infer Val
        ? Val extends { valid: false; reason: infer Reason }
          ? { status: "invalid-position"; reason: Reason }
          : Val extends { valid: true; position: infer ValidPos extends Position }
            ? ResolveBoolUnchecked<Options, "fillDefenderHand"> extends true
              ? FillDefenderHand<
                  ValidPos,
                  Opponent<ValidPos["turn"]>
                > extends infer Filled extends Position
                ? [Filled] extends [never]
                  ? {
                      status: "invalid-position";
                      reason: "piece-limit-exceeded";
                    }
                  : RunSearchOnValidated<Filled, Options>
                : { status: "invalid-position"; reason: "piece-limit-exceeded" }
              : RunSearchOnValidated<ValidPos, Options>
            : { status: "invalid-position"; reason: "invalid-position" }
        : { status: "invalid-position"; reason: "invalid-position" }
      : { status: "invalid-position"; reason: "invalid-position" };
