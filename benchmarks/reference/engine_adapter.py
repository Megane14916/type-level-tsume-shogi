#!/usr/bin/env python3
"""
外部将棋エンジンアダプター（cshogi 1.3.3 / python-shogi 1.1.1）

TypeScript 型レベル詰将棋ソルバー（src/）の正確性検証・データセット生成・
解答検証のみを目的とした独立の外部検証ツール。ソルバー本体には一切組み込まない。
"""

from __future__ import annotations

import argparse
import importlib.metadata
import json
import os
import random
import sys
import time
from typing import Any

import cshogi

try:
    import shogi as python_shogi  # type: ignore[import-untyped]
except Exception:
    python_shogi = None


def safe_is_ok(board: cshogi.Board) -> bool:
    """cshogi C++ の is_ok() が標準出力に出す診断出力を抑制しつつ妥当性を検証する。"""
    sys.stdout.flush()
    saved_fd = os.dup(1)
    try:
        with open(os.devnull, "w") as devnull:
            os.dup2(devnull.fileno(), 1)
            return bool(board.is_ok())
    finally:
        os.dup2(saved_fd, 1)
        os.close(saved_fd)

PIECE_LIMITS = {"P": 18, "L": 4, "N": 4, "S": 4, "G": 4, "B": 2, "R": 2}
HAND_ORDER_SFEN = ["R", "B", "G", "S", "N", "L", "P"]
HAND_ORDER_CSHOGI = ["P", "L", "N", "S", "G", "B", "R"]

# cshogi square (0..80): file = sq // 9 + 1 (1..9), rank_idx = sq % 9 (0..8 -> 'a'..'i')
RANKS = "abcdefghi"


def sq_to_usi(sq: int) -> str:
    f = sq // 9 + 1
    r = sq % 9
    return f"{f}{RANKS[r]}"


def usi_to_sq(usi: str) -> int:
    f = int(usi[0]) - 1
    r = RANKS.index(usi[1])
    return f * 9 + r


def parse_sfen_parts(sfen: str) -> tuple[str, str, str, str]:
    parts = sfen.strip().split()
    if len(parts) != 4:
        raise ValueError(f"Invalid SFEN field count: {sfen}")
    return parts[0], parts[1], parts[2], parts[3]


def parse_sfen_board_and_hands(sfen: str) -> tuple[dict[str, str], dict[str, dict[str, int]], str]:
    board_str, turn, hand_str, _move_no = parse_sfen_parts(sfen)
    board: dict[str, str] = {}
    rank_strs = board_str.split("/")
    if len(rank_strs) != 9:
        raise ValueError(f"Invalid rank count: {sfen}")
    for r_idx, r_str in enumerate(rank_strs):
        f = 9
        i = 0
        while i < len(r_str):
            ch = r_str[i]
            if ch.isdigit():
                f -= int(ch)
                i += 1
            elif ch == "+":
                p = r_str[i + 1]
                side = "b" if p.isupper() else "w"
                board[f"{f}{RANKS[r_idx]}"] = f"{side}+{p.upper()}"
                f -= 1
                i += 2
            else:
                side = "b" if ch.isupper() else "w"
                board[f"{f}{RANKS[r_idx]}"] = f"{side}{ch.upper()}"
                f -= 1
                i += 1
        if f != 0:
            raise ValueError(f"Invalid rank width in {r_str}: {sfen}")

    hands = {
        "b": {k: 0 for k in HAND_ORDER_CSHOGI},
        "w": {k: 0 for k in HAND_ORDER_CSHOGI},
    }
    if hand_str != "-":
        i = 0
        while i < len(hand_str):
            num = ""
            while i < len(hand_str) and hand_str[i].isdigit():
                num += hand_str[i]
                i += 1
            p = hand_str[i]
            i += 1
            cnt = int(num) if num else 1
            side = "b" if p.isupper() else "w"
            hands[side][p.upper()] += cnt

    return board, hands, turn


def format_hands_sfen(hands: dict[str, dict[str, int]]) -> str:
    tokens: list[str] = []
    for k in HAND_ORDER_SFEN:
        c = hands["b"][k]
        if c == 1:
            tokens.append(k)
        elif c > 1:
            tokens.append(f"{c}{k}")
    for k in HAND_ORDER_SFEN:
        c = hands["w"][k]
        if c == 1:
            tokens.append(k.lower())
        elif c > 1:
            tokens.append(f"{c}{k.lower()}")
    return "".join(tokens) if tokens else "-"


def fill_defender_hand_sfen(sfen: str) -> str:
    board_str, turn, _hand_str, move_no = parse_sfen_parts(sfen)
    board, hands, _ = parse_sfen_board_and_hands(sfen)
    attacker = turn
    defender = "w" if attacker == "b" else "b"

    used = {k: 0 for k in PIECE_LIMITS}
    for piece in board.values():
        kind = piece[1:]
        base = kind[1:] if kind.startswith("+") else kind
        if base in used:
            used[base] += 1
    for k in PIECE_LIMITS:
        used[k] += hands[attacker][k]

    new_hands = {
        "b": dict(hands["b"]),
        "w": dict(hands["w"]),
    }
    for k, lim in PIECE_LIMITS.items():
        rem = lim - used[k]
        if rem < 0:
            raise ValueError(f"Piece limit exceeded for {k}: {sfen}")
        new_hands[defender][k] = rem

    return f"{board_str} {turn} {format_hands_sfen(new_hands)} {move_no}"


def canonical_sfen_key(sfen: str) -> str:
    """左右反転・先後反転を含めた実質的重複判定用の正規化キーを生成する。"""
    board, hands, turn = parse_sfen_board_and_hands(sfen)

    def encode(b: dict[str, str], h: dict[str, dict[str, int]], t: str) -> str:
        items = ",".join(f"{k}:{b[k]}" for k in sorted(b.keys()))
        hb = ",".join(f"{k}{h['b'][k]}" for k in HAND_ORDER_SFEN if h["b"][k])
        hw = ",".join(f"{k}{h['w'][k]}" for k in HAND_ORDER_SFEN if h["w"][k])
        return f"{items}|{t}|{hb}|{hw}"

    def mirror_lr(b: dict[str, str]) -> dict[str, str]:
        return {f"{10 - int(sq[0])}{sq[1]}": p for sq, p in b.items()}

    def flip_side(
        b: dict[str, str], h: dict[str, dict[str, int]], t: str
    ) -> tuple[dict[str, str], dict[str, dict[str, int]], str]:
        nb: dict[str, str] = {}
        for sq, p in b.items():
            nf = 10 - int(sq[0])
            nr = RANKS[8 - RANKS.index(sq[1])]
            ns = "w" if p[0] == "b" else "b"
            nb[f"{nf}{nr}"] = ns + p[1:]
        nh = {"b": dict(h["w"]), "w": dict(h["b"])}
        nt = "w" if t == "b" else "b"
        return nb, nh, nt

    b_fb, h_fb, t_fb = flip_side(board, hands, turn)
    variants = [
        encode(board, hands, turn),
        encode(mirror_lr(board), hands, turn),
        encode(b_fb, h_fb, t_fb),
        encode(mirror_lr(b_fb), h_fb, t_fb),
    ]
    return min(variants)


def board_to_dict(board: cshogi.Board) -> dict[str, Any]:
    b, h, t = parse_sfen_board_and_hands(board.sfen())
    return {"board": b, "hands": h, "turn": t, "sfen": board.sfen()}


def get_legal_moves_usi(board: cshogi.Board) -> list[str]:
    return sorted(cshogi.move_to_usi(m) for m in board.legal_moves)


def get_checking_moves_usi(board: cshogi.Board) -> list[str]:
    res: list[str] = []
    for m in board.legal_moves:
        board.push(m)
        if board.is_check():
            res.append(cshogi.move_to_usi(m))
        board.pop()
    return sorted(res)


def has_king(board: cshogi.Board, side_int: int) -> bool:
    target = cshogi.BKING if side_int == cshogi.BLACK else cshogi.WKING
    return target in board.pieces


def find_king_sq(board: cshogi.Board, side_int: int) -> int | None:
    target = cshogi.BKING if side_int == cshogi.BLACK else cshogi.WKING
    for sq, p in enumerate(board.pieces):
        if p == target:
            return sq
    return None


def squares_between(sq1: int, sq2: int) -> list[int] | None:
    f1, r1 = sq1 // 9, sq1 % 9
    f2, r2 = sq2 // 9, sq2 % 9
    df, dr = f2 - f1, r2 - r1
    if df == 0 and dr == 0:
        return None
    if df != 0 and dr != 0 and abs(df) != abs(dr):
        return None
    sf = 0 if df == 0 else (1 if df > 0 else -1)
    sr = 0 if dr == 0 else (1 if dr > 0 else -1)
    res: list[int] = []
    cf, cr = f1 + sf, r1 + sr
    while (cf, cr) != (f2, r2):
        res.append(cf * 9 + cr)
        cf += sf
        cr += sr
    return res


def checking_squares(board: cshogi.Board, defender: int) -> list[int]:
    """defender 玉に王手をかけている相手駒のマス一覧を返す。"""
    ksq = find_king_sq(board, defender)
    if ksq is None:
        return []
    attacker = 1 - defender
    # Check attackers by testing legal/pseudo attacks via cshogi attackers_to
    # cshogi doesn't expose attackers_to directly in all versions; check via board pieces
    # Use python-shogi or direct geometry on cshogi.Board.pieces
    return _attackers_of_sq(board.pieces, ksq, attacker)


def _attackers_of_sq(pieces: list[int], target_sq: int, attacker: int) -> list[int]:
    tf, tr = target_sq // 9, target_sq % 9
    attackers: list[int] = []
    # Step & ray definitions for attacker pieces
    # cshogi piece codes: Black 1..14, White 17..30
    # 1:P, 2:L, 3:N, 4:S, 5:B, 6:R, 7:G, 8:K, 9:+P, 10:+L, 11:+N, 12:+S, 13:+B, 14:+R
    base_offset = 0 if attacker == cshogi.BLACK else 16
    fwd = -1 if attacker == cshogi.BLACK else 1  # rank delta for attacker forward

    def piece_at(f: int, r: int) -> int:
        if 0 <= f < 9 and 0 <= r < 9:
            return pieces[f * 9 + r]
        return -1

    # From target_sq, look in reverse of attacker's attack direction
    # 1) Pawn (attacker is at tr - fwd)
    p = piece_at(tf, tr - fwd)
    if p == base_offset + 1:
        attackers.append(tf * 9 + (tr - fwd))

    # 2) Knight (attacker is at (tf +- 1, tr - 2*fwd))
    for df in (-1, 1):
        nf, nr = tf + df, tr - 2 * fwd
        if piece_at(nf, nr) == base_offset + 3:
            attackers.append(nf * 9 + nr)

    # 3) Adjacent step pieces (S, G/+P/+L/+N/+S, K, +B, +R)
    gold_set = {base_offset + 7, base_offset + 9, base_offset + 10, base_offset + 11, base_offset + 12}
    silver_p = base_offset + 4
    king_p = base_offset + 8
    horse_p = base_offset + 13
    dragon_p = base_offset + 14

    for df in (-1, 0, 1):
        for dr in (-1, 0, 1):
            if df == 0 and dr == 0:
                continue
            nf, nr = tf + df, tr + dr
            q = piece_at(nf, nr)
            if q <= 0:
                continue
            # Attacker at (nf, nr) moves (-df, -dr) to hit (tf, tr)
            mdf, mdr = -df, -dr
            hits = False
            if q == king_p:
                hits = True
            elif q in gold_set:
                if not (abs(mdf) == 1 and mdr == -fwd):
                    hits = True
            elif q == silver_p:
                if (mdf == 0 and mdr == fwd) or (abs(mdf) == 1 and abs(mdr) == 1):
                    hits = True
            elif q == horse_p:
                if (mdf == 0) or (mdr == 0):
                    hits = True
            elif q == dragon_p:
                if abs(mdf) == 1 and abs(mdr) == 1:
                    hits = True
            if hits:
                attackers.append(nf * 9 + nr)

    # 4) Orthogonal rays (R, +R, and L in reverse forward direction)
    rook_set = {base_offset + 6, base_offset + 14}
    lance_p = base_offset + 2
    for df, dr in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        cf, cr = tf + df, tr + dr
        while 0 <= cf < 9 and 0 <= cr < 9:
            q = pieces[cf * 9 + cr]
            if q != 0:
                sq = cf * 9 + cr
                if q in rook_set or (q == lance_p and df == 0 and dr == -fwd):
                    if sq not in attackers:
                        attackers.append(sq)
                break
            cf += df
            cr += dr

    # 5) Diagonal rays (B, +B)
    bishop_set = {base_offset + 5, base_offset + 13}
    for df, dr in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
        cf, cr = tf + df, tr + dr
        while 0 <= cf < 9 and 0 <= cr < 9:
            q = pieces[cf * 9 + cr]
            if q != 0:
                sq = cf * 9 + cr
                if q in bishop_set:
                    if sq not in attackers:
                        attackers.append(sq)
                break
            cf += df
            cr += dr

    return attackers


def _has_no_non_drop_defenses(board: cshogi.Board) -> bool:
    for m in board.legal_moves:
        if not cshogi.move_is_drop(m):
            return False
    return True


def _try_capture_interposition_promos(
    after_drop: cshogi.Board,
    attacker: int,
    defender: int,
    def_king_sq: int,
    has_attacker_king: bool,
    checker_sq: int,
    target_sq: int,
) -> bool:
    """docs/tsume-rules.md Section 4.2 の無駄合判定基準の独立 Python 実装。"""
    cap_moves = [
        m
        for m in after_drop.legal_moves
        if not cshogi.move_is_drop(m)
        and cshogi.move_from(m) == checker_sq
        and cshogi.move_to(m) == target_sq
    ]
    for m in cap_moves:
        after_drop.push(m)
        if not after_drop.is_check():
            after_drop.pop()
            continue
        if not _has_no_non_drop_defenses(after_drop):
            after_drop.pop()
            continue
        closer = squares_between(def_king_sq, target_sq)
        if closer is None:
            after_drop.pop()
            continue
        if len(closer) == 0:
            after_drop.pop()
            return True
        if has_attacker_king:
            after_drop.pop()
            continue
        # Single-king: every closer square must also be directly capturable to mate
        all_ok = True
        for sq in closer:
            # Place a virtual defender pawn at sq (safe on single-king, matching TS spec)
            b_copy = after_drop.copy()
            # Manually place defender pawn on sq and switch turn to attacker
            pieces = list(b_copy.pieces)
            pieces[sq] = cshogi.BPAWN if defender == cshogi.BLACK else cshogi.WPAWN
            b_copy.set_pieces(pieces, b_copy.pieces_in_hand)
            b_copy.turn = attacker
            if not _try_capture_interposition_promos(
                b_copy,
                attacker,
                defender,
                def_king_sq,
                False,
                target_sq,
                sq,
            ):
                all_ok = False
                break
        after_drop.pop()
        if all_ok:
            return True
    return False


def is_useless_drop_interposition(board: cshogi.Board, move: int) -> bool:
    """docs/tsume-rules.md Section 4.2 に厳密準拠した無駄合判定（独立検証用）。"""
    if not cshogi.move_is_drop(move):
        return False
    defender = board.turn
    attacker = 1 - defender
    def_king_sq = find_king_sq(board, defender)
    if def_king_sq is None:
        return False
    checkers = checking_squares(board, defender)
    if len(checkers) != 1:
        return False
    checker_sq = checkers[0]
    between = squares_between(def_king_sq, checker_sq)
    to_sq = cshogi.move_to(move)
    if not between or to_sq not in between:
        return False

    has_atk_king = has_king(board, attacker)
    board.push(move)
    # Counter-check on attacker's king is NEVER useless
    if has_atk_king and board.is_check():
        board.pop()
        return False
    useless = _try_capture_interposition_promos(
        board,
        attacker,
        defender,
        def_king_sq,
        has_atk_king,
        checker_sq,
        to_sq,
    )
    board.pop()
    return useless


def get_effective_defense_moves(board: cshogi.Board, rules: str) -> list[int]:
    moves = list(board.legal_moves)
    if rules != "tsume":
        return moves
    return [m for m in moves if not is_useless_drop_interposition(board, m)]


class ExactAndOrVerifier:
    """
    cshogi.Board 上で動作する独立した深さ制限付き 3 値 AND/OR 詰将棋検証器。
    - `all-defenses` と `tsume` の双方に対応
    - 最短詰み手数・すべての最短初手・不詰を厳密に証明（ノード上限超過時は UNKNOWN を返す）
    """

    def __init__(self, rules: str = "all-defenses", max_nodes: int = 200_000):
        self.rules = rules
        self.max_nodes = max_nodes
        self.nodes = 0

    def _key(self, board: cshogi.Board) -> str:
        # board + hands + turn (without move number)
        return " ".join(board.sfen().split()[:3])

    def _attack(
        self, board: cshogi.Board, rem_ply: int, history: set[str]
    ) -> tuple[str, int, list[str]]:
        key = self._key(board)
        if key in history:
            return ("no-mate", 0, [])
        if self.nodes >= self.max_nodes:
            return ("node-limit", 0, [])
        self.nodes += 1

        checks: list[int] = []
        for m in board.legal_moves:
            board.push(m)
            if board.is_check():
                checks.append(m)
            board.pop()

        if not checks:
            return ("no-mate", 0, [])
        if rem_ply <= 0:
            return ("depth-limit", 0, [])

        history.add(key)
        best_len: int | None = None
        best_line: list[str] = []
        unknown_reason: str | None = None
        limit = rem_ply

        for m in checks:
            board.push(m)
            st, dlen, dline = self._defend(board, limit - 1, history)
            board.pop()
            if st == "node-limit":
                history.remove(key)
                return ("node-limit", 0, [])
            if st == "mate":
                cand_len = dlen + 1
                if best_len is None or cand_len < best_len:
                    best_len = cand_len
                    best_line = [cshogi.move_to_usi(m)] + dline
                    if best_len == 1:
                        history.remove(key)
                        return ("mate", 1, best_line)
                    limit = best_len - 2
                    if limit < 1:
                        history.remove(key)
                        return ("mate", best_len, best_line)
            elif st == "depth-limit":
                unknown_reason = "depth-limit"

        history.remove(key)
        if best_len is not None:
            return ("mate", best_len, best_line)
        if unknown_reason is not None:
            return (unknown_reason, 0, [])
        return ("no-mate", 0, [])

    def _defend(
        self, board: cshogi.Board, rem_ply: int, history: set[str]
    ) -> tuple[str, int, list[str]]:
        if not board.is_check():
            return ("no-mate", 0, [])
        if self.nodes >= self.max_nodes:
            return ("node-limit", 0, [])
        self.nodes += 1

        replies = get_effective_defense_moves(board, self.rules)
        if not replies:
            return ("mate", 0, [])
        if rem_ply <= 0:
            return ("depth-limit", 0, [])

        worst_len = -1
        worst_line: list[str] = []
        unknown_reason: str | None = None

        for m in replies:
            board.push(m)
            st, alen, aline = self._attack(board, rem_ply - 1, history)
            board.pop()
            if st == "no-mate":
                return ("no-mate", 0, [])
            if st == "node-limit":
                return ("node-limit", 0, [])
            if st == "depth-limit":
                unknown_reason = "depth-limit"
            elif st == "mate":
                cand_len = alen + 1
                if cand_len > worst_len:
                    worst_len = cand_len
                    worst_line = [cshogi.move_to_usi(m)] + aline

        if unknown_reason is not None:
            return (unknown_reason, 0, [])
        if worst_len < 0:
            return ("no-mate", 0, [])
        return ("mate", worst_len, worst_line)

    def solve(self, sfen: str, max_depth: int) -> dict[str, Any]:
        t0 = time.perf_counter()
        board = cshogi.Board(sfen)
        self.nodes = 0

        if not safe_is_ok(board):
            return {"status": "invalid-position", "elapsedMs": 0.0}

        # Check if defender is already in check (illegal initial tsume position)
        attacker = board.turn
        defender = 1 - attacker
        if checking_squares(board, defender):
            return {"status": "invalid-position", "elapsedMs": 0.0}

        for depth in range(1, max_depth + 1, 2):
            checks: list[int] = []
            for m in board.legal_moves:
                board.push(m)
                if board.is_check():
                    checks.append(m)
                board.pop()

            if not checks:
                return {
                    "status": "no-mate",
                    "verification": {
                        "engine": "cshogi+exact-and-or",
                        "version": importlib.metadata.version("cshogi"),
                        "method": "exact-and-or",
                        "shortestVerified": True,
                        "firstMovesVerified": True,
                        "noMateProven": True,
                        "searchedNodes": self.nodes,
                        "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                    },
                }

            root_key = self._key(board)
            best_len: int | None = None
            best_line: list[str] = []
            first_moves: list[str] = []
            unknown_reason: str | None = None

            for m in checks:
                board.push(m)
                st, dlen, dline = self._defend(board, depth - 1, {root_key})
                board.pop()
                if st == "node-limit":
                    return {
                        "status": "node-limit",
                        "verification": {
                            "engine": "cshogi+exact-and-or",
                            "version": importlib.metadata.version("cshogi"),
                            "method": "exact-and-or",
                            "shortestVerified": False,
                            "firstMovesVerified": False,
                            "noMateProven": False,
                            "searchedNodes": self.nodes,
                            "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                        },
                    }
                if st == "mate":
                    cand_len = dlen + 1
                    usi_m = cshogi.move_to_usi(m)
                    if best_len is None or cand_len < best_len:
                        best_len = cand_len
                        best_line = [usi_m] + dline
                        first_moves = [usi_m]
                    elif cand_len == best_len:
                        first_moves.append(usi_m)
                elif st == "depth-limit":
                    unknown_reason = "depth-limit"

            if best_len is not None:
                return {
                    "status": "solved",
                    "mateIn": best_len,
                    "firstMoves": sorted(first_moves),
                    "solution": best_line,
                    "verification": {
                        "engine": "cshogi+exact-and-or",
                        "version": importlib.metadata.version("cshogi"),
                        "method": "exact-and-or",
                        "shortestVerified": True,
                        "firstMovesVerified": True,
                        "noMateProven": False,
                        "searchedNodes": self.nodes,
                        "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                    },
                }

            if unknown_reason is None:
                return {
                    "status": "no-mate",
                    "verification": {
                        "engine": "cshogi+exact-and-or",
                        "version": importlib.metadata.version("cshogi"),
                        "method": "exact-and-or",
                        "shortestVerified": True,
                        "firstMovesVerified": True,
                        "noMateProven": True,
                        "searchedNodes": self.nodes,
                        "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                    },
                }

        return {
            "status": "depth-limit",
            "verification": {
                "engine": "cshogi+exact-and-or",
                "version": importlib.metadata.version("cshogi"),
                "method": "exact-and-or",
                "shortestVerified": False,
                "firstMovesVerified": False,
                "noMateProven": False,
                "searchedNodes": self.nodes,
                "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
            },
        }


def reconstruct_optimal_pv(
    effective_sfen: str,
    mate_in: int,
    rules: str = "all-defenses",
    max_nodes: int = 80_000,
) -> list[str] | None:
    """
    指定手数 mate_in の強制詰み局面について、攻め方最短・玉方最長の代表手順を再構築する。
    cshogi.DfPn.get_pv() は手数一致でも途中応手が最長でない場合があるため、各手番で最適手を選択する。
    """
    b = cshogi.Board(effective_sfen)
    line: list[str] = []
    for idx in range(mate_in):
        rem = mate_in - idx
        if idx % 2 == 0:
            chosen: str | None = None
            for m in b.legal_moves:
                b.push(m)
                if b.is_check():
                    st = _check_mate_within(
                        b, rem - 1, rules, is_defender_turn=True, max_nodes=max_nodes
                    )
                    if st == "mate":
                        chosen = cshogi.move_to_usi(m)
                        break
                b.pop()
            if chosen is None:
                return None
            line.append(chosen)
        else:
            chosen = None
            for m in get_effective_defense_moves(b, rules):
                b.push(m)
                if rem <= 3:
                    chosen = cshogi.move_to_usi(m)
                    break
                st = _check_mate_within(
                    b, rem - 3, rules, is_defender_turn=False, max_nodes=max_nodes
                )
                if st == "no-mate-within":
                    chosen = cshogi.move_to_usi(m)
                    break
                b.pop()
            if chosen is None:
                return None
            line.append(chosen)
    return line


def verify_tsume_dfpn(
    sfen: str,
    max_depth: int = 21,
    max_nodes: int = 500_000,
    find_all_first_moves: bool = True,
) -> dict[str, Any]:
    """
    cshogi.DfPn の反復深化（depth = 1, 3, 5, ..., max_depth）により、
    all-defenses ルールでの最短詰み手数・全最短初手・不詰を検証する。

    cshogi 1.3.3 の DfPn 仕様（実機検証済み）:
      - `result == MATE (1)`: `max_depth` 以内の強制詰みを証明。
      - `result == NO_MATE (2)`: 深さ上限・ノード上限に一度も到達せず反証木が閉じた完全な不詰証明。
      - `result == UNKNOWN (0)`: 深さ上限到達、または `searched_node >= max_search_node` による未確定。
      - 単一の深い `max_depth` 呼び出しでは `get_pv` が最短手数より長い手順を返すことがあるため、
        `d = 1, 3, ..., max_depth` の反復深化が必須。
      - `d <= 5` でノード上限に収まる場合は `ExactAndOrVerifier` の方が最短・最長・全初手を厳密保証できる。
    """
    t0 = time.perf_counter()
    board = cshogi.Board(sfen)
    ver = importlib.metadata.version("cshogi")
    if not safe_is_ok(board):
        return {"status": "invalid-position"}

    defender = 1 - board.turn
    if checking_squares(board, defender):
        return {"status": "invalid-position"}

    total_nodes = 0
    shortest_certain = True
    notes: list[str] = []

    for d in range(1, max_depth + 1, 2):
        dp = cshogi.DfPn()
        dp.set_max_depth(d)
        dp.set_max_search_node(max_nodes)
        found = dp.search(board)
        total_nodes += dp.searched_node

        if found and dp.result == dp.MATE:
            pv = [cshogi.move_to_usi(m) for m in dp.get_pv(board)]
            # Reconstruct minimax-optimal (attacker-shortest / defender-longest) PV when d >= 3
            if d >= 3 and len(pv) == d:
                opt_pv = reconstruct_optimal_pv(sfen, d, "all-defenses", max_nodes=min(max_nodes, 80_000))
                if opt_pv is not None:
                    pv = opt_pv
            # If PV length < d, an earlier depth failed to find this shorter mate -> shortest not proven!
            if len(pv) != d:
                shortest_certain = False
                notes.append(f"pv length {len(pv)} != iterative depth {d}")
            first_moves: list[str] = []
            fm_verified = False
            depth_limited_unknowns = 0

            if find_all_first_moves:
                fm_verified = True
                for m in board.legal_moves:
                    board.push(m)
                    if board.is_check():
                        if d == 1:
                            if len(list(board.legal_moves)) == 0:
                                first_moves.append(cshogi.move_to_usi(m))
                        else:
                            dp_sub = cshogi.DfPn()
                            dp_sub.set_max_depth(d - 1)
                            dp_sub.set_max_search_node(max_nodes)
                            r_sub = dp_sub.search_andnode(board)
                            total_nodes += dp_sub.searched_node
                            if r_sub and dp_sub.result == dp_sub.MATE:
                                first_moves.append(cshogi.move_to_usi(m))
                            elif dp_sub.result == dp_sub.NO_MATE:
                                # Unconditionally disproven (no mate at any depth)
                                pass
                            else:
                                # result == UNKNOWN (depth-limit or node-limit)
                                if dp_sub.searched_node >= max_nodes:
                                    fm_verified = False
                                    notes.append(
                                        f"child {cshogi.move_to_usi(m)} hit node limit ({dp_sub.searched_node}/{max_nodes})"
                                    )
                                else:
                                    depth_limited_unknowns += 1
                    board.pop()
                first_moves = sorted(set(first_moves))
                if not first_moves:
                    # Never claim firstMovesVerified=True when falling back to PV!
                    fm_verified = False
                    if pv:
                        first_moves = [pv[0]]
                        notes.append("firstMoves fallback to pv[0]; not fully verified")
                elif pv and pv[0] not in first_moves:
                    fm_verified = False
                    notes.append(f"pv[0] ({pv[0]}) missing from enumerated firstMoves")
            elif pv:
                first_moves = [pv[0]]

            return {
                "status": "solved",
                "mateIn": d,
                "firstMoves": first_moves,
                "solution": pv,
                "verification": {
                    "engine": "cshogi.DfPn",
                    "version": ver,
                    "method": "iterative-deepening-dfpn",
                    "forcedMateProven": True,
                    "shortestVerified": shortest_certain,
                    "firstMovesVerified": fm_verified and shortest_certain,
                    "noMateProven": False,
                    "searchedNodes": total_nodes,
                    "depthLimitedUnknownChildren": depth_limited_unknowns,
                    "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                    **({"note": "; ".join(notes)} if notes else {}),
                },
            }

        if dp.result == dp.NO_MATE:
            return {
                "status": "no-mate",
                "verification": {
                    "engine": "cshogi.DfPn",
                    "version": ver,
                    "method": "iterative-deepening-dfpn",
                    "forcedMateProven": False,
                    "shortestVerified": True,
                    "firstMovesVerified": True,
                    "noMateProven": True,
                    "searchedNodes": total_nodes,
                    "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
                },
            }

        if dp.searched_node >= max_nodes:
            # Node limit hit at depth d -> cannot guarantee shorter mate doesn't exist
            shortest_certain = False
            break

    return {
        "status": "depth-limit" if shortest_certain else "node-limit",
        "verification": {
            "engine": "cshogi.DfPn",
            "version": ver,
            "method": "iterative-deepening-dfpn",
            "forcedMateProven": False,
            "shortestVerified": False,
            "firstMovesVerified": False,
            "noMateProven": False,
            "searchedNodes": total_nodes,
            "elapsedMs": round((time.perf_counter() - t0) * 1000, 3),
        },
    }


def verify_tsume_position(
    sfen: str,
    rules: str = "all-defenses",
    fill_defender_hand: bool = True,
    max_depth: int = 15,
    max_nodes: int = 300_000,
) -> dict[str, Any]:
    effective_sfen = fill_defender_hand_sfen(sfen) if fill_defender_hand else sfen
    if rules == "tsume":
        verifier = ExactAndOrVerifier(rules="tsume", max_nodes=max_nodes)
        res = verifier.solve(effective_sfen, max_depth=max_depth)
        res["effectiveSfen"] = effective_sfen
        return res

    # For all-defenses: use exact AND/OR for <= 5 plies (guarantees longest defense line),
    # and iterative-deepening DfPn for deeper plies.
    if max_depth <= 5:
        verifier = ExactAndOrVerifier(rules="all-defenses", max_nodes=max_nodes)
        res = verifier.solve(effective_sfen, max_depth=max_depth)
        res["effectiveSfen"] = effective_sfen
        return res

    res = verify_tsume_dfpn(
        effective_sfen,
        max_depth=max_depth,
        max_nodes=max_nodes,
        find_all_first_moves=True,
    )
    res["effectiveSfen"] = effective_sfen
    return res


def _attacker_hand_dict(board: cshogi.Board, attacker: int) -> dict[str, int]:
    h = board.pieces_in_hand[attacker]
    return {
        "P": int(h[cshogi.HPAWN]),
        "L": int(h[cshogi.HLANCE]),
        "N": int(h[cshogi.HKNIGHT]),
        "S": int(h[cshogi.HSILVER]),
        "G": int(h[cshogi.HGOLD]),
        "B": int(h[cshogi.HBISHOP]),
        "R": int(h[cshogi.HROOK]),
    }


def _check_mate_within(
    board: cshogi.Board,
    rem_ply: int,
    rules: str,
    is_defender_turn: bool,
    max_nodes: int = 50_000,
) -> str:
    """
    外部エンジンで残手数 rem_ply 以内の強制詰みの有無を判定する。
    返り値: "mate" | "no-mate-within" | "unverified"
    """
    if rem_ply == 0:
        if not is_defender_turn:
            return "no-mate-within"
        if not board.is_check():
            return "no-mate-within"
        return "mate" if len(get_effective_defense_moves(board, rules)) == 0 else "no-mate-within"

    if rules == "tsume" or rem_ply <= 4:
        v = ExactAndOrVerifier(rules=rules, max_nodes=max_nodes)
        b_copy = board.copy()
        if is_defender_turn:
            st, _, _ = v._defend(b_copy, rem_ply, set())
        else:
            st, _, _ = v._attack(b_copy, rem_ply, set())
        if st == "mate":
            return "mate"
        if st in ("no-mate", "depth-limit"):
            return "no-mate-within"
        return "unverified"

    dp = cshogi.DfPn()
    dp.set_max_depth(rem_ply)
    dp.set_max_search_node(max_nodes)
    ok = dp.search_andnode(board) if is_defender_turn else dp.search(board)
    if ok and dp.result == dp.MATE:
        return "mate"
    if dp.result == dp.NO_MATE:
        return "no-mate-within"
    if dp.searched_node >= max_nodes:
        return "unverified"
    return "no-mate-within"


def _validate_line(
    start_board: cshogi.Board,
    line: list[str],
    expected_len: int,
    rules: str,
    label: str,
    expected_hand: dict[str, int] | None = None,
) -> list[str]:
    issues: list[str] = []
    if len(line) != expected_len:
        issues.append(f"{label}: line length {len(line)} != mateIn {expected_len}")
    if expected_len % 2 != 1 or expected_len <= 0:
        issues.append(f"{label}: mateIn must be positive odd integer, got {expected_len}")
    board = start_board.copy()
    attacker_turn = board.turn
    for idx, usi in enumerate(line):
        legal_set = set(get_legal_moves_usi(board))
        if usi not in legal_set:
            issues.append(f"{label} ply {idx + 1}: illegal move {usi}")
            return issues
        board.push_usi(usi)
        if idx % 2 == 0:
            if not board.is_check():
                issues.append(f"{label} ply {idx + 1}: attacker move {usi} is not a check")
        else:
            if board.turn != attacker_turn:
                issues.append(f"{label} ply {idx + 1}: unexpected turn after defender move")
    if not issues:
        if not board.is_check():
            issues.append(f"{label}: final position is not in check")
        else:
            rem_def = get_effective_defense_moves(board, rules)
            if len(rem_def) != 0:
                issues.append(
                    f"{label}: final position has {len(rem_def)} remaining effective defenses: "
                    f"{[cshogi.move_to_usi(m) for m in rem_def[:5]]}"
                )
        if expected_hand is not None:
            actual_hand = _attacker_hand_dict(board, attacker_turn)
            if actual_hand != expected_hand:
                issues.append(
                    f"{label}: remainingAttackerHand mismatch: actual={actual_hand}, claimed={expected_hand}"
                )
    return issues


def validate_solver_answer(
    sfen: str,
    answer: dict[str, Any],
    fill_defender_hand: bool = True,
    rules: str = "all-defenses",
    check_optimality: bool = True,
    optimality_max_nodes: int = 40_000,
) -> dict[str, Any]:
    """
    TS ソルバーが出力した解答（status, mateIn, solution, firstMoves, remainingAttackerHand,
    solutions, variations 等）を外部エンジン（cshogi）上で独立検証する（Section 2.3 & 2.4）。
    """
    status = answer.get("status")
    if status != "solved":
        return {
            "valid": True,
            "checked": False,
            "optimalityStatus": "not-applicable",
            "note": f"non-solved status: {status}",
        }

    effective_sfen = fill_defender_hand_sfen(sfen) if fill_defender_hand else sfen
    board = cshogi.Board(effective_sfen)
    if not safe_is_ok(board):
        return {
            "valid": False,
            "checked": True,
            "issues": [f"invalid effective SFEN: {effective_sfen}"],
            "optimalityStatus": "mismatch",
            "effectiveSfen": effective_sfen,
        }

    solution = answer.get("solution")
    mate_in = answer.get("mateIn")
    first_moves = answer.get("firstMoves")
    rem_hand = answer.get("remainingAttackerHand")
    issues: list[str] = []

    if not isinstance(solution, list) or not all(isinstance(x, str) for x in solution):
        issues.append("solution must be a list of USI strings")
        return {
            "valid": False,
            "checked": True,
            "issues": issues,
            "optimalityStatus": "mismatch",
            "effectiveSfen": effective_sfen,
        }
    if not isinstance(mate_in, int):
        issues.append(f"mateIn must be integer, got {mate_in!r}")
        return {
            "valid": False,
            "checked": True,
            "issues": issues,
            "optimalityStatus": "mismatch",
            "effectiveSfen": effective_sfen,
        }

    if isinstance(first_moves, list) and solution:
        if solution[0] not in first_moves:
            issues.append(f"solution[0] ({solution[0]}) is not in firstMoves ({first_moves})")

    expected_hand = rem_hand if isinstance(rem_hand, dict) else None
    issues.extend(_validate_line(board, solution, mate_in, rules, "solution", expected_hand))

    # 2.3 Intermediate minimax optimality (attacker-shortest & defender-longest)
    optimality_status = "unverified"
    optimality_issues: list[str] = []
    optimality_unverified_reasons: list[str] = []

    if not issues and check_optimality:
        b_walk = board.copy()
        any_unverified = False
        for idx, usi in enumerate(solution):
            rem_ply = mate_in - idx
            if idx % 2 == 0:
                # Attacker node: verify no shorter mate in rem_ply - 2
                if rem_ply >= 3:
                    shorter = _check_mate_within(
                        b_walk, rem_ply - 2, rules, is_defender_turn=False, max_nodes=optimality_max_nodes
                    )
                    if shorter == "mate":
                        optimality_issues.append(
                            f"ply {idx + 1}: shorter mate exists within {rem_ply - 2} ply before {usi}"
                        )
                    elif shorter == "unverified":
                        any_unverified = True
                        optimality_unverified_reasons.append(
                            f"ply {idx + 1}: could not disprove shorter mate in {rem_ply - 2} ply within budget"
                        )
                b_walk.push_usi(usi)
                # After attacker move: verify forced mate within rem_ply - 1
                forced = _check_mate_within(
                    b_walk, rem_ply - 1, rules, is_defender_turn=True, max_nodes=optimality_max_nodes
                )
                if forced == "no-mate-within":
                    optimality_issues.append(
                        f"ply {idx + 1}: move {usi} does not force mate within {rem_ply - 1} ply"
                    )
                elif forced == "unverified":
                    any_unverified = True
                    optimality_unverified_reasons.append(
                        f"ply {idx + 1}: forced-mate check after {usi} hit budget"
                    )
            else:
                # Defender node: verify chosen reply survives at least rem_ply - 1 (no faster mate in rem_ply - 3)
                # (Since forced mate within rem_ply was just checked above, no reply can survive > rem_ply - 1)
                b_walk.push_usi(usi)
                if rem_ply >= 4:
                    faster = _check_mate_within(
                        b_walk, rem_ply - 3, rules, is_defender_turn=False, max_nodes=optimality_max_nodes
                    )
                    if faster == "mate":
                        optimality_issues.append(
                            f"ply {idx + 1}: defender reply {usi} is not longest (allows mate in {rem_ply - 3} ply)"
                        )
                    elif faster == "unverified":
                        any_unverified = True
                        optimality_unverified_reasons.append(
                            f"ply {idx + 1}: defender-longest check after {usi} hit budget"
                        )

        if optimality_issues:
            optimality_status = "mismatch"
            issues.extend(optimality_issues)
        elif any_unverified:
            optimality_status = "unverified"
        else:
            optimality_status = "verified"

    # 2.4 Validate `solutions` & `variations` if present
    variations_validation: dict[str, Any] | None = None
    has_solutions = "solutions" in answer and answer.get("solutions") is not None
    has_variations = "variations" in answer and answer.get("variations") is not None
    if has_solutions or has_variations:
        var_issues: list[str] = []
        unverified_parts: list[str] = []
        checked_solutions = 0
        checked_variations = 0

        if has_solutions:
            sols = answer["solutions"]
            if not isinstance(sols, list) or len(sols) == 0:
                var_issues.append("solutions must be a non-empty list")
            else:
                seen_fms: list[str] = []
                for si, entry in enumerate(sols):
                    if not isinstance(entry, dict):
                        var_issues.append(f"solutions[{si}] must be object")
                        continue
                    fm = entry.get("firstMove")
                    em = entry.get("mateIn")
                    el = entry.get("line")
                    eh = entry.get("remainingAttackerHand")
                    if not isinstance(fm, str) or not isinstance(em, int) or not isinstance(el, list):
                        var_issues.append(f"solutions[{si}] missing required fields")
                        continue
                    if em != mate_in:
                        var_issues.append(f"solutions[{si}].mateIn ({em}) != mateIn ({mate_in})")
                    if not el or el[0] != fm:
                        var_issues.append(f"solutions[{si}].line[0] != firstMove ({fm})")
                    seen_fms.append(fm)
                    var_issues.extend(
                        _validate_line(
                            board,
                            el,
                            em,
                            rules,
                            f"solutions[{si}]",
                            eh if isinstance(eh, dict) else None,
                        )
                    )
                    checked_solutions += 1
                if isinstance(first_moves, list) and sorted(set(seen_fms)) != sorted(set(first_moves)):
                    var_issues.append(
                        f"solutions firstMoves {sorted(set(seen_fms))} != firstMoves {sorted(set(first_moves))}"
                    )

        if has_variations and solution:
            vars_list = answer["variations"]
            if not isinstance(vars_list, list):
                var_issues.append("variations must be a list")
            else:
                b_after1 = board.copy()
                try:
                    b_after1.push_usi(solution[0])
                    expected_replies = sorted(
                        cshogi.move_to_usi(m) for m in get_effective_defense_moves(b_after1, rules)
                    )
                except Exception as e:
                    expected_replies = []
                    var_issues.append(f"could not apply solution[0] for variations check: {e}")

                actual_replies: list[str] = []
                for vi, v_entry in enumerate(vars_list):
                    if not isinstance(v_entry, dict):
                        var_issues.append(f"variations[{vi}] must be object")
                        continue
                    rep = v_entry.get("reply")
                    vm = v_entry.get("mateIn")
                    vl = v_entry.get("line")
                    vh = v_entry.get("remainingAttackerHand")
                    if not isinstance(rep, str) or not isinstance(vm, int) or not isinstance(vl, list):
                        var_issues.append(f"variations[{vi}] missing required fields")
                        continue
                    actual_replies.append(rep)
                    if vm > mate_in:
                        var_issues.append(f"variations[{vi}].mateIn ({vm}) > top mateIn ({mate_in})")
                    if len(vl) < 2 or vl[0] != solution[0] or vl[1] != rep:
                        var_issues.append(
                            f"variations[{vi}].line must start with [{solution[0]}, {rep}], got {vl[:2]}"
                        )
                    var_issues.extend(
                        _validate_line(
                            board,
                            vl,
                            vm,
                            rules,
                            f"variations[{vi}]",
                            vh if isinstance(vh, dict) else None,
                        )
                    )
                    checked_variations += 1

                if sorted(set(actual_replies)) != expected_replies:
                    var_issues.append(
                        f"variations replies mismatch: expected={expected_replies}, actual={sorted(set(actual_replies))}"
                    )
                if len(actual_replies) != len(set(actual_replies)):
                    var_issues.append("variations contains duplicate replies")

        if var_issues:
            issues.extend(var_issues)
        unverified_parts.append("deeper-ply sub-variations beyond root defender replies are not emitted by Solve")
        variations_validation = {
            "checked": True,
            "valid": len(var_issues) == 0,
            "checkedSolutions": checked_solutions,
            "checkedVariations": checked_variations,
            "unverifiedParts": unverified_parts,
            "issues": var_issues,
        }

    return {
        "valid": len(issues) == 0,
        "checked": True,
        "issues": issues,
        "optimalityStatus": optimality_status,
        "optimalityUnverifiedReasons": optimality_unverified_reasons,
        "variationsValidation": variations_validation,
        "effectiveSfen": effective_sfen,
    }


def analyze_position(sfen: str, moves: list[str] | None = None, cross_check_pyshogi: bool = True) -> dict[str, Any]:
    board = cshogi.Board(sfen)
    legal_moves = get_legal_moves_usi(board)
    checking_moves = get_checking_moves_usi(board)
    is_chk = bool(board.is_check())
    defense_moves = legal_moves if is_chk else []
    is_mate = is_chk and len(legal_moves) == 0

    pyshogi_diff: dict[str, Any] | None = None
    if cross_check_pyshogi and python_shogi is not None:
        try:
            sb = python_shogi.Board(sfen)
            py_legal = sorted(m.usi() for m in sb.legal_moves)
            if py_legal != legal_moves:
                pyshogi_diff = {
                    "onlyInCshogi": sorted(set(legal_moves) - set(py_legal)),
                    "onlyInPythonShogi": sorted(set(py_legal) - set(legal_moves)),
                }
        except Exception as e:
            pyshogi_diff = {"error": str(e)}

    applied: list[dict[str, Any]] = []
    if moves:
        b_copy = board.copy()
        for m_usi in moves:
            if m_usi not in set(get_legal_moves_usi(b_copy)):
                applied.append({"move": m_usi, "legal": False})
                break
            b_copy.push_usi(m_usi)
            state = board_to_dict(b_copy)
            applied.append({"move": m_usi, "legal": True, **state})

    return {
        "sfen": sfen,
        "isOk": bool(safe_is_ok(board)),
        "isCheck": is_chk,
        "isCheckmate": is_mate,
        "legalMoves": legal_moves,
        "checkingMoves": checking_moves,
        "defenseMoves": defense_moves,
        "applied": applied,
        "pythonShogiChecked": bool(cross_check_pyshogi and python_shogi is not None),
        "pythonShogiDiff": pyshogi_diff,
    }


def generate_rule_positions(seed: int = 42) -> list[dict[str, Any]]:
    """固定シードで多様なルール検証局面（ランダム対局・王手抽出・詰将棋・エッジケース）を生成する。"""
    rng = random.Random(seed)
    positions: list[dict[str, Any]] = []
    seen: set[str] = set()

    def add_pos(pid: str, sfen: str, tags: list[str], sample_moves: list[str] | None = None) -> None:
        key = " ".join(sfen.split()[:3])
        if key in seen:
            return
        board = cshogi.Board(sfen)
        if not safe_is_ok(board):
            return
        seen.add(key)
        legal = get_legal_moves_usi(board)
        if sample_moves is None:
            # Pick up to 3 deterministic sample legal moves (prefer capture/drop/promote if present)
            picked: list[str] = []
            for pred in (
                lambda u: u.endswith("+"),
                lambda u: "*" in u,
                lambda u: True,
            ):
                for u in legal:
                    if pred(u) and u not in picked:
                        picked.append(u)
                        break
            sample_moves = picked[:3]
        positions.append(
            {
                "id": pid,
                "sfen": sfen,
                "tags": tags,
                "sampleMoves": sample_moves,
            }
        )

    # 1) Hand-crafted rule focus positions (all 17 focus areas in Section 4.1)
    crafted = [
        ("rule-startpos", "lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1", ["opening", "movement"]),
        ("rule-sliders-blockers", "4k4/4p4/2b3r2/4P4/1L2R2B1/4s4/9/9/4K4 b - 1", ["slider-blocker", "movement"]),
        ("rule-promo-choices-b", "4k4/2P2L3/3S1B1R1/6N2/7N1/9/9/9/4K4 b - 1", ["promotion", "forced-promotion"]),
        ("rule-promo-choices-w", "4k4/9/9/9/7n1/6n2/3s1b1r1/2p2l3/4K4 w - 1", ["promotion", "forced-promotion", "white-turn"]),
        ("rule-nifu-immobile-b", "4k4/9/9/4P4/9/9/9/9/4K4 b PLN 1", ["nifu", "immobile-drop"]),
        ("rule-nifu-immobile-w", "4k4/9/9/4p4/9/9/9/9/4K4 w pln 1", ["nifu", "immobile-drop", "white-turn"]),
        ("rule-drop-pawn-mate-dual", "3lkl3/9/4GB3/9/9/9/9/9/4K4 b P 1", ["drop-pawn-mate", "dual-king"]),
        ("rule-drop-pawn-mate-single", "3lkl3/9/4GB3/9/9/9/9/9/9 b P 1", ["drop-pawn-mate", "single-king"]),
        ("rule-drop-pawn-nonmate-pin", "3lkl3/3s5/4GB3/9/9/9/9/9/4K4 b P 1", ["drop-pawn-mate", "pin"]),
        ("rule-pin-own-king", "4k4/9/9/9/4r4/9/9/4G4/4K4 b - 1", ["pin", "king-safety"]),
        ("rule-discovered-double-check", "4k4/9/4S4/9/4R4/9/9/9/4K4 b - 1", ["discovered-check", "double-check"]),
        ("rule-in-check-double", "4k4/9/6B2/9/4R4/5g3/9/9/4K4 w G 1", ["in-check", "double-check", "king-escape"]),
        ("rule-in-check-interpose", "4k4/3s5/5g3/9/4R4/9/9/9/4K4 w PG 1", ["in-check", "drop-interposition", "move-interposition", "capture-checker"]),
        ("rule-counter-check", "4k4/9/4K4/9/4R4/9/9/9/9 w G 1", ["in-check", "counter-check", "dual-king"]),
        ("rule-single-king-mate1", "4k4/9/5B3/9/9/9/9/9/9 b G 1", ["single-king", "tsume"]),
        ("rule-single-king-checkmated", "4k4/4G4/5B3/9/9/9/9/9/9 w - 1", ["single-king", "checkmate"]),
        ("rule-white-attacker-single", "9/9/9/9/9/9/5b3/9/4K4 w g 1", ["single-king", "white-turn", "tsume"]),
        ("rule-promoted-pieces-all", "4k4/9/1+P+L+N+S+B+R2/9/9/9/1+p+l+n+s+b+r2/9/4K4 b - 1", ["promoted-pieces", "movement"]),
        ("rule-white-in-check-capture", "4k4/4G4/3s5/9/9/9/9/9/4K4 w - 1", ["in-check", "capture-checker", "white-turn"]),
        ("rule-black-in-check-move-interpose", "4k4/9/9/9/4r4/9/3S5/9/4K4 b P 1", ["in-check", "move-interposition", "drop-interposition"]),
    ]
    for pid, sfen, tags in crafted:
        add_pos(pid, sfen, tags)

    # 2) Random legal playouts from startpos (fixed seed) -> opening, middlegame, endgame, in-check
    opening_n = 0
    midgame_n = 0
    endgame_n = 0
    incheck_n = 0
    for game_idx in range(40):
        b = cshogi.Board()
        for ply in range(1, 140):
            moves = list(b.legal_moves)
            if not moves:
                if b.is_check() and incheck_n < 15:
                    add_pos(f"rule-rand-checkmate-{game_idx}-{ply}", b.sfen(), ["random-playout", "checkmate"])
                    incheck_n += 1
                break
            m = rng.choice(moves)
            b.push(m)
            if b.is_check() and incheck_n < 15:
                add_pos(f"rule-rand-check-{game_idx}-{ply}", b.sfen(), ["random-playout", "in-check"])
                incheck_n += 1
            elif 6 <= ply <= 16 and opening_n < 8 and rng.random() < 0.08:
                add_pos(f"rule-rand-open-{game_idx}-{ply}", b.sfen(), ["random-playout", "opening"])
                opening_n += 1
            elif 40 <= ply <= 75 and midgame_n < 12 and rng.random() < 0.06:
                add_pos(f"rule-rand-mid-{game_idx}-{ply}", b.sfen(), ["random-playout", "middlegame"])
                midgame_n += 1
            elif 95 <= ply <= 135 and endgame_n < 12 and rng.random() < 0.06:
                add_pos(f"rule-rand-end-{game_idx}-{ply}", b.sfen(), ["random-playout", "endgame"])
                endgame_n += 1
        if opening_n >= 8 and midgame_n >= 12 and endgame_n >= 12 and incheck_n >= 15:
            break

    return positions


def main() -> None:
    parser = argparse.ArgumentParser(description="External shogi engine adapter (cshogi / python-shogi)")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("info")

    p_fill = sub.add_parser("fill-hand")
    p_fill.add_argument("--sfen", required=True)

    p_analyze = sub.add_parser("analyze")
    p_analyze.add_argument("--no-pyshogi", action="store_true")

    sub.add_parser("verify-tsume")
    sub.add_parser("validate-solution")

    p_gen = sub.add_parser("generate-rule-positions")
    p_gen.add_argument("--seed", type=int, default=42)

    args = parser.parse_args()

    if args.cmd == "info":
        info = {
            "python": sys.version.split()[0],
            "cshogi": importlib.metadata.version("cshogi"),
            "pythonShogi": importlib.metadata.version("python-shogi") if python_shogi else None,
        }
        print(json.dumps(info, ensure_ascii=False))
        return

    if args.cmd == "fill-hand":
        print(json.dumps({"sfen": fill_defender_hand_sfen(args.sfen)}, ensure_ascii=False))
        return

    if args.cmd == "generate-rule-positions":
        print(json.dumps(generate_rule_positions(args.seed), ensure_ascii=False))
        return

    payload = json.loads(sys.stdin.read())

    if args.cmd == "analyze":
        results = [
            analyze_position(
                item["sfen"],
                item.get("moves"),
                cross_check_pyshogi=not args.no_pyshogi,
            )
            for item in payload
        ]
        print(json.dumps(results, ensure_ascii=False))
        return

    if args.cmd == "verify-tsume":
        results = [
            verify_tsume_position(
                item["sfen"],
                rules=item.get("rules", "all-defenses"),
                fill_defender_hand=item.get("fillDefenderHand", True),
                max_depth=item.get("maxDepth", 15),
                max_nodes=item.get("maxNodes", 300_000),
            )
            for item in payload
        ]
        print(json.dumps(results, ensure_ascii=False))
        return

    if args.cmd == "validate-solution":
        results = [
            validate_solver_answer(
                item["sfen"],
                item["answer"],
                fill_defender_hand=item.get("fillDefenderHand", True),
                rules=item.get("rules", "all-defenses"),
            )
            for item in payload
        ]
        print(json.dumps(results, ensure_ascii=False))
        return


if __name__ == "__main__":
    main()
