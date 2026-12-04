import type { Move } from "../../../position/position";
import type { PNLt } from "./proof-number";
import type {
  PNNodeHeader,
  PNUnexpandedNode,
  PNZipperFrame,
  ProofNumber,
} from "./types";

/**
 * 分割結果型: `children` を `[...left, chosen, ...right]` に分解したもの（非再帰ヘッダ型）。
 */
export type SplitChildResult = {
  readonly left: readonly PNNodeHeader[];
  readonly chosen: PNNodeHeader;
  readonly right: readonly PNNodeHeader[];
};

/**
 * 攻め方（OR）ノード（`status: "open"`）において `pn` が最小の `"open"` 子ノードを選択する（末尾再帰）。
 * - 同値タイブレークは決定的（既存の `OrderAttackMoves` 順で最も先頭の候補）。
 * - `pn === 1` の `"open"` 子を発見した時点で、より小さい正の証明数は存在しないため O(1) で即座に探索打ち切りする。
 * - 既に証明済み・反証済み（`"mate" | "no-mate" | "depth-limit" | "open-dl"`）の子は絶対に選択しない。
 */
export type SplitBestORChildByPN<
  Children extends readonly PNNodeHeader[],
  Seen extends readonly PNNodeHeader[] = readonly [],
  HasBest extends boolean = false,
  BestLeft extends readonly PNNodeHeader[] = readonly [],
  BestNode extends PNNodeHeader = never,
  BestPN extends ProofNumber = "infinity",
  BestRight extends readonly PNNodeHeader[] = readonly [],
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "open"
    ? [Child["pn"]] extends [1]
      ? HasBest extends false
        ? { readonly left: Seen; readonly chosen: Child; readonly right: Rest }
        : PNLt<1, BestPN> extends true
          ? { readonly left: Seen; readonly chosen: Child; readonly right: Rest }
          : {
              readonly left: BestLeft;
              readonly chosen: BestNode;
              readonly right: readonly [...BestRight, Child, ...Rest];
            }
      : HasBest extends false
        ? SplitBestORChildByPN<
            Rest,
            readonly [...Seen, Child],
            true,
            Seen,
            Child,
            Child["pn"],
            readonly []
          >
        : PNLt<Child["pn"], BestPN> extends true
          ? SplitBestORChildByPN<
              Rest,
              readonly [...Seen, Child],
              true,
              Seen,
              Child,
              Child["pn"],
              readonly []
            >
          : SplitBestORChildByPN<
              Rest,
              readonly [...Seen, Child],
              true,
              BestLeft,
              BestNode,
              BestPN,
              readonly [...BestRight, Child]
            >
    : HasBest extends true
      ? SplitBestORChildByPN<
          Rest,
          readonly [...Seen, Child],
          true,
          BestLeft,
          BestNode,
          BestPN,
          readonly [...BestRight, Child]
        >
      : SplitBestORChildByPN<
          Rest,
          readonly [...Seen, Child],
          false,
          BestLeft,
          BestNode,
          BestPN,
          BestRight
        >
  : HasBest extends true
    ? {
        readonly left: BestLeft;
        readonly chosen: BestNode;
        readonly right: BestRight;
      }
    : never;

/**
 * 玉方（AND）ノード（または `open-dl` 状態の OR ノード）において、
 * `dn` が最小の未確定子ノード（`status: "open" | "open-dl"`）を選択する（末尾再帰）。
 * - 同値タイブレークは決定的（先頭の候補を優先）。
 * - `dn === 1` を発見した時点で O(1) 早期終了する。
 * - 既に確定した `"mate" | "no-mate" | "depth-limit"` の子は絶対に選択しない。
 */
export type SplitBestChildByDN<
  Children extends readonly PNNodeHeader[],
  Seen extends readonly PNNodeHeader[] = readonly [],
  HasBest extends boolean = false,
  BestLeft extends readonly PNNodeHeader[] = readonly [],
  BestNode extends PNNodeHeader = never,
  BestDN extends ProofNumber = "infinity",
  BestRight extends readonly PNNodeHeader[] = readonly [],
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "open" | "open-dl"
    ? [Child["dn"]] extends [1]
      ? HasBest extends false
        ? { readonly left: Seen; readonly chosen: Child; readonly right: Rest }
        : PNLt<1, BestDN> extends true
          ? { readonly left: Seen; readonly chosen: Child; readonly right: Rest }
          : {
              readonly left: BestLeft;
              readonly chosen: BestNode;
              readonly right: readonly [...BestRight, Child, ...Rest];
            }
      : HasBest extends false
        ? SplitBestChildByDN<
            Rest,
            readonly [...Seen, Child],
            true,
            Seen,
            Child,
            Child["dn"],
            readonly []
          >
        : PNLt<Child["dn"], BestDN> extends true
          ? SplitBestChildByDN<
              Rest,
              readonly [...Seen, Child],
              true,
              Seen,
              Child,
              Child["dn"],
              readonly []
            >
          : SplitBestChildByDN<
              Rest,
              readonly [...Seen, Child],
              true,
              BestLeft,
              BestNode,
              BestDN,
              readonly [...BestRight, Child]
            >
    : HasBest extends true
      ? SplitBestChildByDN<
          Rest,
          readonly [...Seen, Child],
          true,
          BestLeft,
          BestNode,
          BestDN,
          readonly [...BestRight, Child]
        >
      : SplitBestChildByDN<
          Rest,
          readonly [...Seen, Child],
          false,
          BestLeft,
          BestNode,
          BestDN,
          BestRight
        >
  : HasBest extends true
    ? {
        readonly left: BestLeft;
        readonly chosen: BestNode;
        readonly right: BestRight;
      }
    : never;

type ShallowOpenOR = {
  readonly kind: "or";
  readonly status: "open" | "open-dl";
  readonly move: Move | null;
  readonly children: readonly PNNodeHeader[];
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

type ShallowOpenAND = {
  readonly kind: "and";
  readonly status: "open" | "open-dl";
  readonly move: Move;
  readonly children: readonly PNNodeHeader[];
  readonly pn: ProofNumber;
  readonly dn: ProofNumber;
};

/**
 * ルート（または任意の部分木根）から Most Proving Node（未展開葉ノード）まで
 * Zipper フレームを積みながら下降する（末尾再帰、最大深さは `MaxDepth` 段）。
 *
 * 非再帰の浅層パターンマッチにより、未選択の兄弟部分木の構造チェックを一切発生させない。
 */
export type DescendToMPN<
  Node extends PNNodeHeader,
  Frames extends readonly PNZipperFrame[] = readonly [],
> = Node extends PNUnexpandedNode
  ? { readonly leaf: Node; readonly frames: Frames }
  : Node extends ShallowOpenOR
    ? (Node["status"] extends "open"
        ? SplitBestORChildByPN<Node["children"]>
        : SplitBestChildByDN<Node["children"]>) extends infer Split extends
        SplitChildResult
      ? DescendToMPN<
          Split["chosen"],
          readonly [
            {
              readonly kind: "or-frame";
              readonly move: Node["move"];
              readonly left: Split["left"];
              readonly right: Split["right"];
            },
            ...Frames,
          ]
        >
      : never
    : Node extends ShallowOpenAND
      ? SplitBestChildByDN<Node["children"]> extends infer Split extends
          SplitChildResult
        ? DescendToMPN<
            Split["chosen"],
            readonly [
              {
                readonly kind: "and-frame";
                readonly move: Node["move"];
                readonly left: Split["left"];
                readonly right: Split["right"];
              },
              ...Frames,
            ]
          >
        : never
      : never;
