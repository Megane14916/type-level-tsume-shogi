#!/usr/bin/env python3
"""
検証済み詰将棋ベンチマークデータセット生成器（Phase 6-A）

すべて自作のパラメトリック生成・ランダムミニチュア生成・リポジトリ内既存問題から構成し、
外部将棋エンジン（cshogi 1.3.3）で以下を機械検証した問題のみを収録する:
  - 盤面・持ち駒・手番・玉数・二歩・行き所のない駒の妥当性（SFEN 検証）
  - 玉方残り駒補完（fillDefenderHand: true / false）後の厳密な最短詰み手数（shortestVerified）
  - 最短詰み初手集合（firstMovesVerified）
  - 詰み手順全手の合法性・連続王手・最終局面詰み検証
  - `all-defenses` と `tsume`（無駄合い除外）の差分検証
  - 左右反転・先後反転を含む正規化キーによる重複排除および development / evaluation の完全分離
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import os
import random
import sys
import time
from collections import Counter
from pathlib import Path
from typing import Any

import cshogi

SCRIPT_DIR = Path(__file__).resolve().parent
BENCH_DIR = SCRIPT_DIR.parent
REPO_ROOT = BENCH_DIR.parent
sys.path.insert(0, str(BENCH_DIR / "reference"))

import engine_adapter as ea  # noqa: E402


# ---------------------------------------------------------------------------
# Canonicalization (for exact / LR-mirror / color-flip deduplication)
# ---------------------------------------------------------------------------


def parse_board_grid(sfen: str) -> tuple[list[list[str | None]], str, dict[str, int]]:
    parts = sfen.split()
    rows = parts[0].split("/")
    grid: list[list[str | None]] = [[None] * 9 for _ in range(9)]
    for r, row in enumerate(rows):
        c = 0
        i = 0
        while i < len(row):
            ch = row[i]
            if ch.isdigit():
                c += int(ch)
                i += 1
            elif ch == "+":
                grid[r][c] = "+" + row[i + 1]
                c += 1
                i += 2
            else:
                grid[r][c] = ch
                c += 1
                i += 1
    turn = parts[1]
    hand_str = parts[2]
    hands: dict[str, int] = {}
    if hand_str != "-":
        num = ""
        for ch in hand_str:
            if ch.isdigit():
                num += ch
            else:
                hands[ch] = hands.get(ch, 0) + (int(num) if num else 1)
                num = ""
    return grid, turn, hands


def grid_to_sfen(grid: list[list[str | None]], turn: str, hands: dict[str, int]) -> str:
    rows: list[str] = []
    for r in range(9):
        empty = 0
        s = ""
        for c in range(9):
            p = grid[r][c]
            if p is None:
                empty += 1
            else:
                if empty:
                    s += str(empty)
                    empty = 0
                s += p
        if empty:
            s += str(empty)
        rows.append(s)
    order = ["R", "B", "G", "S", "N", "L", "P", "r", "b", "g", "s", "n", "l", "p"]
    hp = []
    for k in order:
        cnt = hands.get(k, 0)
        if cnt == 1:
            hp.append(k)
        elif cnt > 1:
            hp.append(f"{cnt}{k}")
    hand_part = "".join(hp) if hp else "-"
    return f"{'/'.join(rows)} {turn} {hand_part}"


def flip_piece_color(p: str | None) -> str | None:
    if p is None:
        return None
    if p.startswith("+"):
        return "+" + (p[1].lower() if p[1].isupper() else p[1].upper())
    return p.lower() if p.isupper() else p.upper()


def canonical_key(sfen: str, fill_defender_hand: bool) -> str:
    """左右反転・先後反転（180度回転＋駒色反転）に対して不変な正規化キーを返す。"""
    eff = ea.fill_defender_hand_sfen(sfen) if fill_defender_hand else sfen
    grid, turn, hands = parse_board_grid(eff)

    variants: list[str] = []
    for flip_color in (False, True):
        for mirror_lr in (False, True):
            g2: list[list[str | None]] = [[None] * 9 for _ in range(9)]
            for r in range(9):
                for c in range(9):
                    p = grid[r][c]
                    nr = 8 - r if flip_color else r
                    nc = 8 - c if flip_color else c
                    if mirror_lr:
                        nc = 8 - nc
                    g2[nr][nc] = flip_piece_color(p) if flip_color else p
            t2 = ("w" if turn == "b" else "b") if flip_color else turn
            h2: dict[str, int] = {}
            for k, v in hands.items():
                nk = (k.lower() if k.isupper() else k.upper()) if flip_color else k
                h2[nk] = v
            variants.append(grid_to_sfen(g2, t2, h2))
    return min(variants)


def color_flip_sfen(sfen: str) -> str:
    """先手攻め SFEN を後手攻め SFEN に 180度回転＋駒色反転する。"""
    grid, turn, hands = parse_board_grid(sfen)
    g2: list[list[str | None]] = [[None] * 9 for _ in range(9)]
    for r in range(9):
        for c in range(9):
            g2[8 - r][8 - c] = flip_piece_color(grid[r][c])
    t2 = "w" if turn == "b" else "b"
    h2: dict[str, int] = {}
    for k, v in hands.items():
        nk = k.lower() if k.isupper() else k.upper()
        h2[nk] = v
    return grid_to_sfen(g2, t2, h2) + " 1"


# ---------------------------------------------------------------------------
# Board builder helpers
# ---------------------------------------------------------------------------


def make_sfen(
    pieces: dict[tuple[int, int], str],
    turn: str = "b",
    hands: dict[str, int] | None = None,
) -> str | None:
    """
    pieces: {(file 1..9, rank_idx 0..8): sfen_piece}
      Note: file 9 is col 0, file 1 is col 8.
    """
    grid: list[list[str | None]] = [[None] * 9 for _ in range(9)]
    counts = Counter()
    b_pawn_files: set[int] = set()
    w_pawn_files: set[int] = set()

    for (f, r), p in pieces.items():
        if not (1 <= f <= 9 and 0 <= r <= 8):
            return None
        col = 9 - f
        if grid[r][col] is not None:
            return None
        # Check immobile pieces
        if p == "P" and r == 0:
            return None
        if p == "L" and r == 0:
            return None
        if p == "N" and r <= 1:
            return None
        if p == "p" and r == 8:
            return None
        if p == "l" and r == 8:
            return None
        if p == "n" and r >= 7:
            return None
        # Check Nifu
        if p == "P":
            if f in b_pawn_files:
                return None
            b_pawn_files.add(f)
        if p == "p":
            if f in w_pawn_files:
                return None
            w_pawn_files.add(f)

        base = p[-1].upper()
        counts[base] += 1
        grid[r][col] = p

    h = dict(hands or {})
    for k, v in h.items():
        if v <= 0:
            continue
        counts[k.upper()] += v

    for base, limit in ea.PIECE_LIMITS.items():
        if counts[base] > limit:
            return None

    sfen = grid_to_sfen(grid, turn, h) + " 1"
    board = cshogi.Board(sfen)
    if not ea.safe_is_ok(board):
        return None
    # Initial position must not already have defender in check
    attacker = board.turn
    defender = 1 - attacker
    if ea.checking_squares(board, defender):
        return None
    return sfen


# ---------------------------------------------------------------------------
# Automatic structural tagger & feature extractor
# ---------------------------------------------------------------------------


def extract_features_and_tags(
    sfen: str,
    fill_defender_hand: bool,
    ver: dict[str, Any],
    base_tags: list[str],
    tsume_ver: dict[str, Any] | None = None,
) -> tuple[list[str], dict[str, Any]]:
    eff_sfen = ea.fill_defender_hand_sfen(sfen) if fill_defender_hand else sfen
    board = cshogi.Board(eff_sfen)
    tags = set(base_tags)

    attacker = board.turn
    defender = 1 - attacker
    if attacker == cshogi.WHITE:
        tags.add("white-attacker")

    # King count -> single-king vs dual-king
    atk_king_sq = ea.find_king_sq(board, attacker)
    if atk_king_sq is not None:
        tags.add("dual-king")
    else:
        tags.add("single-king")

    # Checking moves at root
    root_checks = ea.get_checking_moves_usi(board)
    legal_root = ea.get_legal_moves_usi(board)

    # Check if drop-pawn-mate exists among pseudo drops (i.e. attacker holds pawn and can drop in front of king)
    # Count pieces on board and hand
    pieces_on_board = sum(1 for sq in range(81) if board.piece(sq) != cshogi.NONE)
    atk_hand_total = sum(board.pieces_in_hand[attacker])
    if pieces_on_board >= 10:
        tags.add("extra-pieces")

    # Major pieces involved (R, B, +R, +B in attacker's board pieces or hand)
    has_major = (
        board.pieces_in_hand[attacker][cshogi.HBISHOP] > 0
        or board.pieces_in_hand[attacker][cshogi.HROOK] > 0
    )
    if not has_major:
        for sq in range(81):
            p = board.piece(sq)
            if p != cshogi.NONE and cshogi.piece_to_piece_type(p) in (
                cshogi.BISHOP,
                cshogi.ROOK,
                cshogi.PROM_BISHOP,
                cshogi.PROM_ROOK,
            ):
                if (attacker == cshogi.BLACK and p < 16) or (
                    attacker == cshogi.WHITE and p >= 16
                ):
                    has_major = True
                    break
    if has_major:
        tags.add("major-piece")

    # Root attack branching
    if len(root_checks) >= 8:
        tags.add("high-attack-branching")

    # Analyze PV & first defense branching
    status = ver.get("status")
    pv: list[str] = ver.get("solution") or []
    first_moves: list[str] = ver.get("firstMoves") or []
    if len(first_moves) >= 2:
        tags.add("multiple-first-moves")

    max_def_branch = 0
    has_interposition = False
    has_move_interposition = False
    has_distant_interposition = False
    has_double_check = False
    has_discovered_check = False
    has_promo_choice = False
    has_counter_check = False

    b = board.copy()
    for idx, usi in enumerate(pv):
        try:
            mv = b.move_from_usi(usi)
        except Exception:
            break
        if idx % 2 == 0:
            # Attacker move
            if not cshogi.move_is_drop(mv):
                # Check if both promo and non-promo are legal
                base_u = usi[:-1] if usi.endswith("+") else usi
                alt_u = base_u if usi.endswith("+") else base_u + "+"
                if alt_u in set(ea.get_legal_moves_usi(b)):
                    has_promo_choice = True
            from_sq = None if cshogi.move_is_drop(mv) else cshogi.move_from(mv)
            to_sq = cshogi.move_to(mv)
            b.push(mv)
            checkers = ea.checking_squares(b, defender)
            if len(checkers) >= 2:
                has_double_check = True
            if from_sq is not None and any(csq != to_sq for csq in checkers):
                has_discovered_check = True

            # Inspect defender's legal replies after this check
            def_legals = list(b.legal_moves)
            if len(def_legals) > max_def_branch:
                max_def_branch = len(def_legals)

            # Check for interposition options & counter-checks
            dk_sq = ea.find_king_sq(b, defender)
            if dk_sq is not None and len(checkers) == 1:
                bet = set(ea.squares_between(checkers[0], dk_sq) or [])
                if bet:
                    for dm in def_legals:
                        dto = cshogi.move_to(dm)
                        if dto in bet:
                            has_interposition = True
                            if not cshogi.move_is_drop(dm):
                                has_move_interposition = True
                            if len(bet) >= 2:
                                has_distant_interposition = True
            if atk_king_sq is not None:
                for dm in def_legals:
                    b.push(dm)
                    if b.is_check():
                        has_counter_check = True
                    b.pop()
        else:
            b.push(mv)

    if max_def_branch >= 6:
        tags.add("high-defense-branching")
    if has_interposition:
        tags.add("interposition")
    if has_move_interposition:
        tags.add("move-interposition")
    if has_distant_interposition:
        tags.add("distant-interposition")
    if has_double_check:
        tags.add("double-check")
    if has_discovered_check:
        tags.add("discovered-check")
    if has_promo_choice:
        tags.add("promotion-choice")
    if has_counter_check:
        tags.add("counter-check")

    mate_in = ver.get("mateIn")
    if status == "solved" and isinstance(mate_in, int):
        if len(first_moves) == 1 and max_def_branch <= 2:
            tags.add("single-line")
        if mate_in >= 9 and max_def_branch <= 2 and len(root_checks) <= 6:
            tags.add("long-narrow")
        if mate_in <= 5 and (len(root_checks) >= 7 or max_def_branch >= 6):
            tags.add("short-wide")

    if tsume_ver is not None and ver.get("status") == "solved" and tsume_ver.get("status") == "solved":
        if tsume_ver.get("mateIn") != ver.get("mateIn"):
            tags.add("useless-interposition")

    if status == "no-mate":
        tags.add("no-mate")

    features = {
        "piecesOnBoard": pieces_on_board,
        "attackerHandCount": atk_hand_total,
        "rootCheckingMoves": len(root_checks),
        "rootLegalMoves": len(legal_root),
        "maxDefenseBranchingOnPv": max_def_branch,
    }
    return sorted(tags), features


# ---------------------------------------------------------------------------
# Parametric Problem Generators (1..21+ moves & No-Mate)
# ---------------------------------------------------------------------------


def build_smoke_candidates() -> list[dict[str, Any]]:
    """CI/スモーク用の厳選問題群（1/3/5手詰・不詰・無駄合い差・双玉・後手攻め・打ち歩詰め回避・逆王手）。"""
    return [
        # 1-move mates
        {
            "id": "smoke-m1-head-gold",
            "title": "1手詰: 頭金（基本）",
            "sfen": "4k4/9/4G4/9/9/9/9/9/9 b G 1",
            "fillDefenderHand": True,
            "source": "repo-example",
            "tags": ["smoke", "single-king"],
        },
        {
            "id": "smoke-m1-double-check",
            "title": "1手詰: 両王手",
            "sfen": "3lkl3/9/4S4/9/4R4/9/9/9/9 b - 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke", "double-check", "discovered-check"],
        },
        {
            "id": "smoke-m1-drop-pawn-avoid",
            "title": "1手詰: 打ち歩詰め回避（金打ち正解）",
            "sfen": "3lkl3/9/4GB3/9/9/9/9/9/9 b PG 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke", "drop-pawn-mate-avoidance"],
        },
        {
            "id": "smoke-m1-white-attacker",
            "title": "1手詰: 後手攻め（頭金）",
            "sfen": "9/9/9/9/9/9/4g4/9/4K4 w g 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke", "white-attacker"],
        },
        # 1-move mates (incl. multi-first, dual-king, corner)
        {
            "id": "smoke-m1-multi-first",
            "title": "1手詰: 最短複数初手＋駒余り (examples/advanced)",
            "sfen": "3lkl3/9/5B3/9/9/9/9/9/9 b RGP 1",
            "fillDefenderHand": True,
            "source": "repo-example",
            "tags": ["smoke", "multiple-first-moves"],
        },
        {
            "id": "smoke-m1-dual-king",
            "title": "1手詰: 双玉局面",
            "sfen": "7kl/6p2/6G2/9/8R/9/9/9/7K1 b G 1",
            "fillDefenderHand": False,
            "source": "self-generated",
            "tags": ["smoke", "dual-king"],
        },
        {
            "id": "smoke-m1-corner-rook",
            "title": "1手詰: 端玉の飛金詰み",
            "sfen": "7kl/7p1/8G/7R1/9/9/9/9/9 b G 1",
            "fillDefenderHand": False,
            "source": "self-generated",
            "tags": ["smoke"],
        },
        # 3-move mates
        {
            "id": "smoke-m3-example",
            "title": "3手詰: examples/mate-in-3",
            "sfen": "9/7pp/6p1k/6l2/7P1/7GP/9/9/9 b S 1",
            "fillDefenderHand": True,
            "source": "repo-example",
            "tags": ["smoke"],
        },
        {
            "id": "smoke-m3-white-attacker",
            "title": "3手詰: 後手攻め (examples/mate-in-3 先後反転)",
            "sfen": "9/9/9/pg7/1p7/2L6/K1P6/PP7/9 w s 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke", "white-attacker"],
        },
        # 5-move & 7-move mates
        {
            "id": "smoke-m5-example",
            "title": "5手詰: examples/mate-in-5（玉方最長応手選択）",
            "sfen": "7lp/7p1/6p1k/6l2/6l2/6N2/6GGP/9/9 b 2S 1",
            "fillDefenderHand": True,
            "source": "repo-example",
            "tags": ["smoke"],
        },
        {
            "id": "smoke-m7-corridor-gold",
            "title": "7手詰: 1段目龍追い（広分岐）",
            "sfen": "5k2l/5ppp1/5+R3/9/9/9/9/9/9 b 2G 1",
            "fillDefenderHand": False,
            "source": "self-generated",
            "tags": ["smoke", "major-piece"],
        },
        # Interposition / useless-interposition (verified rules diff: all-defenses vs tsume)
        {
            "id": "smoke-interpose-useless",
            "title": "無駄合い判定（all-defenses=3手 / tsume=1手）",
            "sfen": "3lkl3/3p1p3/9/6B2/5R3/9/9/9/9 b p 1",
            "fillDefenderHand": False,
            "source": "self-generated",
            "tags": ["smoke", "interposition", "useless-interposition"],
            "checkTsumeMode": True,
        },
        {
            "id": "smoke-interpose-distant",
            "title": "遠距離連続無駄合い（all-defenses=5手 / tsume=1手）",
            "sfen": "3lkl3/3p1p3/9/6B2/9/5R3/9/9/9 b 2p 1",
            "fillDefenderHand": False,
            "source": "self-generated",
            "tags": ["smoke", "interposition", "distant-interposition", "useless-interposition"],
            "checkTsumeMode": True,
        },
        # Proven no-mate cases
        {
            "id": "smoke-nomate-uchifuzume",
            "title": "不詰: 打ち歩詰め禁則により不詰",
            "sfen": "3lkl3/9/4G4/9/9/9/9/9/9 b P 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke", "drop-pawn-mate-avoidance"],
        },
        {
            "id": "smoke-nomate-escape",
            "title": "不詰: 逃げ道あり",
            "sfen": "4k4/9/9/9/9/9/9/9/9 b G 1",
            "fillDefenderHand": True,
            "source": "self-generated",
            "tags": ["smoke"],
        },
        {
            "id": "smoke-nomate-no-check",
            "title": "不詰: 王手なし (examples/advanced)",
            "sfen": "4k4/9/9/9/9/9/9/9/4P4 b - 1",
            "fillDefenderHand": True,
            "source": "repo-example",
            "tags": ["smoke"],
        },
    ]


def generate_corridor_long_mates(rng: random.Random) -> list[tuple[str, bool, list[str], str]]:
    """
    7手〜21手以上の長手数詰将棋（階段追い・1段目追い・飛角龍馬リレー・連続捨て駒）を
    パラメトリックに生成する。すべて後から cshogi.DfPn で厳密検証する。
    """
    candidates: list[tuple[str, bool, list[str], str]] = []

    # Pattern 1: Rank-a corridor chase with Dragon/Rook + Golds/Silvers/Knights
    # King starts at file f (4..9) on rank 0, blocked on rank 1 by pawns/golds/silvers
    # Pushed toward file 1 where corner lance/pawn blocks escape.
    for start_f in range(3, 10):
        for hand_combo in [
            {"G": 1},
            {"G": 2},
            {"G": 1, "S": 1},
            {"G": 2, "S": 1},
            {"G": 3},
            {"S": 2, "G": 1},
            {"G": 1, "N": 1},
            {"R": 1, "G": 1},
            {"B": 1, "G": 1},
            {"G": 2, "P": 1},
            {"G": 1, "L": 1},
            {"G": 2, "L": 1},
            {"S": 1, "G": 1, "N": 1},
        ]:
            # Wall on rank 1 blocking escape downward across files 1..start_f+1
            for wall_type in ("pawns", "mixed-b", "gap-l", "double-wall"):
                for helper_kind in ("+R", "+B", "R", "G"):
                    pieces: dict[tuple[int, int], str] = {(start_f, 0): "k"}
                    if start_f < 9:
                        pieces[(start_f + 1, 0)] = "l"
                    if wall_type == "pawns":
                        for wf in range(1, min(9, start_f + 2)):
                            if wf != start_f - 1 or start_f <= 3:
                                pieces[(wf, 1)] = "p"
                    elif wall_type == "mixed-b":
                        for wf in range(1, min(9, start_f + 2)):
                            pieces[(wf, 1)] = "P" if wf % 2 == 1 else "p"
                    elif wall_type == "gap-l":
                        for wf in range(1, min(9, start_f + 2)):
                            pieces[(wf, 1)] = "p"
                        pieces[(1, 0)] = "l"
                    else:
                        for wf in range(1, min(9, start_f + 2)):
                            pieces[(wf, 2)] = "P" if wf % 2 == 0 else "p"
                        if start_f >= 2:
                            pieces[(1, 1)] = "l"

                    # Place helper attacker piece on rank 2 or 3
                    if helper_kind == "+R":
                        pieces[(max(1, start_f - 1), 2)] = "+R"
                    elif helper_kind == "+B":
                        pieces[(max(1, start_f - 1), 2)] = "+B"
                        pieces[(1, 2)] = "G" if (1, 2) not in pieces else pieces[(1, 2)]
                    elif helper_kind == "R":
                        pieces[(max(1, start_f - 1), 3)] = "R"
                    else:
                        pieces[(max(1, start_f - 1), 2)] = "G"
                        pieces[(min(9, start_f), 3)] = "+R"

                    sfen = make_sfen(pieces, "b", hand_combo)
                    if sfen:
                        candidates.append((sfen, False, ["corridor-chase"], "parametric-corridor"))

    # Pattern 2: Staircase chase (diagonal corridor across board: king moves (f,r) -> (f-1,r+1)...)
    for steps in range(2, 7):
        for hand_combo in ({"G": 1}, {"G": 2}, {"G": 1, "S": 1}, {"G": 2, "S": 1}, {"B": 1, "G": 1}):
            pieces = {(1 + steps, 0): "k"}
            # Build diagonal channel
            for s in range(steps + 1):
                f = 1 + steps - s
                r = s
                if r + 1 <= 8 and (f, r + 1) not in pieces:
                    pieces[(f, r + 1)] = "p" if s % 2 == 0 else "s"
                if f + 1 <= 9 and (f + 1, r) not in pieces and s > 0:
                    pieces[(f + 1, r)] = "p"
                if r - 1 >= 0 and f - 1 >= 1 and (f - 1, r - 1) not in pieces:
                    pieces[(f - 1, r - 1)] = "P"
            pieces[(1, steps + 1)] = "G" if steps + 1 <= 8 else "G"
            pieces[(min(9, 2 + steps), 2)] = "+R"
            sfen = make_sfen(pieces, "b", hand_combo)
            if sfen:
                candidates.append((sfen, False, ["staircase-chase"], "parametric-staircase"))

    # Pattern 3: Vertical file-1 / file-2 elevator chase (king pushed down or up file 1)
    for k_rank in range(0, 6):
        for hand_combo in (
            {"G": 1},
            {"G": 2},
            {"G": 1, "S": 1},
            {"L": 1, "G": 1},
            {"L": 2, "G": 1},
            {"G": 2, "L": 1},
            {"G": 1, "N": 1, "L": 1},
            {"R": 1, "G": 1},
            {"B": 1, "G": 1},
            {"G": 2, "S": 1},
        ):
            for support in ("+R", "+B", "R"):
                pieces = {(1, k_rank): "k"}
                # Block file 2 & file 3
                for rr in range(max(0, k_rank - 1), min(9, k_rank + 5)):
                    if rr != k_rank + 1:
                        pieces[(2, rr)] = "p" if rr % 2 == 0 else "g"
                    if rr == k_rank + 3 and rr <= 8:
                        pieces[(3, rr)] = "P"
                if k_rank + 4 <= 8:
                    pieces[(1, k_rank + 4)] = "L"
                pieces[(3, min(8, k_rank + 1))] = support
                sfen = make_sfen(pieces, "b", hand_combo)
                if sfen:
                    candidates.append((sfen, False, ["elevator-chase"], "parametric-elevator"))

    # Pattern 4: Distant Rook / Bishop / Lance interposition chains (fillDefenderHand=True and False)
    for dist in (2, 3, 4, 5, 6):
        for attacker_slider in ("R", "L", "B"):
            for hand_combo in ({}, {"G": 1}, {"S": 1}, {"G": 1, "S": 1}, {"G": 2}):
                pieces = {(5, 0): "k", (4, 0): "l", (6, 0): "l", (4, 1): "p", (6, 1): "p"}
                if attacker_slider == "R":
                    pieces[(5, dist + 1)] = "R"
                elif attacker_slider == "L":
                    if dist + 1 <= 8:
                        pieces[(5, dist + 1)] = "L"
                else:
                    if 5 - dist >= 1 and dist <= 8:
                        pieces[(5 - dist, dist)] = "B"
                        pieces[(5, 1)] = "p"
                        pieces.pop((4, 1), None)
                # Add a defender piece that can move-interpose
                if dist >= 3 and attacker_slider in ("R", "L"):
                    pieces[(4, 2)] = "s"
                    pieces[(6, 2)] = "g"
                sfen = make_sfen(pieces, "b", hand_combo)
                if sfen:
                    candidates.append((sfen, True, ["interposition"], "parametric-interposition"))
                    # Also with limited defender hand (p, g, s)
                    h_with_def = dict(hand_combo)
                    h_with_def["p"] = 1
                    h_with_def["g"] = 1
                    sfen2 = make_sfen(pieces, "b", h_with_def)
                    if sfen2:
                        candidates.append((sfen2, False, ["interposition"], "parametric-interposition"))

    # Pattern 5: Long Dragon+Horse / Rook+Gold chasing along top rank (rank 0) all the way from file 9 to file 1!
    for kf in range(4, 10):
        for stopper in ("l", "p", "s"):
            for hand_combo in (
                {"G": 1},
                {"G": 2},
                {"S": 1, "G": 1},
                {"G": 2, "S": 1},
                {"G": 3},
                {"G": 1, "N": 1},
                {"G": 2, "N": 1},
                {"G": 1, "L": 1},
            ):
                pieces = {(kf, 0): "k"}
                if kf < 9:
                    pieces[(kf + 1, 0)] = stopper
                # Place black promoted pawns or pawns on rank 2 so king cannot step to rank 1 freely
                for f in range(1, kf + 2):
                    if f <= 9:
                        pieces[(f, 2)] = "+P" if f % 2 == 1 else "P"
                pieces[(1, 1)] = "L"
                pieces[(kf, 3)] = "+R"
                sfen = make_sfen(pieces, "b", hand_combo)
                if sfen:
                    candidates.append((sfen, False, ["long-chase"], "parametric-top-chase"))

    # Pattern 6: Multi-sacrifice promotion ladder on rank 0/1 with Knights & Pawns & Dragon
    for kf in range(4, 10):
        for hand_combo in (
            {"N": 2, "G": 1},
            {"N": 3, "G": 1},
            {"G": 2, "N": 2},
            {"S": 2, "G": 2},
            {"G": 3, "S": 1},
            {"G": 2, "P": 2},
            {"G": 3, "P": 1},
        ):
            pieces = {(kf, 0): "k", (1, 0): "l"}
            for f in range(2, kf + 1):
                pieces[(f, 1)] = "p" if f % 2 == 0 else "s"
            pieces[(kf, 2)] = "+B"
            pieces[(max(1, kf - 2), 3)] = "+R"
            sfen = make_sfen(pieces, "b", hand_combo)
            if sfen:
                candidates.append((sfen, False, ["multi-sacrifice"], "parametric-ladder"))

    # Pattern 7: Dual-king & Counter-check patterns
    for kf in (1, 2, 3, 5):
        for ak_pos in ((kf, 3), (kf + 1, 2), (kf, 4), (max(1, kf - 1), 3)):
            if ak_pos == (kf, 0) or not (1 <= ak_pos[0] <= 9 and 0 <= ak_pos[1] <= 8):
                continue
            for def_piece in ("r", "b", "g", "s", "+r", "+b"):
                for hand_combo in ({"G": 1}, {"G": 2}, {"S": 1, "G": 1}, {"R": 1, "G": 1}):
                    pieces = {
                        (kf, 0): "k",
                        ak_pos: "K",
                    }
                    # Add blockers around defender king
                    if kf > 1:
                        pieces[(kf - 1, 0)] = "l"
                    if kf < 9:
                        pieces[(kf + 1, 0)] = "p"
                    # Attacker support piece
                    supp_sq = (kf, 2)
                    if supp_sq not in pieces:
                        pieces[supp_sq] = "G"
                    # Defender counter-check threat piece
                    dc_sq = (min(9, ak_pos[0] + 2), ak_pos[1])
                    if dc_sq not in pieces:
                        pieces[dc_sq] = def_piece
                    sfen = make_sfen(pieces, "b", hand_combo)
                    if sfen:
                        candidates.append((sfen, False, ["dual-king"], "parametric-dual-king"))

    # Pattern 8: Drop-pawn-mate traps (both mate with avoidance & no-mate traps)
    for kf in (1, 2, 3, 5, 7):
        for hand_combo in (
            {"P": 1},
            {"P": 1, "G": 1},
            {"P": 1, "S": 1},
            {"P": 1, "N": 1},
            {"P": 1, "L": 1},
            {"P": 1, "B": 1},
            {"P": 1, "R": 1},
            {"P": 2, "G": 1},
        ):
            for supp in ("G", "+P", "B", "S", "+R"):
                pieces = {(kf, 0): "k"}
                if kf > 1:
                    pieces[(kf - 1, 0)] = "l"
                if kf < 9:
                    pieces[(kf + 1, 0)] = "l"
                pieces[(kf, 2)] = "G"
                if kf + 1 <= 9:
                    pieces[(kf + 1, 2)] = supp
                sfen = make_sfen(pieces, "b", hand_combo)
                if sfen:
                    candidates.append((sfen, True, ["drop-pawn-mate-avoidance"], "parametric-uchifuzume"))

    # Pattern 9: Multi-step distant slider interposition chains (explicit defender hand -> 11..21+ moves!)
    for dist in (3, 4, 5, 6):
        for kf in (5, 3, 2, 7):
            for dh in (
                {"p": 3, "g": 2},
                {"p": 4, "g": 2},
                {"p": 5, "g": 2},
                {"p": 4, "g": 3},
                {"p": 5, "s": 2, "g": 1},
                {"p": 6, "g": 2},
                {"p": 5, "l": 2, "g": 2},
                {"p": 6, "s": 2, "g": 1},
                {"p": 7, "g": 2},
                {"p": 6, "g": 3},
                {"p": 8, "g": 2},
            ):
                for slider in ("R", "L"):
                    pieces = {(kf, 0): "k"}
                    if kf > 1:
                        pieces[(kf - 1, 0)] = "l"
                        pieces[(kf - 1, 1)] = "p"
                    if kf < 9:
                        pieces[(kf + 1, 0)] = "l"
                        pieces[(kf + 1, 1)] = "p"
                    if dist + 1 <= 8:
                        pieces[(kf, dist + 1)] = slider
                    # Place slider one square off the file so initial position is not in check!
                    pieces.pop((kf, dist + 1), None)
                    if slider == "R" and kf > 1 and dist + 1 <= 8:
                        pieces[(kf - 1, dist + 1)] = "R"
                    elif slider == "L":
                        continue
                    sfen = make_sfen(pieces, "b", dh)
                    if sfen:
                        candidates.append(
                            (sfen, False, ["interposition", "distant-interposition"], "parametric-long-interpose")
                        )

    # Pattern 10: Mixed-b pawn-wall Dragon/Horse corridor sweep (produces verified 15, 17, 19-move mates!)
    for kf in (4, 5, 6):
        for rf in range(1, kf + 2):
            for rr in (2, 3):
                for helper in ("+R", "+B"):
                    for hand in (
                        {"G": 1},
                        {"G": 1, "P": 1},
                        {"G": 2},
                        {"S": 1, "G": 1},
                        {"G": 1, "L": 1},
                    ):
                        for parity in (0, 1):
                            pieces = {(kf, 0): "k"}
                            if kf < 9:
                                pieces[(kf + 1, 0)] = "l"
                            for wf in range(1, min(9, kf + 2)):
                                pieces[(wf, 1)] = "P" if (wf % 2 == parity) else "p"
                            if (rf, rr) in pieces or rf > 9:
                                continue
                            pieces[(rf, rr)] = helper
                            sfen = make_sfen(pieces, "b", hand)
                            if sfen:
                                candidates.append(
                                    (sfen, False, ["corridor-chase", "long-narrow"], "parametric-mixed-corridor")
                                )

    rng.shuffle(candidates)
    return candidates


def generate_random_miniatures(
    rng: random.Random, count: int
) -> list[tuple[str, bool, list[str], str]]:
    """
    多様な玉位置・駒種・持ち駒・双玉・後手攻め・余剰駒を含むランダムミニチュア局面を生成する。
    """
    out: list[tuple[str, bool, list[str], str]] = []
    atk_board_pool = ["G", "S", "N", "L", "P", "B", "R", "+P", "+S", "+B", "+R"]
    def_board_pool = ["p", "l", "n", "s", "g", "b", "r"]
    hand_pool = ["G", "S", "N", "L", "P", "B", "R"]

    for i in range(count):
        mode = i % 10
        # Choose defender king location (corner, edge, upper-center, mid-board)
        if mode in (0, 1, 2):
            kf, kr = rng.choice([(1, 0), (2, 0), (1, 1), (2, 1), (3, 0)])
        elif mode in (3, 4, 5):
            kf, kr = rng.choice([(4, 0), (5, 0), (5, 1), (3, 1), (4, 1)])
        elif mode in (6, 7):
            kf, kr = rng.choice([(2, 2), (3, 2), (5, 2), (1, 2)])
        else:
            kf, kr = rng.choice([(1, 0), (2, 0), (5, 0), (3, 1), (5, 2)])

        pieces: dict[tuple[int, int], str] = {(kf, kr): "k"}
        tags: list[str] = []

        # Place 1..4 defender pieces near king (cage / defenders)
        n_def = rng.randint(1, 4)
        for _ in range(n_def * 3):
            if len(pieces) >= 1 + n_def:
                break
            df = kf + rng.randint(-2, 2)
            dr = kr + rng.randint(-1, 2)
            if (df, dr) in pieces or not (1 <= df <= 9 and 0 <= dr <= 8):
                continue
            pieces[(df, dr)] = rng.choice(def_board_pool)

        # Place 1..4 attacker pieces near king (or distant slider)
        n_atk = rng.randint(1, 4)
        for _ in range(n_atk * 3):
            if len(pieces) >= 1 + n_def + n_atk:
                break
            if mode == 6 and rng.random() < 0.5:
                # Distant slider
                df = kf if rng.random() < 0.5 else max(1, min(9, kf + rng.choice([-3, 3, -4, 4])))
                dr = min(8, kr + rng.randint(2, 5))
                pk = rng.choice(["R", "B", "L", "+R", "+B"])
            else:
                df = kf + rng.randint(-2, 2)
                dr = kr + rng.randint(-1, 3)
                pk = rng.choice(atk_board_pool)
            if (df, dr) in pieces or not (1 <= df <= 9 and 0 <= dr <= 8):
                continue
            pieces[(df, dr)] = pk

        # Mode 7: Dual king
        if mode == 7:
            akf = rng.randint(1, 9)
            akr = rng.choice([5, 6, 7, 8])
            if (akf, akr) not in pieces:
                pieces[(akf, akr)] = "K"
                tags.append("dual-king")

        # Mode 8: Extra noise pieces far from king
        if mode == 8:
            for _ in range(rng.randint(4, 7)):
                ef = rng.randint(1, 9)
                er = rng.randint(5, 8)
                if (ef, er) not in pieces:
                    pieces[(ef, er)] = rng.choice(["P", "L", "N", "S", "G", "p", "s"])
            tags.append("extra-pieces")

        # Attacker hand: 0..4 pieces
        hands: dict[str, int] = {}
        n_hand = rng.choices([0, 1, 2, 3, 4], weights=[10, 35, 35, 15, 5])[0]
        for _ in range(n_hand):
            hp = rng.choice(hand_pool)
            hands[hp] = hands.get(hp, 0) + 1

        # Fill defender hand? Mix True (~65%) and False (~35%, with explicit small defender hand)
        fill_def = mode not in (2, 5, 9)
        if not fill_def and rng.random() < 0.45:
            # Give defender 1-2 hand pieces
            for _ in range(rng.randint(1, 2)):
                dh = rng.choice(["p", "g", "s", "l"])
                hands[dh] = hands.get(dh, 0) + 1

        sfen = make_sfen(pieces, "b", hands)
        if not sfen:
            continue

        # Mode 9: White attacker (180-deg color flip)
        if mode == 9:
            sfen = color_flip_sfen(sfen)
            tags.append("white-attacker")

        out.append((sfen, fill_def, tags, "random-miniature"))

    return out


# ---------------------------------------------------------------------------
# Verification wrapper (exact shortest mate & no-mate via cshogi)
# ---------------------------------------------------------------------------


def verify_candidate(
    sfen: str,
    fill_def: bool,
    max_depth: int,
    max_nodes: int = 200_000,
    check_tsume_mode: bool = False,
) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    # Fast 1-shot DfPn prefilter before running full iterative-deepening verification
    eff = ea.fill_defender_hand_sfen(sfen) if fill_def else sfen
    eb = cshogi.Board(eff)
    if not ea.safe_is_ok(eb):
        return None, None
    dp = cshogi.DfPn()
    dp.set_max_depth(max_depth)
    dp.set_max_search_node(min(max_nodes, 40_000))
    dp.search(eb)
    if dp.result == 0:
        # UNKNOWN at max_depth within fast budget -> skip quickly
        return None, None

    ver = ea.verify_tsume_position(
        sfen=sfen,
        rules="all-defenses",
        fill_defender_hand=fill_def,
        max_depth=max_depth,
        max_nodes=max_nodes,
    )
    status = ver.get("status")
    vmeta = ver.get("verification", {})

    if status == "solved":
        if not (vmeta.get("shortestVerified") and vmeta.get("firstMovesVerified")):
            return None, None
        sol = ver.get("solution") or []
        mate_in = ver.get("mateIn")
        if not isinstance(mate_in, int) or len(sol) != mate_in:
            return None, None
        val = ea.validate_solver_answer(
            sfen,
            {"status": "solved", "mateIn": mate_in, "solution": sol},
            fill_defender_hand=fill_def,
            rules="all-defenses",
        )
        if not val.get("valid"):
            return None, None
    elif status == "no-mate":
        if not vmeta.get("noMateProven"):
            return None, None
    else:
        return None, None

    tsume_ver: dict[str, Any] | None = None
    if check_tsume_mode:
        # Use exact AND/OR for tsume mode (bounded depth/nodes so it's fast)
        t_depth = min(max_depth, (ver.get("mateIn") or 5))
        if t_depth <= 7:
            tv = ea.verify_tsume_position(
                sfen=sfen,
                rules="tsume",
                fill_defender_hand=fill_def,
                max_depth=t_depth,
                max_nodes=80_000,
            )
            if tv.get("status") in ("solved", "no-mate"):
                tsume_ver = tv

    return ver, tsume_ver


def _to_rule_expected(v: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {
        "status": v["status"],
        "verification": v["verification"],
    }
    if v["status"] == "solved":
        out["mateIn"] = v["mateIn"]
        out["firstMoves"] = v.get("firstMoves", [])
        out["solution"] = v.get("solution", [])
    return out


def build_problem_record(
    pid: str,
    title: str,
    split: str,
    sfen: str,
    fill_def: bool,
    source: str,
    ver: dict[str, Any],
    base_tags: list[str],
    seed: int,
    tsume_ver: dict[str, Any] | None = None,
) -> dict[str, Any]:
    tags, features = extract_features_and_tags(sfen, fill_def, ver, base_tags, tsume_ver)
    expected: dict[str, Any] = {
        "all-defenses": _to_rule_expected(ver),
    }
    if tsume_ver is not None and tsume_ver.get("status") in ("solved", "no-mate"):
        expected["tsume"] = _to_rule_expected(tsume_ver)
    return {
        "id": pid,
        "title": title,
        "sfen": sfen,
        "tags": tags,
        "fillDefenderHand": fill_def,
        "source": {
            "name": source,
            "license": "MIT",
            "generatorSeed": seed,
        },
        "expected": expected,
        "features": features,
    }


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()


# ---------------------------------------------------------------------------
# Main Dataset Pipeline
# ---------------------------------------------------------------------------


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate verified Phase 6-A benchmark datasets")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out-dir", default=str(BENCH_DIR / "datasets"))
    parser.add_argument("--random-trials", type=int, default=3500)
    parser.add_argument("--smoke-only", action="store_true")
    args = parser.parse_args()

    t_start = time.perf_counter()
    rng = random.Random(args.seed)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    # -----------------------------------------------------------------------
    # 1. rules.json
    # -----------------------------------------------------------------------
    rules_path = out_dir / "rules.json"
    if not args.smoke_only:
        rule_positions = ea.generate_rule_positions(seed=args.seed)
        rules_path.write_text(json.dumps(rule_positions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"[generate] rules.json: {len(rule_positions)} positions", file=sys.stderr)

    # -----------------------------------------------------------------------
    # 2. smoke.json (verify BOTH all-defenses and tsume for every smoke item!)
    # -----------------------------------------------------------------------
    smoke_records: list[dict[str, Any]] = []
    smoke_keys: set[str] = set()
    for sc in build_smoke_candidates():
        ver, tver = verify_candidate(
            sc["sfen"],
            sc["fillDefenderHand"],
            max_depth=7,
            max_nodes=150_000,
            check_tsume_mode=True,
        )
        if ver is None:
            print(f"[generate] WARN smoke candidate failed verify: {sc['id']}", file=sys.stderr)
            continue
        ck = canonical_key(sc["sfen"], sc["fillDefenderHand"])
        smoke_keys.add(ck)
        smoke_records.append(
            build_problem_record(
                pid=sc["id"],
                title=sc["title"],
                split="smoke",
                sfen=sc["sfen"],
                fill_def=sc["fillDefenderHand"],
                source=sc["source"],
                ver=ver,
                base_tags=sc["tags"],
                seed=args.seed,
                tsume_ver=tver,
            )
        )
    print(f"[generate] smoke.json: {len(smoke_records)} verified problems", file=sys.stderr)

    if args.smoke_only:
        smoke_path = out_dir / "smoke.json"
        smoke_path.write_text(json.dumps(smoke_records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        manifest_path = out_dir / "manifest.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        mate_dist: Counter[str] = Counter()
        tag_dist: Counter[str] = Counter()
        for r in smoke_records:
            exp_ad = r["expected"]["all-defenses"]
            st = exp_ad["status"]
            mate_dist["no-mate" if st == "no-mate" else str(exp_ad["mateIn"])] += 1
            for t in r["tags"]:
                tag_dist[t] += 1
        manifest["splits"]["smoke"] = {
            "file": "smoke.json",
            "count": len(smoke_records),
            "sha256": sha256_file(smoke_path),
            "byMateIn": dict(sorted(mate_dist.items(), key=lambda kv: (999 if kv[0] == "no-mate" else int(kv[0])))),
            "topTags": dict(tag_dist.most_common(25)),
        }
        manifest["totalProblems"] = sum(
            manifest["splits"][s]["count"] for s in ("smoke", "development", "evaluation", "stress")
        )
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(json.dumps(manifest["splits"]["smoke"], indent=2, ensure_ascii=False))
        return

    # -----------------------------------------------------------------------
    # 3. Harvest diverse verified pool across mate lengths 1..21+ and no-mate
    # -----------------------------------------------------------------------
    # Targets for (dev + eval + stress)
    # Buckets: "1", "3", "5", "7", "9", "11", "13", "15", "17+", "no-mate"
    bucket_caps = {
        "1": 55,
        "3": 75,
        "5": 75,
        "7": 65,
        "9": 48,
        "11": 30,
        "13": 16,
        "15": 10,
        "17+": 12,
        "no-mate": 36,
    }
    buckets: dict[str, list[dict[str, Any]]] = {k: [] for k in bucket_caps}
    seen_keys: set[str] = set(smoke_keys)  # avoid duplicating smoke in dev/eval/stress

    def bucket_of(ver: dict[str, Any]) -> str | None:
        st = ver.get("status")
        if st == "no-mate":
            return "no-mate"
        if st != "solved":
            return None
        m = ver.get("mateIn")
        if not isinstance(m, int) or m % 2 != 1 or m <= 0:
            return None
        if m >= 17:
            return "17+"
        return str(m)

    def all_buckets_full() -> bool:
        return all(len(buckets[k]) >= cap for k, cap in bucket_caps.items())

    # Phase A: Parametric candidates (strong coverage of 7..21+, interposition, dual-king, uchifuzume)
    param_cands = generate_corridor_long_mates(rng)
    print(f"[generate] Scanning {len(param_cands)} parametric candidates...", file=sys.stderr)
    for sfen, fill_def, btags, src in param_cands:
        if all_buckets_full():
            break
        ck = canonical_key(sfen, fill_def)
        if ck in seen_keys:
            continue
        # Quick probe up to depth 25
        check_tsume = "interposition" in btags
        ver, tver = verify_candidate(
            sfen,
            fill_def,
            max_depth=25,
            max_nodes=120_000,
            check_tsume_mode=check_tsume,
        )
        if ver is None:
            continue
        bk = bucket_of(ver)
        if bk is None or len(buckets[bk]) >= bucket_caps[bk]:
            continue
        # For no-mate, require at least 1 root checking move so it's a meaningful trap (except a few 0-check)
        if bk == "no-mate":
            eff = ea.fill_defender_hand_sfen(sfen) if fill_def else sfen
            rc = ea.get_checking_moves_usi(cshogi.Board(eff))
            if len(rc) == 0 and len(buckets["no-mate"]) >= 4:
                continue
        seen_keys.add(ck)
        buckets[bk].append(
            {
                "sfen": sfen,
                "fillDefenderHand": fill_def,
                "source": src,
                "baseTags": btags,
                "ver": ver,
                "tsumeVer": tver,
            }
        )

    counts_after_param = {k: len(v) for k, v in buckets.items()}
    print(f"[generate] After parametric scan: {counts_after_param}", file=sys.stderr)

    # Phase B: Random miniatures (strong diversity for 1..9 moves, no-mate, white-attacker, dual-king, extra-pieces)
    rand_cands = generate_random_miniatures(rng, args.random_trials)
    print(f"[generate] Scanning {len(rand_cands)} random miniature candidates...", file=sys.stderr)
    for sfen, fill_def, btags, src in rand_cands:
        if all_buckets_full():
            break
        ck = canonical_key(sfen, fill_def)
        if ck in seen_keys:
            continue
        # Fast depth 13 check for random miniatures
        ver, tver = verify_candidate(
            sfen,
            fill_def,
            max_depth=13,
            max_nodes=80_000,
            check_tsume_mode=False,
        )
        if ver is None:
            continue
        bk = bucket_of(ver)
        if bk is None or len(buckets[bk]) >= bucket_caps[bk]:
            continue
        if bk == "no-mate":
            eff = ea.fill_defender_hand_sfen(sfen) if fill_def else sfen
            rc = ea.get_checking_moves_usi(cshogi.Board(eff))
            if len(rc) == 0 and len(buckets["no-mate"]) >= 5:
                continue
        # Also check tsume mode on a sample of 3-5 move problems with interposition potential
        if ver.get("status") == "solved" and ver.get("mateIn") in (3, 5) and fill_def:
            tver_try = ea.verify_tsume_position(
                sfen, rules="tsume", fill_defender_hand=fill_def, max_depth=ver["mateIn"], max_nodes=30_000
            )
            if tver_try.get("status") in ("solved", "no-mate"):
                tver = tver_try
        seen_keys.add(ck)
        buckets[bk].append(
            {
                "sfen": sfen,
                "fillDefenderHand": fill_def,
                "source": src,
                "baseTags": btags,
                "ver": ver,
                "tsumeVer": tver,
            }
        )

    counts_final_pool = {k: len(v) for k, v in buckets.items()}
    print(f"[generate] Final harvested pool: {counts_final_pool}", file=sys.stderr)

    # -----------------------------------------------------------------------
    # 4. Partition into disjoint development / evaluation / stress splits
    # -----------------------------------------------------------------------
    # Allocate per bucket deterministically (after deterministic shuffle with seed)
    # Ratios roughly: stress takes hardest/longest tail; remaining split ~45% dev / ~55% eval
    dev_items: list[dict[str, Any]] = []
    eval_items: list[dict[str, Any]] = []
    stress_items: list[dict[str, Any]] = []

    stress_quota = {
        "1": 0,
        "3": 2,
        "5": 3,
        "7": 5,
        "9": 6,
        "11": 6,
        "13": 4,
        "15": 4,
        "17+": 6,
        "no-mate": 4,
    }

    for bk, pool in buckets.items():
        # Sort deterministically by branching/complexity so stress gets the hardest items
        # and dev/eval get balanced stratified samples
        for item in pool:
            tags, feats = extract_features_and_tags(
                item["sfen"],
                item["fillDefenderHand"],
                item["ver"],
                item["baseTags"],
                item["tsumeVer"],
            )
            item["_tags"] = tags
            item["_feats"] = feats
            item["_score"] = (
                (item["ver"].get("mateIn") or 5) * 10
                + feats["rootCheckingMoves"] * 3
                + feats["maxDefenseBranchingOnPv"] * 4
                + (15 if "dual-king" in tags else 0)
                + (10 if "interposition" in tags else 0)
            )

        pool.sort(key=lambda x: (-x["_score"], x["sfen"]))
        sq = min(stress_quota[bk], max(0, len(pool) // 3) if bk not in ("13", "15", "17+") else min(stress_quota[bk], len(pool) // 2 + 1))
        for item in pool[:sq]:
            stress_items.append((bk, item))

        rem = pool[sq:]
        # Deterministic interleaved split so dev and eval have matching difficulty distributions
        for idx, item in enumerate(rem):
            if idx % 2 == 0:
                eval_items.append((bk, item))
            else:
                dev_items.append((bk, item))

    def finalize_split(split_name: str, pairs: list[tuple[str, dict[str, Any]]]) -> list[dict[str, Any]]:
        prefix = {"development": "dev", "evaluation": "eval", "stress": "stress"}[split_name]
        per_bk_counter: Counter[str] = Counter()
        recs: list[dict[str, Any]] = []
        for bk, item in pairs:
            per_bk_counter[bk] += 1
            bk_slug = "nomate" if bk == "no-mate" else f"m{item['ver']['mateIn']}"
            pid = f"{prefix}-{bk_slug}-{per_bk_counter[bk]:03d}"
            title_kind = "不詰" if bk == "no-mate" else f"{item['ver']['mateIn']}手詰"
            title = f"{title_kind} ({item['source']})"
            recs.append(
                build_problem_record(
                    pid=pid,
                    title=title,
                    split=split_name,
                    sfen=item["sfen"],
                    fill_def=item["fillDefenderHand"],
                    source=item["source"],
                    ver=item["ver"],
                    base_tags=item["baseTags"],
                    seed=args.seed,
                    tsume_ver=item["tsumeVer"],
                )
            )
        return recs

    dev_records = finalize_split("development", dev_items)
    eval_records = finalize_split("evaluation", eval_items)
    stress_records = finalize_split("stress", stress_items)

    # Assert strict canonical disjointness between dev and eval
    dev_ckeys = {canonical_key(r["sfen"], r["fillDefenderHand"]) for r in dev_records}
    eval_ckeys = {canonical_key(r["sfen"], r["fillDefenderHand"]) for r in eval_records}
    overlap = dev_ckeys & eval_ckeys
    if overlap:
        raise RuntimeError(f"Canonical overlap between dev and eval: {len(overlap)}")

    # Write split JSON files
    files = {
        "smoke": (out_dir / "smoke.json", smoke_records),
        "development": (out_dir / "development.json", dev_records),
        "evaluation": (out_dir / "evaluation.json", eval_records),
        "stress": (out_dir / "stress.json", stress_records),
    }

    split_meta: dict[str, Any] = {}
    for name, (fpath, recs) in files.items():
        fpath.write_text(json.dumps(recs, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        mate_dist: Counter[str] = Counter()
        tag_dist: Counter[str] = Counter()
        for r in recs:
            exp_ad = r["expected"]["all-defenses"]
            st = exp_ad["status"]
            mate_dist["no-mate" if st == "no-mate" else str(exp_ad["mateIn"])] += 1
            for t in r["tags"]:
                tag_dist[t] += 1
        split_meta[name] = {
            "file": fpath.name,
            "count": len(recs),
            "sha256": sha256_file(fpath),
            "byMateIn": dict(sorted(mate_dist.items(), key=lambda kv: (999 if kv[0] == "no-mate" else int(kv[0])))),
            "topTags": dict(tag_dist.most_common(25)),
        }

    split_meta["rules"] = {
        "file": rules_path.name,
        "count": len(rule_positions),
        "sha256": sha256_file(rules_path),
    }

    py_shogi_ver: str | None = None
    try:
        py_shogi_ver = importlib.metadata.version("python-shogi")
    except Exception:
        py_shogi_ver = None

    manifest = {
        "version": "1.0.0",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "seed": args.seed,
        "generator": "benchmarks/scripts/generate_datasets.py",
        "license": "MIT (100% self-generated & repo-original fixtures)",
        "engine": {
            "cshogi": importlib.metadata.version("cshogi"),
            "pythonShogi": py_shogi_ver,
            "python": sys.version.split()[0],
        },
        "splits": split_meta,
        "totalProblems": sum(len(recs) for _, recs in files.values()),
        "elapsedSec": round(time.perf_counter() - t_start, 2),
    }

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "totalProblems": manifest["totalProblems"],
                "rulesCount": len(rule_positions),
                "splits": {k: v["count"] for k, v in split_meta.items()},
                "evalByMateIn": split_meta["evaluation"]["byMateIn"],
                "devByMateIn": split_meta["development"]["byMateIn"],
                "stressByMateIn": split_meta["stress"]["byMateIn"],
                "elapsedSec": manifest["elapsedSec"],
            },
            indent=2,
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
