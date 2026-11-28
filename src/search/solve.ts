import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { All } from "../core/boolean";
import type { IsUnion } from "../core/types";
import type { Opponent } from "../position/piece";
import type { IsValidTurn, Position } from "../position/position";
import type { ValidatePosition } from "../position/validate";
import type { IsInCheckUnchecked } from "../rules/check";
import type { CreateBudget, NodeBudget } from "./budget";
import type { IterativeDeepening } from "./iterative-deepening";
import type { SearchOptions } from "./types";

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

type IsValidVariationsSlot<Options extends SearchOptions> =
  "variations" extends keyof Options
    ? [Options["variations"]] extends [never]
      ? false
      : [Options["variations"]] extends [undefined]
        ? true
        : [Options["variations"]] extends [boolean]
          ? IsUnion<Options["variations"]> extends true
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
        : [Options["rules"]] extends ["tsume" | "all-defenses"]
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
            IsValidVariationsSlot<Options>,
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

/**
 * 構造化された `Position` を入力として汎用詰将棋探索を実行する。
 * - `ValidatePosition` で構造・基本ルールを検証（不正時は `invalid-position`）
 * - 初期局面で既に玉方が王手を受けている違法局面も `invalid-position` として拒否
 * - `IsValidSearchOptions` で探索オプションを厳密に検証
 * - `IterativeDeepening` により最短詰み手数・代表手順・全最短初手を導出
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
            ? IsInCheckUnchecked<
                ValidPos["board"],
                Opponent<ValidPos["turn"]>
              > extends true
              ? { status: "invalid-position"; reason: "invalid-position" }
              : ResolveMaxDepthUnchecked<Options> extends infer MaxDepth extends number
                ? ResolveMaxNodesUnchecked<Options> extends infer MaxNodes extends number
                  ? CreateBudget<MaxNodes> extends infer Budget extends NodeBudget
                    ? [Budget] extends [never]
                      ? {
                          status: "invalid-position";
                          reason: "invalid-position";
                        }
                      : IterativeDeepening<ValidPos, MaxDepth, Budget>
                    : { status: "invalid-position"; reason: "invalid-position" }
                  : { status: "invalid-position"; reason: "invalid-position" }
                : { status: "invalid-position"; reason: "invalid-position" }
            : { status: "invalid-position"; reason: "invalid-position" }
        : { status: "invalid-position"; reason: "invalid-position" }
      : { status: "invalid-position"; reason: "invalid-position" };
