import type {
  PNAdd,
  PNLte,
  PNMin,
  PNThresholdSub,
} from "./proof-number";
import type { PNInf, ProofNumber } from "./types";

/**
 * df-pn の継続条件判定: `pn < thpn && dn < thdn`。
 * 逆に、いずれか一方でも到達（`pn >= thpn || dn >= thdn`）していれば `true`（閾値到達で中断）を返す。
 * 演算結果が `never` になった場合は安全に `never` を伝播する。
 */
export type IsThresholdExceeded<
  PN extends ProofNumber,
  DN extends ProofNumber,
  ThPN extends ProofNumber,
  ThDN extends ProofNumber,
> = PNLte<ThPN, PN> extends infer PReached extends boolean
  ? [PReached] extends [never]
    ? never
    : PReached extends true
      ? true
      : PNLte<ThDN, DN> extends infer DReached extends boolean
        ? [DReached] extends [never]
          ? never
          : DReached
        : never
  : never;

/**
 * OR ノード（攻め方）で選択された子ノードへ渡す証明数閾値:
 * `childThPN = min(thPN, secondMinPN + 1)`
 *
 * - 子が 1 つしかない（または他に未確定子がない）場合、`secondMinPN = "infinity"` とし、
 *   `secondMinPN + 1 = "infinity"` となるため `childThPN = thPN` となる。
 */
export type ComputeORChildThPN<
  ThPN extends ProofNumber,
  SecondMinPN extends ProofNumber,
> = PNAdd<SecondMinPN, 1> extends infer NextBound extends ProofNumber
  ? [NextBound] extends [never]
    ? never
    : PNMin<ThPN, NextBound>
  : never;

/**
 * OR ノード（攻め方）で選択された子ノードへ渡す反証数閾値:
 * `childThDN = thDN - sum(otherChildrenDN)`
 *
 * `sum(otherChildrenDN)` は選択子以外の子の `dn` の総和（ループ継続条件 `dn < thDN` により常に有限かつ `< thDN`）。
 */
export type ComputeORChildThDN<
  ThDN extends ProofNumber,
  OtherSumDN extends ProofNumber,
> = PNThresholdSub<ThDN, OtherSumDN>;

/**
 * AND ノード（玉方）で選択された子ノードへ渡す証明数閾値:
 * `childThPN = thPN - sum(otherChildrenPN)`
 *
 * `sum(otherChildrenPN)` は選択子以外の未確定子の `pn` の総和（ループ継続条件 `pn < thPN` により常に有限かつ `< thPN`）。
 */
export type ComputeANDChildThPN<
  ThPN extends ProofNumber,
  OtherSumPN extends ProofNumber,
> = PNThresholdSub<ThPN, OtherSumPN>;

/**
 * AND ノード（玉方）で選択された子ノードへ渡す反証数閾値:
 * `childThDN = min(thDN, secondMinDN + 1)`
 *
 * - 子が 1 つしかない場合、`secondMinDN = "infinity"` となり `childThDN = thDN`。
 */
export type ComputeANDChildThDN<
  ThDN extends ProofNumber,
  SecondMinDN extends ProofNumber,
> = PNAdd<SecondMinDN, 1> extends infer NextBound extends ProofNumber
  ? [NextBound] extends [never]
    ? never
    : PNMin<ThDN, NextBound>
  : never;

/**
 * ルート呼び出し用の初期閾値（無限大ペア）。
 */
export type RootThPN = PNInf;
export type RootThDN = PNInf;
