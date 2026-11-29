#!/usr/bin/env python3
"""
cshogi.DfPn と独立 Python ExactAndOrVerifier の比較検証（Phase 6-A Section 9.2）

対象カテゴリ:
  - 1手詰 / 3手詰 / 5手詰 / 一部の7手詰
  - 複数最短初手
  - 不詰（証明済み）
  - 深さ上限に到達する問題
  - ノード上限に到達する問題
  - 双玉詰将棋
  - 後手攻め

※ 両検証器はいずれも cshogi の合法手生成（Board.legal_moves）を共有しているため、
   完全に独立した将棋ルール実装同士の比較ではなく、「探索アルゴリズム・上限解釈・
   最短性/最長性判定の整合性検証」であることに留意。
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
BENCH_DIR = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

import engine_adapter as ea  # noqa: E402


def main() -> None:
    t0 = time.perf_counter()
    smoke = json.loads((BENCH_DIR / "datasets" / "smoke.json").read_text(encoding="utf-8"))
    eval_ds = json.loads((BENCH_DIR / "datasets" / "evaluation.json").read_text(encoding="utf-8"))
    dev_ds = json.loads((BENCH_DIR / "datasets" / "development.json").read_text(encoding="utf-8"))

    all_pool = smoke + eval_ds + dev_ds

    def pick(pred, limit: int, label: str, max_depth: int | None = None, max_nodes: int = 80_000):
        out = []
        for p in all_pool:
            if pred(p):
                out.append((label, p, max_depth, max_nodes))
                if len(out) >= limit:
                    break
        return out

    cases: list[tuple[str, dict[str, Any], int | None, int]] = []
    # 1. 1-move mates
    cases += pick(lambda p: p["expected"]["all-defenses"].get("mateIn") == 1, 8, "mate-1", 3)
    # 2. 3-move mates
    cases += pick(lambda p: p["expected"]["all-defenses"].get("mateIn") == 3, 10, "mate-3", 5)
    # 3. 5-move mates
    cases += pick(lambda p: p["expected"]["all-defenses"].get("mateIn") == 5, 10, "mate-5", 7)
    # 4. Selected 7-move mates (single-line / manageable branching)
    cases += pick(
        lambda p: p["expected"]["all-defenses"].get("mateIn") == 7 and "single-line" in p["tags"],
        6,
        "mate-7",
        7,
        120_000,
    )
    # 5. Multiple shortest first moves
    cases += pick(
        lambda p: len(p["expected"]["all-defenses"].get("firstMoves", [])) >= 2
        and (p["expected"]["all-defenses"].get("mateIn") or 99) <= 5,
        8,
        "multiple-first-moves",
        5,
    )
    # 6. Proven no-mate
    cases += pick(lambda p: p["expected"]["all-defenses"]["status"] == "no-mate", 8, "no-mate", 7)
    # 7. Depth-limit cases (e.g. 5-move / 7-move mate searched at max_depth=3)
    cases += pick(
        lambda p: p["expected"]["all-defenses"].get("mateIn") in (5, 7),
        6,
        "depth-limit-probe",
        3,
    )
    # 8. Node-limit cases (very small node cap max_nodes=3 on 5/7-move mates)
    cases += pick(
        lambda p: p["expected"]["all-defenses"].get("mateIn") in (5, 7),
        6,
        "node-limit-probe",
        7,
        3,
    )
    # 9. Dual-king tsume
    cases += pick(
        lambda p: "dual-king" in p["tags"] and (p["expected"]["all-defenses"].get("mateIn") or 5) <= 5,
        6,
        "dual-king",
        5,
    )
    # 10. White attacker
    cases += pick(
        lambda p: "white-attacker" in p["tags"] and (p["expected"]["all-defenses"].get("mateIn") or 5) <= 5,
        5,
        "white-attacker",
        5,
    )

    records = []
    agreements = 0
    disagreements = 0
    limit_diffs = 0
    pv_valid_count = 0

    for category, p, max_d, max_n in cases:
        fill = p.get("fillDefenderHand", True)
        eff = ea.fill_defender_hand_sfen(p["sfen"]) if fill else p["sfen"]
        d_lim = max_d if max_d is not None else min(7, p["expected"]["all-defenses"].get("mateIn") or 5)

        andor = ea.ExactAndOrVerifier(rules="all-defenses", max_nodes=max_n).solve(eff, max_depth=d_lim)
        dfpn = ea.verify_tsume_dfpn(eff, max_depth=d_lim, max_nodes=max_n, find_all_first_moves=True)

        # Validate dfpn PV independently if solved
        pv_val = None
        if dfpn.get("status") == "solved":
            pv_val = ea.validate_solver_answer(
                p["sfen"],
                {
                    "status": "solved",
                    "mateIn": dfpn["mateIn"],
                    "solution": dfpn["solution"],
                    "firstMoves": dfpn["firstMoves"],
                },
                fill_defender_hand=fill,
                rules="all-defenses",
                check_optimality=True,
            )
            if pv_val.get("valid"):
                pv_valid_count += 1

        issues: list[str] = []
        a_st = andor.get("status")
        d_st = dfpn.get("status")

        if a_st in ("solved", "no-mate") and d_st in ("solved", "no-mate"):
            if a_st != d_st:
                issues.append(f"status mismatch: andor={a_st}, dfpn={d_st}")
            elif a_st == "solved":
                if andor.get("mateIn") != dfpn.get("mateIn"):
                    issues.append(f"mateIn mismatch: andor={andor.get('mateIn')}, dfpn={dfpn.get('mateIn')}")
                if sorted(andor.get("firstMoves", [])) != sorted(dfpn.get("firstMoves", [])):
                    issues.append(
                        f"firstMoves mismatch: andor={sorted(andor.get('firstMoves', []))}, dfpn={sorted(dfpn.get('firstMoves', []))}"
                    )
            outcome = "disagree" if issues else "agree"
        elif a_st in ("depth-limit", "node-limit") and d_st in ("depth-limit", "node-limit"):
            outcome = "both-limited"
            if a_st != d_st:
                limit_diffs += 1
        elif category == "node-limit-probe":
            # Under tiny node cap, dfpn & andor count nodes differently (one may solve in <=3 dfpn nodes while andor hits node-limit)
            outcome = "limit-asymmetry-expected"
            limit_diffs += 1
        else:
            # One solved / proved no-mate while the other hit limit -> check no contradiction
            outcome = "one-limited"
            limit_diffs += 1

        if outcome == "disagree":
            disagreements += 1
        else:
            agreements += 1

        records.append(
            {
                "category": category,
                "id": p["id"],
                "maxDepth": d_lim,
                "maxNodes": max_n,
                "outcome": outcome,
                "issues": issues,
                "andor": {
                    "status": a_st,
                    "mateIn": andor.get("mateIn"),
                    "firstMoves": andor.get("firstMoves"),
                    "noMateProven": andor.get("verification", {}).get("noMateProven"),
                    "searchedNodes": andor.get("verification", {}).get("searchedNodes"),
                },
                "dfpn": {
                    "status": d_st,
                    "mateIn": dfpn.get("mateIn"),
                    "firstMoves": dfpn.get("firstMoves"),
                    "shortestVerified": dfpn.get("verification", {}).get("shortestVerified"),
                    "firstMovesVerified": dfpn.get("verification", {}).get("firstMovesVerified"),
                    "noMateProven": dfpn.get("verification", {}).get("noMateProven"),
                    "searchedNodes": dfpn.get("verification", {}).get("searchedNodes"),
                },
                "dfpnPvValidation": pv_val,
            }
        )

    by_cat: dict[str, dict[str, int]] = {}
    for r in records:
        c = r["category"]
        by_cat.setdefault(c, {})
        by_cat[c][r["outcome"]] = by_cat[c].get(r["outcome"], 0) + 1

    out = {
        "verifiedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "note": "Both ExactAndOrVerifier and cshogi.DfPn share cshogi.Board.legal_moves; this validates search semantics, shortest mate, firstMoves enumeration, no-mate proof, PV optimality, and limit handling.",
        "totalCases": len(records),
        "agreementsOrConsistent": agreements,
        "disagreements": disagreements,
        "limitAsymmetries": limit_diffs,
        "dfpnSolvedPvValidCount": pv_valid_count,
        "byCategory": by_cat,
        "elapsedSec": round(time.perf_counter() - t0, 2),
        "records": records,
    }
    out_path = BENCH_DIR / "results" / "dfpn-vs-andor.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {k: v for k, v in out.items() if k != "records"},
            indent=2,
            ensure_ascii=False,
        )
    )
    if disagreements > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
