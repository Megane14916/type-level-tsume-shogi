import type { IsNonNegativeInteger } from "../core/arithmetic";
import type { IsUnion } from "../core/types";
import type { Opponent } from "../position/piece";
import type { Position } from "../position/position";
import type { ValidatePosition } from "../position/validate";
import type { CreateBudget, NodeBudget } from "./budget";
import type { IterativeDeepening } from "./iterative-deepening";
import type { SearchOptions } from "./types";

type DefaultMaxDepth = 7;
type DefaultMaxNodes = 500;

type ResolveMaxDepth<Options extends SearchOptions> = [Options] extends [never]
  ? never
  : IsUnion<Options> extends true
    ? never
    : "maxDepth" extends keyof Options
      ? [Options["maxDepth"]] extends [undefined]
        ? DefaultMaxDepth
        : Options["maxDepth"] extends number
          ? IsNonNegativeInteger<Options["maxDepth"]> extends true
            ? Options["maxDepth"]
            : never
          : never
      : DefaultMaxDepth;

type ResolveMaxNodes<Options extends SearchOptions> = [Options] extends [never]
  ? never
  : IsUnion<Options> extends true
    ? never
    : "maxNodes" extends keyof Options
      ? [Options["maxNodes"]] extends [undefined]
        ? DefaultMaxNodes
        : Options["maxNodes"] extends number
          ? IsNonNegativeInteger<Options["maxNodes"]> extends true
            ? Options["maxNodes"]
            : never
          : never
      : DefaultMaxNodes;

/**
 * 構造化された `Position` を入力として汎用詰将棋探索を実行する。
 * - まず `ValidatePosition` で入力局面の妥当性を検証（不正時は `invalid-position`）
 * - その後 `IterativeDeepening` により最短詰み手数・代表手順・全最短初手を導出
 */
export type SolvePosition<
  P extends Position,
  Options extends SearchOptions = {},
> = [P] extends [never]
  ? { status: "invalid-position"; reason: "invalid-position" }
  : IsUnion<P> extends true
    ? { status: "invalid-position"; reason: "invalid-position" }
    : ValidatePosition<
          P,
          { mode: "tsume"; defender: Opponent<P["turn"]> }
        > extends infer Val
      ? Val extends { valid: false; reason: infer Reason }
        ? { status: "invalid-position"; reason: Reason }
        : Val extends { valid: true; position: infer ValidPos extends Position }
          ? ResolveMaxDepth<Options> extends infer MaxDepth extends number
            ? [MaxDepth] extends [never]
              ? { status: "invalid-position"; reason: "invalid-position" }
              : ResolveMaxNodes<Options> extends infer MaxNodes extends number
                ? [MaxNodes] extends [never]
                  ? { status: "invalid-position"; reason: "invalid-position" }
                  : CreateBudget<MaxNodes> extends infer Budget extends NodeBudget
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
      : { status: "invalid-position"; reason: "invalid-position" };
