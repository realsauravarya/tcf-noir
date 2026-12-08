#!/usr/bin/env python3
"""
Extract a 39-question JSON array from a browser subagent's transcript_full.jsonl
and import it into db/listening/ via import_freetcf.save_freetcf_test.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_freetcf import save_freetcf_test

BRAIN_DIR = Path(r"C:\Users\Main\.gemini\antigravity\brain")


def find_strings(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from find_strings(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from find_strings(v)


def extract_from_log(subagent_id: str, marker: str = "") -> list[dict]:
    log_path = BRAIN_DIR / subagent_id / ".system_generated" / "logs" / "transcript_full.jsonl"
    lines = log_path.read_text(encoding="utf-8").splitlines()
    for ln in reversed(lines[-20:]):
        if marker and marker not in ln:
            continue
        data = json.loads(ln)
        for s in find_strings(data):
            if marker and marker not in s:
                continue
            dec = json.JSONDecoder()
            idx = 0
            while True:
                pos = s.find("[", idx)
                if pos == -1:
                    break
                try:
                    arr, end = dec.raw_decode(s, pos)
                    if (
                        isinstance(arr, list)
                        and len(arr) == 39
                        and all(isinstance(x, dict) and ("num" in x or "qnumber" in x) for x in arr)
                    ):
                        return arr
                    idx = end
                except Exception:
                    idx = pos + 1
    raise RuntimeError(f"Could not find 39-question array in {log_path} (marker={marker!r})")


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser(
        description="Import a 39-question array from a subagent transcript log."
    )
    parser.add_argument("subagent_id")
    parser.add_argument("paper_id")
    parser.add_argument("title")
    parser.add_argument("code")
    parser.add_argument("--marker", default="")
    parser.add_argument("--section", choices=("listening", "reading"), default="listening")
    args = parser.parse_args()
    arr = extract_from_log(args.subagent_id, args.marker)
    save_freetcf_test(args.paper_id, args.title, args.code, arr, section=args.section)


if __name__ == "__main__":
    main()
