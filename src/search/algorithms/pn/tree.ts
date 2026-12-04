import type { Move, Position } from "../../../position/position";
import type { PositionHistory } from "../../../rules/repetition";
import type { PNAdd, PNMin } from "./proof-number";
import type {
  PNClosedDisprovedNode,
  PNInf,
  PNNodeHeader,
  PNProvedANDNode,
  PNProvedORNode,
  PNUnexpandedANDNode,
  PNUnexpandedORNode,
  PNZipperFrame,
  ProofNumber,
} from "./types";

/**
 * 攻め方候補手タプルから未展開の玉方（AND）子ノード群を末尾再帰で生成する。
 * ここでは `ApplyMoveUnchecked` を実行せず、遅延展開用の軽量スタブのみを作る。
 */
export type BuildUnexpandedANDChildren<
  Moves extends readonly Move[],
  ParentPos extends Position,
  ChildRemPly extends number,
  ChildHistory extends PositionHistory,
  Acc extends readonly PNUnexpandedANDNode[] = readonly [],
> = Moves extends readonly [
  infer M extends Move,
  ...infer Rest extends readonly Move[],
]
  ? BuildUnexpandedANDChildren<
      Rest,
      ParentPos,
      ChildRemPly,
      ChildHistory,
      readonly [
        ...Acc,
        {
          readonly kind: "unexpanded-and";
          readonly status: "open";
          readonly move: M;
          readonly parentPos: ParentPos;
          readonly remPly: ChildRemPly;
          readonly history: ChildHistory;
          readonly pn: 1;
          readonly dn: 1;
        },
      ]
    >
  : Acc;

/**
 * 玉方有効応手タプルから未展開の攻め方（OR）子ノード群を末尾再帰で生成する。
 */
export type BuildUnexpandedORChildren<
  Replies extends readonly Move[],
  ParentPos extends Position,
  ChildRemPly extends number,
  ChildHistory extends PositionHistory,
  Acc extends readonly PNUnexpandedORNode[] = readonly [],
> = Replies extends readonly [
  infer R extends Move,
  ...infer Rest extends readonly Move[],
]
  ? BuildUnexpandedORChildren<
      Rest,
      ParentPos,
      ChildRemPly,
      ChildHistory,
      readonly [
        ...Acc,
        {
          readonly kind: "unexpanded-or";
          readonly status: "open";
          readonly move: R;
          readonly parentPos: ParentPos;
          readonly remPly: ChildRemPly;
          readonly history: ChildHistory;
          readonly pn: 1;
          readonly dn: 1;
        },
      ]
    >
  : Acc;

/**
 * 展開済み OR ノードの直接の子ノード群から `(status, pn, dn)` を集約する（末尾再帰）。
 *
 * - いずれかの子が `"mate"` → 即座に `"mate"`（呼び出し側でルート/非ルートに応じたノード構築）
 * - `"open"` の子が 1 つ以上ある → `status: "open"`, `pn = min(open.pn)`, `dn = sum(all.dn)`
 * - すべての子の `pn = ∞` かつ `"depth-limit"` の子が 1 つ以上 → `status: "depth-limit"`, `pn = ∞, dn = 0`
 *   （OR ノードは 1 つでも確定 `depth-limit` の子があれば、他の子がすべて `no-mate` でも `no-mate` にはなり得ない）
 * - すべての子の `pn = ∞` かつ `"depth-limit"` が無く `"open-dl"` がある → `status: "open-dl"`, `pn = ∞`, `dn = sum(open-dl.dn)`
 * - すべての子の `status === "no-mate"` → `status: "no-mate"`, `pn = ∞, dn = 0`
 */
type ScanORChildren<
  Children extends readonly PNNodeHeader[],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDepthLimit extends boolean = false,
  AccPN extends ProofNumber = PNInf,
  AccDN extends ProofNumber = 0,
  AccOpenDLDN extends ProofNumber = 0,
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "mate"
    ? { readonly status: "mate"; readonly winChild: Child }
    : Child["status"] extends "open"
      ? ([AccPN] extends [1] ? 1 : PNMin<AccPN, Child["pn"]>) extends infer NextPN extends ProofNumber
        ? PNAdd<AccDN, Child["dn"]> extends infer NextDN extends ProofNumber
          ? ScanORChildren<
              Rest,
              true,
              HasOpenDL,
              HasDepthLimit,
              NextPN,
              NextDN,
              AccOpenDLDN
            >
          : never
        : never
      : Child["status"] extends "open-dl"
        ? PNAdd<AccDN, Child["dn"]> extends infer NextDN extends ProofNumber
          ? PNAdd<
              AccOpenDLDN,
              Child["dn"]
            > extends infer NextOpenDLDN extends ProofNumber
            ? ScanORChildren<
                Rest,
                HasOpen,
                true,
                HasDepthLimit,
                AccPN,
                NextDN,
                NextOpenDLDN
              >
            : never
          : never
        : Child["status"] extends "depth-limit"
          ? ScanORChildren<
              Rest,
              HasOpen,
              HasOpenDL,
              true,
              AccPN,
              AccDN,
              AccOpenDLDN
            >
          : // "no-mate": dn = 0, pn = ∞
            ScanORChildren<
              Rest,
              HasOpen,
              HasOpenDL,
              HasDepthLimit,
              AccPN,
              AccDN,
              AccOpenDLDN
            >
  : HasOpen extends true
    ? { readonly status: "open"; readonly pn: AccPN; readonly dn: AccDN }
    : HasDepthLimit extends true
      ? { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
      : HasOpenDL extends true
        ? {
            readonly status: "open-dl";
            readonly pn: PNInf;
            readonly dn: AccOpenDLDN;
          }
        : { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 };

/**
 * 子ノード群から OR ノードを再計算して構築する。
 * - 非ルート OR ノードが `"mate"` になった場合、`winChild` のみを保持し不要な兄弟を解放する。
 * - ルート OR ノード（`MoveArg = null`）が `"mate"` になった場合、全最短初手検証のため `Children` を保持する。
 * - `"no-mate"` / `"depth-limit"` になった場合は子ノード群を破棄した軽量クローズノードにする。
 */
export type RecomputeORNode<
  MoveArg extends Move | null,
  Children extends readonly PNNodeHeader[],
> = ScanORChildren<Children> extends infer Agg
  ? Agg extends { readonly status: "mate"; readonly winChild: infer W }
    ? [MoveArg] extends [null]
      ? {
          readonly kind: "root-mate";
          readonly status: "mate";
          readonly move: null;
          readonly children: Children;
          readonly pn: 0;
          readonly dn: PNInf;
        }
      : MoveArg extends Move
        ? {
            readonly kind: "or-mate";
            readonly status: "mate";
            readonly move: MoveArg;
            readonly winChild: W;
            readonly pn: 0;
            readonly dn: PNInf;
          }
        : never
    : Agg extends {
          readonly status: infer S extends "open" | "open-dl";
          readonly pn: infer PN extends ProofNumber;
          readonly dn: infer DN extends ProofNumber;
        }
      ? {
          readonly kind: "or";
          readonly status: S;
          readonly move: MoveArg;
          readonly children: Children;
          readonly pn: PN;
          readonly dn: DN;
        }
      : Agg extends {
            readonly status: infer CS extends "no-mate" | "depth-limit";
          }
        ? {
            readonly kind: "closed";
            readonly status: CS;
            readonly move: MoveArg;
            readonly pn: PNInf;
            readonly dn: 0;
          }
        : never
  : never;

/**
 * 展開済み AND ノードの直接の子ノード群から `(status, pn, dn)` を集約する（末尾再帰）。
 *
 * - いずれかの子が `"no-mate"` → 即座に確定 `"no-mate"`（`pn = ∞, dn = 0`）
 * - すべての子の `status === "mate"` → `"mate"`（`pn = 0, dn = ∞`）
 * - `"depth-limit"` も `"open-dl"` も無く `"open"` の子がある → `"open"`（`pn = sum(open.pn)`, `dn = min(open.dn)`）
 * - `"depth-limit"` または `"open-dl"` が 1 つ以上あり、かつ `"open" | "open-dl"` の子が残っている
 *   → `"open-dl"`（`pn = ∞`, `dn = min(open/open-dl.dn)`）
 * - `"depth-limit"` が 1 つ以上あり、残りの子がすべて `"mate"` → `"depth-limit"`（`pn = ∞, dn = 0`）
 */
type ScanANDChildren<
  Children extends readonly PNNodeHeader[],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDepthLimit extends boolean = false,
  AccPN extends ProofNumber = 0,
  AccOpenDN extends ProofNumber = PNInf,
> = Children extends readonly [
  infer Child extends PNNodeHeader,
  ...infer Rest extends readonly PNNodeHeader[],
]
  ? Child["status"] extends "no-mate"
    ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 }
    : Child["status"] extends "mate"
      ? ScanANDChildren<
          Rest,
          HasOpen,
          HasOpenDL,
          HasDepthLimit,
          AccPN,
          AccOpenDN
        >
      : Child["status"] extends "open"
        ? PNAdd<AccPN, Child["pn"]> extends infer NextPN extends ProofNumber
          ? ([AccOpenDN] extends [1] ? 1 : PNMin<AccOpenDN, Child["dn"]>) extends infer NextDN extends ProofNumber
            ? ScanANDChildren<
                Rest,
                true,
                HasOpenDL,
                HasDepthLimit,
                NextPN,
                NextDN
              >
            : never
          : never
        : Child["status"] extends "open-dl"
          ? ([AccOpenDN] extends [1] ? 1 : PNMin<AccOpenDN, Child["dn"]>) extends infer NextDN extends ProofNumber
            ? ScanANDChildren<
                Rest,
                HasOpen,
                true,
                HasDepthLimit,
                PNInf,
                NextDN
              >
            : never
          : // "depth-limit": pn = ∞, not true no-mate
            ScanANDChildren<
              Rest,
              HasOpen,
              HasOpenDL,
              true,
              PNInf,
              AccOpenDN
            >
  : HasDepthLimit extends true
    ? HasOpen extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccOpenDN }
      : HasOpenDL extends true
        ? {
            readonly status: "open-dl";
            readonly pn: PNInf;
            readonly dn: AccOpenDN;
          }
        : { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
    : HasOpenDL extends true
      ? { readonly status: "open-dl"; readonly pn: PNInf; readonly dn: AccOpenDN }
      : HasOpen extends true
        ? { readonly status: "open"; readonly pn: AccPN; readonly dn: AccOpenDN }
        : { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf };

/**
 * 子ノード群から AND ノードを再計算して構築する。
 */
export type RecomputeANDNode<
  MoveArg extends Move,
  Children extends readonly PNNodeHeader[],
> = ScanANDChildren<Children> extends infer Agg
  ? Agg extends { readonly status: "no-mate" }
    ? {
        readonly kind: "closed";
        readonly status: "no-mate";
        readonly move: MoveArg;
        readonly pn: PNInf;
        readonly dn: 0;
      }
    : Agg extends { readonly status: "depth-limit" }
      ? {
          readonly kind: "closed";
          readonly status: "depth-limit";
          readonly move: MoveArg;
          readonly pn: PNInf;
          readonly dn: 0;
        }
      : Agg extends { readonly status: "mate" }
        ? {
            readonly kind: "and-mate";
            readonly status: "mate";
            readonly move: MoveArg;
            readonly children: Children;
            readonly pn: 0;
            readonly dn: PNInf;
          }
        : Agg extends {
              readonly status: infer S extends "open" | "open-dl";
              readonly pn: infer PN extends ProofNumber;
              readonly dn: infer DN extends ProofNumber;
            }
          ? {
              readonly kind: "and";
              readonly status: S;
              readonly move: MoveArg;
              readonly children: Children;
              readonly pn: PN;
              readonly dn: DN;
            }
          : never
  : never;

/**
 * Zipper 祖先スタックを 1 段ずつ巻き戻し、選択経路上の祖先ノードのみの証明数・反証数を更新する（末尾再帰）。
 *
 * 高速ショートカット:
 * - 非ルート OR フレームで `Current.status === "mate"` なら左右兄弟を一切走査せず即座に `or-mate` へ縮約。
 * - AND フレームで `Current.status === "no-mate"` なら左右兄弟を一切走査せず即座に `closed (no-mate)` へ縮約。
 */
export type AscendZipper<
  Current extends PNNodeHeader,
  Frames extends readonly PNZipperFrame[],
> = Frames extends readonly [
  infer Frame extends PNZipperFrame,
  ...infer Rest extends readonly PNZipperFrame[],
]
  ? Frame extends {
      readonly kind: "or-frame";
      readonly move: infer M extends Move | null;
      readonly left: infer L extends readonly PNNodeHeader[];
      readonly right: infer R extends readonly PNNodeHeader[];
    }
    ? Current["status"] extends "mate"
      ? [M] extends [null]
        ? AscendZipper<
            {
              readonly kind: "root-mate";
              readonly status: "mate";
              readonly move: null;
              readonly children: readonly [...L, Current, ...R];
              readonly pn: 0;
              readonly dn: PNInf;
            },
            Rest
          >
        : M extends Move
          ? AscendZipper<
              {
                readonly kind: "or-mate";
                readonly status: "mate";
                readonly move: M;
                readonly winChild: Current;
                readonly pn: 0;
                readonly dn: PNInf;
              },
              Rest
            >
          : never
      : readonly [...L, Current, ...R] extends infer NextChildren extends
            readonly PNNodeHeader[]
        ? RecomputeORNode<M, NextChildren> extends infer Parent extends
            PNNodeHeader
          ? AscendZipper<Parent, Rest>
          : never
        : never
    : Frame extends {
          readonly kind: "and-frame";
          readonly move: infer M extends Move;
          readonly left: infer L extends readonly PNNodeHeader[];
          readonly right: infer R extends readonly PNNodeHeader[];
        }
      ? Current["status"] extends "no-mate"
        ? AscendZipper<
            {
              readonly kind: "closed";
              readonly status: "no-mate";
              readonly move: M;
              readonly pn: PNInf;
              readonly dn: 0;
            },
            Rest
          >
        : readonly [...L, Current, ...R] extends infer NextChildren extends
              readonly PNNodeHeader[]
          ? RecomputeANDNode<M, NextChildren> extends infer Parent extends
              PNNodeHeader
            ? AscendZipper<Parent, Rest>
            : never
          : never
      : never
  : Current;
