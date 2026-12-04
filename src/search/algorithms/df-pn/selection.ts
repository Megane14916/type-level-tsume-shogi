import type { PNAdd, PNLt, PNMin } from "./proof-number";
import type { DfPnChildEntry, PNInf, ProofNumber } from "./types";

/**
 * OR ノードの子要約リストを 1 パスで走査し、以下を同時に計算する（厳格評価・末尾再帰）:
 * - ノード集約状態（`mate` / `open` / `open-dl` / `depth-limit` / `no-mate`）
 * - 全体の `pn`（最小）と `dn`（総和）
 * - 最良の `"open"` 子 `best`（`pn` 最小、同値は先頭優先）、左右兄弟 `left` / `right`
 * - 2 番目に小さい `"open"` 子の `pn`（`secondMinPN`、他候補なしなら `"infinity"`）
 * - `best` 以外の全子の `dn` 合計（`otherSumDN`）
 */
export type InspectORChildren<
  Children extends readonly DfPnChildEntry[],
  Seen extends readonly DfPnChildEntry[] = readonly [],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  BestLeft extends readonly DfPnChildEntry[] = readonly [],
  BestChild extends DfPnChildEntry = never,
  BestRight extends readonly DfPnChildEntry[] = readonly [],
  MinPN extends ProofNumber = PNInf,
  SecondMinPN extends ProofNumber = PNInf,
  TotalDN extends ProofNumber = 0,
  OtherSumDN extends ProofNumber = 0,
> = Children extends readonly [
  infer C extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? C["status"] extends "mate"
    ? {
        readonly status: "mate";
        readonly winChild: C;
      }
    : C["status"] extends "open"
      ? PNAdd<TotalDN, C["dn"]> extends infer NextTotalDN extends ProofNumber
        ? HasOpen extends false
          ? InspectORChildren<
              Rest,
              readonly [...Seen, C],
              true,
              HasOpenDL,
              HasDL,
              Seen,
              C,
              readonly [],
              C["pn"],
              PNInf,
              NextTotalDN,
              TotalDN
            >
          : PNLt<C["pn"], MinPN> extends true
            ? InspectORChildren<
                Rest,
                readonly [...Seen, C],
                true,
                HasOpenDL,
                HasDL,
                Seen,
                C,
                readonly [],
                C["pn"],
                MinPN,
                NextTotalDN,
                TotalDN
              >
            : PNMin<SecondMinPN, C["pn"]> extends infer NextSec extends
                  ProofNumber
              ? PNAdd<OtherSumDN, C["dn"]> extends infer NextOtherDN extends
                  ProofNumber
                ? InspectORChildren<
                    Rest,
                    readonly [...Seen, C],
                    true,
                    HasOpenDL,
                    HasDL,
                    BestLeft,
                    BestChild,
                    readonly [...BestRight, C],
                    MinPN,
                    NextSec,
                    NextTotalDN,
                    NextOtherDN
                  >
                : never
              : never
        : never
      : C["status"] extends "open-dl"
        ? PNAdd<TotalDN, C["dn"]> extends infer NextTotalDN extends ProofNumber
          ? PNAdd<OtherSumDN, C["dn"]> extends infer NextOtherDN extends
              ProofNumber
            ? InspectORChildren<
                Rest,
                readonly [...Seen, C],
                HasOpen,
                true,
                HasDL,
                BestLeft,
                BestChild,
                HasOpen extends true ? readonly [...BestRight, C] : BestRight,
                MinPN,
                SecondMinPN,
                NextTotalDN,
                NextOtherDN
              >
            : never
          : never
        : C["status"] extends "depth-limit"
          ? InspectORChildren<
              Rest,
              readonly [...Seen, C],
              HasOpen,
              HasOpenDL,
              true,
              BestLeft,
              BestChild,
              HasOpen extends true ? readonly [...BestRight, C] : BestRight,
              MinPN,
              SecondMinPN,
              TotalDN,
              OtherSumDN
            >
          : InspectORChildren<
              Rest,
              readonly [...Seen, C],
              HasOpen,
              HasOpenDL,
              HasDL,
              BestLeft,
              BestChild,
              HasOpen extends true ? readonly [...BestRight, C] : BestRight,
              MinPN,
              SecondMinPN,
              TotalDN,
              OtherSumDN
            >
  : HasOpen extends true
    ? {
        readonly status: "open";
        readonly pn: MinPN;
        readonly dn: TotalDN;
        readonly best: BestChild;
        readonly left: BestLeft;
        readonly right: BestRight;
        readonly secondMinPN: SecondMinPN;
        readonly otherSumDN: OtherSumDN;
      }
    : HasDL extends true
      ? { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
      : HasOpenDL extends true
        ? SelectOpenDLORChild<Seen>
        : { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 };

/**
 * OR ノードが `"open-dl"`（すべての子の `pn = ∞` で `"depth-limit"` が無く `"open-dl"` が残る）とき、
 * `dn` 最小の `"open-dl"` 子と `otherSumDN` を選ぶ（最終深さの確定不詰検証時のみ使用）。
 */
type SelectOpenDLORChild<
  Children extends readonly DfPnChildEntry[],
  Seen extends readonly DfPnChildEntry[] = readonly [],
  HasBest extends boolean = false,
  BestLeft extends readonly DfPnChildEntry[] = readonly [],
  BestChild extends DfPnChildEntry = never,
  BestRight extends readonly DfPnChildEntry[] = readonly [],
  MinDN extends ProofNumber = PNInf,
  TotalDN extends ProofNumber = 0,
  OtherSumDN extends ProofNumber = 0,
> = Children extends readonly [
  infer C extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? C["status"] extends "open-dl"
    ? PNAdd<TotalDN, C["dn"]> extends infer NextTotalDN extends ProofNumber
      ? HasBest extends false
        ? SelectOpenDLORChild<
            Rest,
            readonly [...Seen, C],
            true,
            Seen,
            C,
            readonly [],
            C["dn"],
            NextTotalDN,
            TotalDN
          >
        : PNLt<C["dn"], MinDN> extends true
          ? SelectOpenDLORChild<
              Rest,
              readonly [...Seen, C],
              true,
              Seen,
              C,
              readonly [],
              C["dn"],
              NextTotalDN,
              TotalDN
            >
          : PNAdd<OtherSumDN, C["dn"]> extends infer NextOtherDN extends
                ProofNumber
            ? SelectOpenDLORChild<
                Rest,
                readonly [...Seen, C],
                true,
                BestLeft,
                BestChild,
                readonly [...BestRight, C],
                MinDN,
                NextTotalDN,
                NextOtherDN
              >
            : never
      : never
    : SelectOpenDLORChild<
        Rest,
        readonly [...Seen, C],
        HasBest,
        BestLeft,
        BestChild,
        HasBest extends true ? readonly [...BestRight, C] : BestRight,
        MinDN,
        TotalDN,
        OtherSumDN
      >
  : {
      readonly status: "open-dl";
      readonly pn: PNInf;
      readonly dn: TotalDN;
      readonly best: BestChild;
      readonly left: BestLeft;
      readonly right: BestRight;
      readonly otherSumDN: OtherSumDN;
    };

/**
 * AND ノードの子要約リストを 1 パスで走査し、以下を同時に計算する（厳格評価・末尾再帰）:
 * - ノード集約状態（`no-mate` / `mate` / `open` / `open-dl` / `depth-limit`）
 * - 全体の `pn`（総和）と `dn`（最小）
 * - 最良の `"open" | "open-dl"` 子 `best`（`dn` 最小、同値は先頭優先）、左右兄弟 `left` / `right`
 * - 2 番目に小さい `dn`（`secondMinDN`、他候補なしなら `"infinity"`）
 * - `best` 以外の未確定子の `pn` 合計（`otherSumPN`、`status === "open"` 時のみ有限）
 */
export type InspectANDChildren<
  Children extends readonly DfPnChildEntry[],
  Seen extends readonly DfPnChildEntry[] = readonly [],
  HasOpen extends boolean = false,
  HasOpenDL extends boolean = false,
  HasDL extends boolean = false,
  HasBest extends boolean = false,
  BestLeft extends readonly DfPnChildEntry[] = readonly [],
  BestChild extends DfPnChildEntry = never,
  BestRight extends readonly DfPnChildEntry[] = readonly [],
  MinDN extends ProofNumber = PNInf,
  SecondMinDN extends ProofNumber = PNInf,
  TotalPN extends ProofNumber = 0,
  OtherSumPN extends ProofNumber = 0,
> = Children extends readonly [
  infer C extends DfPnChildEntry,
  ...infer Rest extends readonly DfPnChildEntry[],
]
  ? C["status"] extends "no-mate"
    ? { readonly status: "no-mate"; readonly pn: PNInf; readonly dn: 0 }
    : C["status"] extends "mate"
      ? InspectANDChildren<
          Rest,
          readonly [...Seen, C],
          HasOpen,
          HasOpenDL,
          HasDL,
          HasBest,
          BestLeft,
          BestChild,
          HasBest extends true ? readonly [...BestRight, C] : BestRight,
          MinDN,
          SecondMinDN,
          TotalPN,
          OtherSumPN
        >
      : C["status"] extends "open" | "open-dl"
        ? PNAdd<TotalPN, C["pn"]> extends infer NextTotalPN extends ProofNumber
          ? (C["status"] extends "open"
              ? true
              : HasOpen) extends infer NextHasOpen extends boolean
            ? (C["status"] extends "open-dl"
                ? true
                : HasOpenDL) extends infer NextHasOpenDL extends boolean
              ? HasBest extends false
                ? InspectANDChildren<
                    Rest,
                    readonly [...Seen, C],
                    NextHasOpen,
                    NextHasOpenDL,
                    HasDL,
                    true,
                    Seen,
                    C,
                    readonly [],
                    C["dn"],
                    PNInf,
                    NextTotalPN,
                    TotalPN
                  >
                : PNLt<C["dn"], MinDN> extends true
                  ? InspectANDChildren<
                      Rest,
                      readonly [...Seen, C],
                      NextHasOpen,
                      NextHasOpenDL,
                      HasDL,
                      true,
                      Seen,
                      C,
                      readonly [],
                      C["dn"],
                      MinDN,
                      NextTotalPN,
                      TotalPN
                    >
                  : PNMin<SecondMinDN, C["dn"]> extends infer NextSec extends
                        ProofNumber
                    ? PNAdd<OtherSumPN, C["pn"]> extends infer NextOtherPN extends
                        ProofNumber
                      ? InspectANDChildren<
                          Rest,
                          readonly [...Seen, C],
                          NextHasOpen,
                          NextHasOpenDL,
                          HasDL,
                          true,
                          BestLeft,
                          BestChild,
                          readonly [...BestRight, C],
                          MinDN,
                          NextSec,
                          NextTotalPN,
                          NextOtherPN
                        >
                      : never
                    : never
              : never
            : never
          : never
        : InspectANDChildren<
            Rest,
            readonly [...Seen, C],
            HasOpen,
            HasOpenDL,
            true,
            HasBest,
            BestLeft,
            BestChild,
            HasBest extends true ? readonly [...BestRight, C] : BestRight,
            MinDN,
            SecondMinDN,
            PNInf,
            PNInf
          >
  : HasDL extends true
    ? HasBest extends true
      ? {
          readonly status: "open-dl";
          readonly pn: PNInf;
          readonly dn: MinDN;
          readonly best: BestChild;
          readonly left: BestLeft;
          readonly right: BestRight;
          readonly secondMinDN: SecondMinDN;
          readonly otherSumPN: PNInf;
        }
      : { readonly status: "depth-limit"; readonly pn: PNInf; readonly dn: 0 }
    : HasOpenDL extends true
      ? {
          readonly status: "open-dl";
          readonly pn: PNInf;
          readonly dn: MinDN;
          readonly best: BestChild;
          readonly left: BestLeft;
          readonly right: BestRight;
          readonly secondMinDN: SecondMinDN;
          readonly otherSumPN: PNInf;
        }
      : HasOpen extends true
        ? {
            readonly status: "open";
            readonly pn: TotalPN;
            readonly dn: MinDN;
            readonly best: BestChild;
            readonly left: BestLeft;
            readonly right: BestRight;
            readonly secondMinDN: SecondMinDN;
            readonly otherSumPN: OtherSumPN;
          }
        : { readonly status: "mate"; readonly pn: 0; readonly dn: PNInf };
