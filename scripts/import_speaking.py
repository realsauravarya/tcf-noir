#!/usr/bin/env python3
"""Import FreeTCF Speaking (Tâche 1–3) JSON exports from browser subagent logs into db/speaking/."""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from pdf_to_json import rebuild_catalog

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_SPEAKING_DIR = ROOT_DIR / "db" / "speaking"
BRAIN_DIR = Path.home() / ".gemini" / "antigravity" / "brain"

TASK_META = {
    1: {
        "title": "Tâche 1 — Entretien dirigé (Introduction)",
        "code": "OP-FREETCF-S-T1",
        "prepSeconds": 0,
        "speakSeconds": 120,
        "durationLabel": "About 2 min",
    },
    2: {
        "title": "Tâche 2 — Exercice en interaction (Ask Questions)",
        "code": "OP-FREETCF-S-T2",
        "prepSeconds": 120,
        "speakSeconds": 210,
        "durationLabel": "2 min prep + 3 min 30 s",
    },
    3: {
        "title": "Tâche 3 — Point de vue (Give Your Opinion)",
        "code": "OP-FREETCF-S-T3",
        "prepSeconds": 0,
        "speakSeconds": 270,
        "durationLabel": "About 4 min 30 s",
    },
}


def _iter_strings(obj: Any):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, list):
        for item in obj:
            yield from _iter_strings(item)
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from _iter_strings(v)


def extract_json_arrays_from_log(subagent_id: str) -> list[dict[str, Any]]:
    """Extract and merge all speaking JSON arrays found in sandbox outputs or subagent logs."""
    merged_by_key: dict[str, dict[str, Any]] = {}

    def _absorb(parsed: Any) -> None:
        if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict) and "prompt" in parsed[0]:
            for item in parsed:
                uid = str(item.get("uuid") or "").strip()
                key = uid or f"{item.get('category','')}|{item.get('prompt','')}"
                if key:
                    merged_by_key[key] = item

    def _step_num(p: Path) -> int:
        m = re.search(r"(\d+)", p.stem)
        return int(m.group(1)) if m else 0

    outputs_dir = BRAIN_DIR / subagent_id / "browser_sandbox" / "outputs"
    if outputs_dir.exists():
        for jf in sorted(outputs_dir.glob("*.json"), key=_step_num):
            try:
                raw_text = jf.read_text(encoding="utf-8", errors="ignore").strip()
                obj = json.loads(raw_text)
                _absorb(obj)
                for part in _iter_strings(obj):
                    if "prompt" not in part:
                        continue
                    s = part.find("[")
                    e = part.rfind("]")
                    if s != -1 and e > s:
                        try:
                            _absorb(json.loads(part[s : e + 1]))
                        except Exception:
                            pass
            except Exception:
                pass
        if merged_by_key:
            return list(merged_by_key.values())

    log_dir = BRAIN_DIR / subagent_id / ".system_generated" / "logs"

    for fname in ("transcript_full.jsonl", "transcript.jsonl"):
        p = log_dir / fname
        if not p.exists():
            continue
        lines = p.read_text(encoding="utf-8", errors="ignore").splitlines()
        candidates: list[list[dict[str, Any]]] = []
        for raw_line in lines:
            if "prompt" not in raw_line:
                continue
            try:
                entry = json.loads(raw_line)
            except Exception:
                continue
            for part in _iter_strings(entry):
                if '"prompt"' not in part:
                    continue
                s = part.find("[")
                e = part.rfind("]")
                if s != -1 and e > s:
                    try:
                        parsed = json.loads(part[s : e + 1])
                        if (
                            isinstance(parsed, list)
                            and parsed
                            and isinstance(parsed[0], dict)
                            and "prompt" in parsed[0]
                        ):
                            candidates.append(parsed)
                    except Exception:
                        pass
        if candidates:
            # Prefer the largest single array if it looks complete, otherwise merge all unique items
            for arr in sorted(candidates, key=len, reverse=True):
                for item in arr:
                    uid = str(item.get("uuid") or "").strip()
                    key = uid or f"{item.get('category','')}|{item.get('prompt','')}"
                    if key and key not in seen_keys:
                        seen_keys.add(key)
                        merged.append(item)
            return merged
    raise RuntimeError(f"Could not extract JSON array from subagent {subagent_id} logs")


def save_speaking_task(task_num: int, raw_items: list[dict[str, Any]]) -> Path:
    meta = TASK_META[task_num]
    DB_SPEAKING_DIR.mkdir(parents=True, exist_ok=True)
    questions: list[dict[str, Any]] = []

    for idx, item in enumerate(raw_items, 1):
        raw_tags = [str(t).strip() for t in (item.get("tags") or []) if str(t).strip()]
        tags = [
            t for t in raw_tags
            if t.lower() not in ("to do", "practised") and not re.match(r"^Seen\s+\d+", t, re.I)
        ]
        prompt = str(item.get("prompt") or "").strip()
        m_rep = re.match(r"^(\d+\s+reported\s+this\s+month)\s+(.+)$", prompt, re.I | re.S)
        if m_rep:
            if m_rep.group(1) not in tags:
                tags.append(m_rep.group(1))
            prompt = m_rep.group(2).strip()
        frequent = bool(item.get("frequent", False)) or ("frequent" in [t.lower() for t in tags])
        questions.append(
            {
                "id": f"EO-T{task_num}-Q{idx}",
                "num": idx,
                "task": task_num,
                "level": f"T{task_num}",
                "points": 0,
                "uuid": str(item.get("uuid") or "").strip(),
                "paperId": str(item.get("paperId") or "").strip(),
                "group": str(item.get("group") or "").strip(),
                "category": str(item.get("category") or "").strip(),
                "seenCount": int(item.get("seenCount") or 0),
                "latestExam": str(item.get("latestExam") or "").strip(),
                "frequent": frequent,
                "tags": tags,
                "prompt": prompt,
                "promptEn": str(item.get("promptEn") or "").strip(),
                "prepSeconds": meta["prepSeconds"],
                "speakSeconds": meta["speakSeconds"],
            }
        )

    payload = {
        "id": f"freetcf_speaking_task{task_num}",
        "section": "speaking",
        "task": task_num,
        "title": meta["title"],
        "code": meta["code"],
        "sourcePdf": "",
        "sourceUrl": f"https://freetcf.com/speaking?mode=bank&tache={task_num}",
        "prepSeconds": meta["prepSeconds"],
        "speakSeconds": meta["speakSeconds"],
        "durationLabel": meta["durationLabel"],
        "questionCount": len(questions),
        "levels": [f"T{task_num}"],
        "questions": questions,
    }

    out_path = DB_SPEAKING_DIR / f"freetcf_speaking_task{task_num}.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {out_path.relative_to(ROOT_DIR)} ({len(questions)} topics)")
    rebuild_catalog()
    return out_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Import Speaking Task 1-3 from subagent logs.")
    parser.add_argument("task_num", type=int, choices=[1, 2, 3])
    parser.add_argument("subagent_ids", nargs="+")
    args = parser.parse_args()
    merged: list[dict[str, Any]] = []
    seen: set[str] = set()
    for sid in args.subagent_ids:
        for item in extract_json_arrays_from_log(sid):
            uid = str(item.get("uuid") or "").strip()
            key = uid or f"{item.get('category','')}|{item.get('prompt','')}"
            if key and key not in seen:
                seen.add(key)
                merged.append(item)
    save_speaking_task(args.task_num, merged)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
