#!/usr/bin/env python3
"""Import FreeTCF Writing (Tâche 1–3) JSON exports from browser subagent logs into db/writing/."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from pdf_to_json import rebuild_catalog

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_WRITING_DIR = ROOT_DIR / "db" / "writing"
BRAIN_DIR = Path.home() / ".gemini" / "antigravity" / "brain"

TASK_META = {
    1: {
        "title": "Tâche 1 — Messages & Emails",
        "code": "OP-FREETCF-W-T1",
        "wordMin": 60,
        "wordMax": 120,
    },
    2: {
        "title": "Tâche 2 — Articles, Stories & Letters",
        "code": "OP-FREETCF-W-T2",
        "wordMin": 120,
        "wordMax": 150,
    },
    3: {
        "title": "Tâche 3 — Document Synthesis & Opinion",
        "code": "OP-FREETCF-W-T3",
        "wordMin": 120,
        "wordMax": 180,
    },
}


def extract_json_from_log(subagent_id: str) -> list[dict[str, Any]]:
    log_dir = BRAIN_DIR / subagent_id / ".system_generated" / "logs"
    best: list[dict[str, Any]] = []
    for fname in ("transcript_full.jsonl", "transcript.jsonl"):
        p = log_dir / fname
        if not p.exists():
            continue
        lines = p.read_text(encoding="utf-8", errors="ignore").splitlines()
        for raw_line in lines:
            if "paperId" not in raw_line:
                continue
            try:
                entry = json.loads(raw_line)
            except Exception:
                continue
            for part in _iter_strings(entry):
                if '"paperId"' not in part:
                    continue
                s = part.find("[")
                e = part.rfind("]")
                if s != -1 and e > s:
                    try:
                        parsed = json.loads(part[s : e + 1])
                        if (
                            isinstance(parsed, list)
                            and len(parsed) > len(best)
                            and isinstance(parsed[0], dict)
                            and "paperId" in parsed[0]
                        ):
                            best = parsed
                    except Exception:
                        pass
        if best:
            return best
    raise RuntimeError(f"Could not extract JSON array from subagent {subagent_id} logs")


def _iter_strings(obj: Any):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, list):
        for item in obj:
            yield from _iter_strings(item)
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from _iter_strings(v)


def save_writing_task(task_num: int, raw_items: list[dict[str, Any]]) -> Path:
    meta = TASK_META[task_num]
    DB_WRITING_DIR.mkdir(parents=True, exist_ok=True)
    questions: list[dict[str, Any]] = []

    for idx, item in enumerate(raw_items, 1):
        wmin = int(item.get("wordMin") or meta["wordMin"])
        wmax = int(item.get("wordMax") or meta["wordMax"])
        questions.append(
            {
                "id": f"EE-T{task_num}-Q{idx}",
                "num": idx,
                "task": task_num,
                "level": f"T{task_num}",
                "points": 0,
                "paperId": str(item.get("paperId") or "").strip(),
                "category": str(item.get("category") or "").strip(),
                "seenCount": int(item.get("seenCount") or 0),
                "tags": [str(t).strip() for t in (item.get("tags") or []) if str(t).strip()],
                "title": str(item.get("title") or "").strip(),
                "titleEn": str(item.get("titleEn") or "").strip(),
                "prompt": str(item.get("prompt") or "").strip(),
                "promptEn": str(item.get("promptEn") or "").strip(),
                "doc1": str(item.get("doc1") or "").strip(),
                "doc1En": str(item.get("doc1En") or "").strip(),
                "doc2": str(item.get("doc2") or "").strip(),
                "doc2En": str(item.get("doc2En") or "").strip(),
                "wordMin": wmin,
                "wordMax": wmax,
            }
        )

    payload = {
        "id": f"freetcf_writing_task{task_num}",
        "section": "writing",
        "task": task_num,
        "title": meta["title"],
        "code": meta["code"],
        "sourcePdf": "",
        "sourceUrl": f"https://freetcf.com/writing?mode=bank&tache={task_num}",
        "wordMin": meta["wordMin"],
        "wordMax": meta["wordMax"],
        "questionCount": len(questions),
        "levels": [f"T{task_num}"],
        "questions": questions,
    }

    out_path = DB_WRITING_DIR / f"freetcf_writing_task{task_num}.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {out_path.relative_to(ROOT_DIR)} ({len(questions)} topics)")
    rebuild_catalog()
    return out_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Import Writing Task 1-3 from subagent log.")
    parser.add_argument("subagent_id")
    parser.add_argument("task_num", type=int, choices=[1, 2, 3])
    args = parser.parse_args()
    items = extract_json_from_log(args.subagent_id)
    save_writing_task(args.task_num, items)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
