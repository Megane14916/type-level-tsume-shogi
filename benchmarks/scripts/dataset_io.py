#!/usr/bin/env python3
"""
OS 非依存のデータセット JSON 出力・SHA-256 計算の共通ヘルパー。

TypeScript 側 (`benchmarks/scripts/hashes.ts` の `sha256NormalizedFile`) と完全に同一の方式:
  - UTF-8 として解釈したテキストの CRLF (`\r\n`) を LF (`\n`) に正規化
  - 正規化後の UTF-8 バイト列に対して SHA-256 を計算
  - JSON 書き出し時は必ず LF (`newline="\n"`) で出力
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any


def normalize_lf_bytes(raw: bytes) -> bytes:
    """CRLF (`\r\n`) を LF (`\n`) に正規化した UTF-8 バイト列を返す。"""
    return raw.decode("utf-8").replace("\r\n", "\n").encode("utf-8")


def sha256_normalized_bytes(raw: bytes) -> str:
    """LF 正規化済み UTF-8 バイト列の SHA-256（小文字 16 進 64 桁）を返す。"""
    return hashlib.sha256(normalize_lf_bytes(raw)).hexdigest()


def sha256_normalized_file(path: Path | str) -> str:
    """ファイル内容の CRLF を LF に正規化した UTF-8 バイト列から SHA-256 を計算する。"""
    return sha256_normalized_bytes(Path(path).read_bytes())


def write_json_lf(path: Path | str, data: Any) -> None:
    """JSON ファイルを UTF-8 / LF (`newline="\n"`) で統一出力する。"""
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    with open(Path(path), "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python benchmarks/scripts/dataset_io.py <file>", file=sys.stderr)
        sys.exit(1)
    print(sha256_normalized_file(sys.argv[1]))
