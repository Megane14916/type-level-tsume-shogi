import type { Sub } from "../../../core/arithmetic";
import type {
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
} from "../pn/proof-number";
import type { PNInf, ProofNumber } from "./types";

/**
 * アルゴリズムに依存しない純粋な証明数演算（`PNAdd` / `PNMin` / `PNCompare` / `PNLt` / `PNLte` /
 * `PNIsZero` / `PNIsInf` / OR・AND 集約）は `pn/proof-number.ts` の純粋演算を再利用する。
 * （PN-search の探索木・探索ループには一切依存しない。）
 */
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
};

/**
 * df-pn の閾値減算専用の安全演算: `Th - OtherSum`。
 *
 * 数学的前提と無限大の扱い:
 * - `OtherSum` が `"infinity"` の場合: 論理的に有効な閾値減算ではないため `never`（`∞ - ∞` を禁止）。
 * - `Th` が `"infinity"` かつ `OtherSum` が有限の場合: `∞ - finite = ∞`。
 * - 双方有限かつ `OtherSum === 0` の場合: `Th`。
 * - 双方有限かつ `Th >= OtherSum` の場合: `Sub<Th, OtherSum>`（既存 10 進桁減算）。
 * - `Th < OtherSum`（前提違反）の場合: `never` を返して不正演算を隠蔽しない。
 */
export type PNThresholdSub<
  Th extends ProofNumber,
  OtherSum extends ProofNumber,
> = [Th] extends [never]
  ? never
  : [OtherSum] extends [never]
    ? never
    : [OtherSum] extends [PNInf]
      ? never
      : [Th] extends [PNInf]
        ? PNInf
        : [OtherSum] extends [0]
          ? Th
          : Th extends number
            ? OtherSum extends number
              ? Sub<Th, OtherSum>
              : never
            : never;
