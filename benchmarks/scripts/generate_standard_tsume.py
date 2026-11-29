#!/usr/bin/env python3
"""
標準詰将棋データセット（fillDefenderHand: true / rules: "tsume" 基準）生成器（Phase 6-A Section 10）

既存の強制詰み中心データセット（development / evaluation / stress）とは独立に、
標準的な詰将棋の条件（玉方残り駒補完あり: fillDefenderHand=true、無駄合い除外: rules="tsume"）で
評価可能な問題群（standard-dev.json / standard-eval.json、計 200 問目標）を生成・機械検証する。

設計方針:
  - 100% 自作パラメトリック生成・ランダムミニチュア生成（ライセンス: MIT、無断転載なし）
  - 既存データセット（smoke / development / evaluation / stress）と正規化キーで完全非重複
  - `standard-dev` と `standard-eval` は **生成テンプレート単位で完全分離**（同一テンプレートの混入を防止）
  - `tsume` モードは `ExactAndOrVerifier(rules="tsume")` で検証し、ノード上限超過などで未確定の
    長手数問題は無理に検証済みとせず `status: "unverified"` として正直に記録する（`all-defenses` は
    `cshogi.DfPn` で厳密検証して併記）
  - また `smoke.json` に `ciExpectation`（厳格 CI 退行ゲート用）を付与する
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import sys
import time
from collections import Counter
from pathlib import Path
from typing import Any

import cshogi

SCRIPT_DIR = Path(__file__).resolve().parent
BENCH_DIR = SCRIPT_DIR.parent
sys.path.insert(0, str(BENCH_DIR / "reference"))
sys.path.insert(0, str(SCRIPT_DIR))

import engine_adapter as ea  # noqa: E402
import generate_datasets as gd  # noqa: E402


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()


# ---------------------------------------------------------------------------
# Template families (disjoint between standard-dev and standard-eval!)
# ---------------------------------------------------------------------------


def gen_dev_templates(rng: random.Random) -> list[tuple[str, str, list[str]]]:
    """standard-dev 専用テンプレート群（4種）"""
    cands: list[tuple[str, str, list[str]]] = []

    # Template D1: std-dev-corner-cage (端玉 1a/2a/1b + 囲い駒 + 近接攻め)
    for kf, kr in [(1, 0), (2, 0), (1, 1), (2, 1)]:
        for _ in range(450):
            pieces: dict[tuple[int, int], str] = {(kf, kr): "k"}
            # Tight cage around corner king so fillDefenderHand=true still mates cleanly!
            cage_sqs = [
                (kf + df, kr + dr)
                for df in (-1, 0, 1, 2)
                for dr in (-1, 0, 1, 2)
                if (df, dr) != (0, 0) and 1 <= kf + df <= 9 and 0 <= kr + dr <= 8
            ]
            rng.shuffle(cage_sqs)
            for sq in cage_sqs[: rng.randint(2, 4)]:
                pieces[sq] = rng.choice(["l", "p", "s", "g", "n"])
            for sq in cage_sqs[4 : 4 + rng.randint(2, 4)]:
                pieces[sq] = rng.choice(["G", "S", "N", "P", "+P", "+S", "+B", "+R"])
            hands: dict[str, int] = {}
            for _ in range(rng.randint(1, 3)):
                hp = rng.choice(["G", "S", "N", "L", "P", "B", "R"])
                hands[hp] = hands.get(hp, 0) + 1
            sfen = gd.make_sfen(pieces, "b", hands)
            if sfen:
                cands.append((sfen, "std-dev-corner-cage", ["standard-tsume"]))

    # Template D2: std-dev-mid-fortress (中段・中央玉 4b..6c + 金銀桂歩)
    for _ in range(550):
        kf = rng.choice([4, 5, 6])
        kr = rng.choice([0, 1, 2])
        pieces = {(kf, kr): "k"}
        for df, dr in [(-1, 0), (1, 0), (-1, 1), (1, 1), (0, -1)]:
            if 1 <= kf + df <= 9 and 0 <= kr + dr <= 8 and rng.random() < 0.65:
                pieces[(kf + df, kr + dr)] = rng.choice(["p", "l", "s", "g"])
        for _ in range(rng.randint(2, 4)):
            af = kf + rng.randint(-2, 2)
            ar = kr + rng.randint(0, 3)
            if (af, ar) not in pieces and 1 <= af <= 9 and 0 <= ar <= 8:
                pieces[(af, ar)] = rng.choice(["G", "S", "B", "R", "+P", "+B", "+R", "N"])
        hands = {}
        for _ in range(rng.randint(1, 3)):
            hp = rng.choice(["G", "S", "N", "B", "R"])
            hands[hp] = hands.get(hp, 0) + 1
        sfen = gd.make_sfen(pieces, "b", hands)
        if sfen:
            cands.append((sfen, "std-dev-mid-fortress", ["standard-tsume"]))

    # Template D3: std-dev-corridor-chase (1段目追い・fillDefenderHand=true でも近接王手で詰む長手数)
    for kf in (3, 4, 5, 6, 7):
        for hand_combo in (
            {"G": 1},
            {"G": 2},
            {"G": 1, "S": 1},
            {"G": 2, "S": 1},
            {"G": 3},
            {"G": 2, "N": 1},
            {"G": 1, "S": 2},
            {"G": 2, "P": 1},
            {"G": 3, "S": 1},
        ):
            for sup in ("+R", "+B"):
                for parity in (0, 1):
                    pieces = {(kf, 0): "k"}
                    if kf < 9:
                        pieces[(kf + 1, 0)] = "l"
                    for wf in range(1, min(9, kf + 2)):
                        pieces[(wf, 1)] = "P" if (wf % 2 == parity) else "p"
                    for rf in (max(1, kf - 1), kf, min(9, kf + 1)):
                        p2 = dict(pieces)
                        if (rf, 2) not in p2:
                            p2[(rf, 2)] = sup
                        sfen = gd.make_sfen(p2, "b", hand_combo)
                        if sfen:
                            cands.append((sfen, "std-dev-corridor-chase", ["standard-tsume", "corridor-chase"]))

    # Template D4: std-dev-white-and-dual (後手攻め・双玉の標準詰将棋)
    for _ in range(350):
        kf = rng.choice([1, 2, 3, 5])
        kr = rng.choice([0, 1])
        pieces = {(kf, kr): "k"}
        for df, dr in [(-1, 0), (1, 0), (0, 1), (-1, 1), (1, 1)]:
            if 1 <= kf + df <= 9 and 0 <= kr + dr <= 8 and rng.random() < 0.55:
                pieces[(kf + df, kr + dr)] = rng.choice(["l", "p", "s"])
        for _ in range(rng.randint(2, 3)):
            af = kf + rng.randint(-1, 2)
            ar = kr + rng.randint(1, 3)
            if (af, ar) not in pieces and 1 <= af <= 9 and 0 <= ar <= 8:
                pieces[(af, ar)] = rng.choice(["G", "S", "B", "+R", "+P"])
        is_dual = rng.random() < 0.5
        if is_dual:
            ak = (rng.randint(1, 9), rng.choice([6, 7, 8]))
            if ak not in pieces:
                pieces[ak] = "K"
        hands = {}
        for _ in range(rng.randint(1, 2)):
            hp = rng.choice(["G", "S", "B", "R", "N"])
            hands[hp] = hands.get(hp, 0) + 1
        sfen = gd.make_sfen(pieces, "b", hands)
        if sfen:
            if not is_dual and rng.random() < 0.5:
                sfen = gd.color_flip_sfen(sfen)
            cands.append((sfen, "std-dev-white-and-dual", ["standard-tsume"]))

    rng.shuffle(cands)
    return cands


def gen_eval_templates(rng: random.Random) -> list[tuple[str, str, list[str]]]:
    """standard-eval 専用テンプレート群（dev と完全分離した 4 種）"""
    cands: list[tuple[str, str, list[str]]] = []

    # Template E1: std-eval-edge-ladder (左辺/上辺 3a/7a/8a/9a 玉＋桂香銀金)
    for kf, kr in [(3, 0), (7, 0), (8, 0), (9, 0), (8, 1), (9, 1)]:
        for _ in range(350):
            pieces: dict[tuple[int, int], str] = {(kf, kr): "k"}
            near = [
                (kf + df, kr + dr)
                for df in (-2, -1, 0, 1, 2)
                for dr in (-1, 0, 1, 2)
                if (df, dr) != (0, 0) and 1 <= kf + df <= 9 and 0 <= kr + dr <= 8
            ]
            rng.shuffle(near)
            for sq in near[: rng.randint(2, 4)]:
                pieces[sq] = rng.choice(["l", "p", "n", "s", "g"])
            for sq in near[4 : 4 + rng.randint(2, 4)]:
                pieces[sq] = rng.choice(["G", "S", "N", "L", "+P", "+N", "+B", "+R"])
            hands: dict[str, int] = {}
            for _ in range(rng.randint(1, 3)):
                hp = rng.choice(["G", "S", "N", "L", "B", "R"])
                hands[hp] = hands.get(hp, 0) + 1
            sfen = gd.make_sfen(pieces, "b", hands)
            if sfen:
                cands.append((sfen, "std-eval-edge-ladder", ["standard-tsume"]))

    # Template E2: std-eval-back-rank-net (玉頭・肩の包み網 + 飛角龍馬)
    for _ in range(600):
        kf = rng.choice([2, 3, 4, 5, 6, 7])
        kr = 0
        pieces = {(kf, kr): "k"}
        if kf > 1:
            pieces[(kf - 1, 0)] = rng.choice(["l", "p", "n"])
        if kf < 9 and rng.random() < 0.7:
            pieces[(kf + 1, 0)] = rng.choice(["l", "p", "s"])
        for df in (-1, 0, 1):
            if 1 <= kf + df <= 9 and rng.random() < 0.5:
                pieces[(kf + df, 2)] = rng.choice(["G", "S", "P", "+P", "B", "+R"])
        if rng.random() < 0.6:
            af = max(1, min(9, kf + rng.choice([-2, -1, 1, 2])))
            if (af, 3) not in pieces:
                pieces[(af, 3)] = rng.choice(["B", "R", "+B", "+R", "N", "S"])
        hands = {}
        for _ in range(rng.randint(1, 3)):
            hp = rng.choice(["G", "S", "N", "L", "P", "B", "R"])
            hands[hp] = hands.get(hp, 0) + 1
        sfen = gd.make_sfen(pieces, "b", hands)
        if sfen:
            cands.append((sfen, "std-eval-back-rank-net", ["standard-tsume"]))

    # Template E3: std-eval-elevator-long (1筋・9筋縦追い・長手数標準詰将棋)
    for kf in (1, 9):
        inward = 2 if kf == 1 else 8
        inward2 = 3 if kf == 1 else 7
        for kr in (0, 1, 2, 3):
            for hand_combo in (
                {"G": 1},
                {"G": 2},
                {"G": 1, "S": 1},
                {"G": 2, "S": 1},
                {"G": 3},
                {"G": 2, "N": 1},
                {"G": 2, "L": 1},
                {"S": 2, "G": 1},
                {"G": 1, "B": 1},
                {"G": 1, "R": 1},
            ):
                for sup in ("+R", "+B", "G"):
                    pieces = {(kf, kr): "k"}
                    for rr in range(max(0, kr - 1), min(8, kr + 5)):
                        pieces[(inward, rr)] = "p" if rr % 2 == 0 else "P"
                    if kr + 4 <= 8:
                        pieces[(kf, kr + 4)] = "L"
                    if (inward2, min(8, kr + 1)) not in pieces:
                        pieces[(inward2, min(8, kr + 1))] = sup
                    if (inward2, min(8, kr + 2)) not in pieces:
                        pieces[(inward2, min(8, kr + 2))] = "G" if sup != "G" else "+R"
                    sfen = gd.make_sfen(pieces, "b", hand_combo)
                    if sfen:
                        cands.append((sfen, "std-eval-elevator-long", ["standard-tsume", "elevator-chase"]))

    # Template E4: std-eval-interpose-motif (遠距離王手＋支援駒＋合駒/無駄合い含む)
    for kf in (2, 3, 5, 7):
        for dist in (2, 3, 4):
            for supp in ("B", "+B", "G", "S", "+P"):
                for hand_combo in ({}, {"G": 1}, {"S": 1}, {"G": 1, "S": 1}, {"G": 2}, {"N": 1, "G": 1}):
                    pieces = {(kf, 0): "k"}
                    if kf > 1:
                        pieces[(kf - 1, 0)] = "l"
                        pieces[(kf - 1, 1)] = "p"
                    if kf < 9:
                        pieces[(kf + 1, 0)] = "l"
                        pieces[(kf + 1, 1)] = "p"
                    # Guard square (kf, 1) via support piece
                    if supp in ("B", "+B") and kf - 2 >= 1:
                        pieces[(kf - 2, 3)] = supp
                    elif supp in ("G", "S", "+P"):
                        pieces[(kf, 2)] = supp
                    if dist + 1 <= 8 and kf > 1:
                        pieces[(kf - 1, dist + 1)] = "R"
                    sfen = gd.make_sfen(pieces, "b", hand_combo)
                    if sfen:
                        cands.append((sfen, "std-eval-interpose-motif", ["standard-tsume", "interposition"]))

    # Also add vertical-wall multi-sacrifice long mates for eval (7..15 moves)
    for kf in (4, 5, 6, 7):
        for hand_combo in ({"G": 2, "S": 1}, {"G": 3}, {"G": 2, "N": 1}, {"G": 2, "L": 1}, {"G": 3, "S": 1}):
            for sup1, sup2 in (("+B", "+R"), ("G", "+R"), ("+S", "+R")):
                pieces = {(kf, 0): "k", (1, 0): "l"}
                for f in range(2, kf + 1):
                    pieces[(f, 1)] = "p" if f % 2 == 0 else "s"
                pieces[(kf, 2)] = sup1
                pieces[(max(1, kf - 2), 3)] = sup2
                sfen = gd.make_sfen(pieces, "b", hand_combo)
                if sfen:
                    cands.append((sfen, "std-eval-elevator-long", ["standard-tsume", "multi-sacrifice"]))

    rng.shuffle(cands)
    return cands


def harvest_split(
    split_name: str,
    prefix: str,
    candidates: list[tuple[str, str, list[str]]],
    quotas: dict[str, int],
    seen_keys: set[str],
    seed: int,
) -> list[dict[str, Any]]:
    buckets: dict[str, list[dict[str, Any]]] = {k: [] for k in quotas}

    def all_full() -> bool:
        return all(len(buckets[k]) >= cap for k, cap in quotas.items())

    for sfen, template, btags in candidates:
        if all_full():
            break
        ck = gd.canonical_key(sfen, True)
        if ck in seen_keys:
            continue

        # Fast DfPn probe with fillDefenderHand=True
        eff = ea.fill_defender_hand_sfen(sfen)
        eb = cshogi.Board(eff)
        if not ea.safe_is_ok(eb):
            continue
        dp = cshogi.DfPn()
        dp.set_max_depth(19)
        dp.set_max_search_node(35_000)
        dp.search(eb)
        if dp.result != dp.MATE:
            continue

        # Full all-defenses verification
        ad_ver = ea.verify_tsume_position(
            sfen=sfen,
            rules="all-defenses",
            fill_defender_hand=True,
            max_depth=19,
            max_nodes=120_000,
        )
        if ad_ver.get("status") != "solved":
            continue
        ad_meta = ad_ver.get("verification", {})
        if not (ad_meta.get("shortestVerified") and ad_meta.get("firstMovesVerified")):
            continue
        ad_m = ad_ver.get("mateIn")
        if not isinstance(ad_m, int) or ad_m % 2 != 1 or ad_m <= 0:
            continue

        # Fast check: skip before expensive tsume ExactAndOr if all-defenses bucket is already full
        ad_bk = "11+" if ad_m >= 11 else str(ad_m)
        if ad_bk in buckets and len(buckets[ad_bk]) >= quotas[ad_bk]:
            # Only still interesting if a shorter tsume bucket needs items AND ad_m <= 5
            if ad_m > 5 or all(len(buckets[k]) >= quotas[k] for k in ("1", "3", "5")):
                continue

        # Check tsume mode with ExactAndOrVerifier (exact useless-interposition rules!)
        ts_depth = min(ad_m, 7)
        ts_budget = 15_000 if ad_m <= 5 else 8_000
        ts_ver = ea.verify_tsume_position(
            sfen=sfen,
            rules="tsume",
            fill_defender_hand=True,
            max_depth=ts_depth,
            max_nodes=ts_budget,
        )

        # Primary mate bucket is tsume mateIn if proven, else all-defenses mateIn
        if ts_ver.get("status") == "solved" and ts_ver.get("verification", {}).get("shortestVerified"):
            primary_m = ts_ver["mateIn"]
            ts_outcome = gd._to_rule_expected(ts_ver)
            ts_outcome["fillDefenderHand"] = True
            ts_outcome["effectiveSfen"] = eff
        else:
            primary_m = ad_m
            # Honestly mark tsume as unverified when ExactAndOrVerifier hit budget!
            ts_outcome = {
                "status": "unverified",
                "fillDefenderHand": True,
                "effectiveSfen": eff,
                "verification": {
                    "engine": "cshogi+exact-and-or",
                    "version": ad_meta["version"],
                    "method": "exact-and-or",
                    "forcedMateProven": False,
                    "shortestVerified": False,
                    "firstMovesVerified": False,
                    "noMateProven": False,
                    "note": f"tsume ExactAndOrVerifier did not complete within {ts_budget} nodes (status={ts_ver.get('status')}); all-defenses verified mateIn={ad_m}",
                },
            }

        bk = "11+" if primary_m >= 11 else str(primary_m)
        if bk not in buckets or len(buckets[bk]) >= quotas[bk]:
            continue

        # Validate representative solution
        ad_sol = ad_ver.get("solution") or []
        val_ad = ea.validate_solver_answer(
            sfen,
            {"status": "solved", "mateIn": ad_m, "solution": ad_sol, "firstMoves": ad_ver.get("firstMoves", [])},
            fill_defender_hand=True,
            rules="all-defenses",
            check_optimality=(ad_m <= 7),
        )
        if not val_ad.get("valid"):
            continue

        ad_outcome = gd._to_rule_expected(ad_ver)
        ad_outcome["fillDefenderHand"] = True
        ad_outcome["effectiveSfen"] = eff

        tags, feats = gd.extract_features_and_tags(
            sfen,
            True,
            ad_ver,
            btags,
            ts_ver if ts_ver.get("status") == "solved" else None,
        )

        seen_keys.add(ck)
        buckets[bk].append(
            {
                "mateInPrimary": primary_m,
                "sfen": sfen,
                "template": template,
                "tags": tags,
                "features": feats,
                "adOutcome": ad_outcome,
                "tsOutcome": ts_outcome,
            }
        )

    records: list[dict[str, Any]] = []
    for bk in ("1", "3", "5", "7", "9", "11+"):
        for idx, item in enumerate(buckets[bk], start=1):
            m = item["mateInPrimary"]
            pid = f"{prefix}-m{m}-{idx:03d}"
            records.append(
                {
                    "id": pid,
                    "title": f"標準詰将棋 {m}手詰 ({item['template']})",
                    "sfen": item["sfen"],
                    "tags": item["tags"],
                    "fillDefenderHand": True,
                    "template": item["template"],
                    "source": {
                        "name": item["template"],
                        "license": "MIT",
                        "generatorSeed": seed,
                    },
                    "expected": {
                        "tsume": item["tsOutcome"],
                        "all-defenses": item["adOutcome"],
                    },
                    "features": item["features"],
                }
            )
    return records


def add_ci_expectations_to_smoke(datasets_dir: Path) -> dict[str, Any]:
    """smoke.json の各問題に厳格 CI 用 ciExpectation および明示的 fillDefenderHand を付与する。"""
    smoke_path = datasets_dir / "smoke.json"
    smoke = json.loads(smoke_path.read_text(encoding="utf-8"))
    for p in smoke:
        fill = p.get("fillDefenderHand", True)
        eff = ea.fill_defender_hand_sfen(p["sfen"]) if fill else p["sfen"]
        for mode in ("all-defenses", "tsume"):
            if mode in p.get("expected", {}):
                p["expected"][mode]["fillDefenderHand"] = fill
                p["expected"][mode]["effectiveSfen"] = eff
        if p["id"] == "smoke-m7-corridor-gold":
            p["ciExpectation"] = {
                "all-defenses": {
                    "allowedCategories": ["correct", "node-limit"],
                    "note": "7-move wide corridor; node-limit at default maxNodes=500 is expected baseline, improving to correct is allowed",
                },
                "tsume": {
                    "allowedCategories": ["correct", "node-limit"],
                    "note": "7-move wide corridor; node-limit at default maxNodes=500 is expected baseline, improving to correct is allowed",
                },
            }
        else:
            p["ciExpectation"] = {
                "all-defenses": {"allowedCategories": ["correct"]},
                "tsume": {"allowedCategories": ["correct"]},
            }
    smoke_path.write_text(json.dumps(smoke, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {
        "file": "smoke.json",
        "count": len(smoke),
        "sha256": sha256_file(smoke_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate standard tsume benchmark datasets (fillDefenderHand=true)")
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--out-dir", default=str(BENCH_DIR / "datasets"))
    args = parser.parse_args()

    t0 = time.perf_counter()
    rng = random.Random(args.seed)
    out_dir = Path(args.out_dir)

    # 1. Load existing canonical keys so standard datasets have ZERO overlap with existing datasets!
    seen_keys: set[str] = set()
    for existing_name in ("smoke.json", "development.json", "evaluation.json", "stress.json"):
        ep = out_dir / existing_name
        if ep.exists():
            for p in json.loads(ep.read_text(encoding="utf-8")):
                seen_keys.add(gd.canonical_key(p["sfen"], p.get("fillDefenderHand", True)))
                seen_keys.add(gd.canonical_key(p["sfen"], True))

    # 2. Update smoke.json with ciExpectation & explicit fillDefenderHand/effectiveSfen
    smoke_meta_patch = add_ci_expectations_to_smoke(out_dir)

    # 3. Target quotas: 100 dev + 100 eval = 200 standard tsume problems (30/50/50/30/20/20)
    half_quotas = {"1": 15, "3": 25, "5": 25, "7": 15, "9": 10, "11+": 10}

    dev_cands = gen_dev_templates(rng)
    print(f"[std-gen] Scanning {len(dev_cands)} standard-dev candidates...", file=sys.stderr)
    std_dev = harvest_split("standard-dev", "std-dev", dev_cands, half_quotas, seen_keys, args.seed)

    eval_cands = gen_eval_templates(rng)
    print(f"[std-gen] Scanning {len(eval_cands)} standard-eval candidates...", file=sys.stderr)
    std_eval = harvest_split("standard-eval", "std-eval", eval_cands, half_quotas, seen_keys, args.seed)

    # 4. Write standard-dev.json & standard-eval.json and update manifest.json
    def summarize_split(fpath: Path, recs: list[dict[str, Any]]) -> dict[str, Any]:
        fpath.write_text(json.dumps(recs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        mate_dist: Counter[str] = Counter()
        tag_dist: Counter[str] = Counter()
        ts_ver_cnt = 0
        for r in recs:
            ts = r["expected"]["tsume"]
            ad = r["expected"]["all-defenses"]
            if ts["status"] == "solved" and ts["verification"]["shortestVerified"]:
                ts_ver_cnt += 1
                m = ts["mateIn"]
            else:
                m = ad["mateIn"]
            mate_dist[str(m)] += 1
            for t in r["tags"]:
                tag_dist[t] += 1
        return {
            "file": fpath.name,
            "count": len(recs),
            "sha256": sha256_file(fpath),
            "tsumeVerifiedCount": ts_ver_cnt,
            "tsumeUnverifiedCount": len(recs) - ts_ver_cnt,
            "byMateIn": dict(sorted(mate_dist.items(), key=lambda kv: int(kv[0]))),
            "topTags": dict(tag_dist.most_common(20)),
        }

    dev_meta = summarize_split(out_dir / "standard-dev.json", std_dev)
    eval_meta = summarize_split(out_dir / "standard-eval.json", std_eval)

    manifest_path = out_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["version"] = "1.1.0"
    manifest["splits"]["smoke"]["sha256"] = smoke_meta_patch["sha256"]
    manifest["splits"]["standard-dev"] = dev_meta
    manifest["splits"]["standard-eval"] = eval_meta
    manifest["totalProblems"] = sum(
        manifest["splits"][s]["count"]
        for s in ("smoke", "development", "evaluation", "stress", "standard-dev", "standard-eval")
        if s in manifest["splits"]
    )
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        json.dumps(
            {
                "standardDev": {k: dev_meta[k] for k in ("count", "tsumeVerifiedCount", "tsumeUnverifiedCount", "byMateIn")},
                "standardEval": {k: eval_meta[k] for k in ("count", "tsumeVerifiedCount", "tsumeUnverifiedCount", "byMateIn")},
                "totalProblemsAllSplits": manifest["totalProblems"],
                "elapsedSec": round(time.perf_counter() - t0, 2),
            },
            indent=2,
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
