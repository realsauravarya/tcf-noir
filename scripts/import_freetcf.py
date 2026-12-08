#!/usr/bin/env python3
"""
Import FreeTCF Listening test JSON exports into `db/listening/` and rebuild `db/catalog.json`.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from pdf_to_json import LEVEL_POINTS, infer_level_from_num, rebuild_catalog

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_DIR = ROOT_DIR / "db"
DB_LISTENING_DIR = DB_DIR / "listening"

TS_PREFIX_RE = re.compile(r"^\d+:\d+\s*")
TR_PREFIX_RE = re.compile(r"^Translation:\s*", re.IGNORECASE)


def clean_transcript_lines(lines: list[str] | str) -> tuple[str, str]:
    """Strip timestamps and split off the trailing spoken question on B1-C2 items."""
    if isinstance(lines, str):
        return lines.strip(), ""
    cleaned = [TS_PREFIX_RE.sub("", line).strip() for line in lines if line.strip()]
    if not cleaned:
        return "", ""
    return " ".join(cleaned), ""


def build_test_payload(
    paper_id: str,
    title: str,
    code: str,
    raw_questions: list[dict[str, Any]],
    translations_by_num: dict[int, dict[str, Any]] | None = None,
    section: str = "listening",
) -> dict[str, Any]:
    translations_by_num = translations_by_num or {}
    sec = "reading" if section == "reading" else "listening"
    id_prefix = "CE-" if sec == "reading" else ""
    questions: list[dict[str, Any]] = []

    for item in raw_questions:
        num = int(item.get("num") or item.get("qnumber"))
        level = infer_level_from_num(num)
        points = LEVEL_POINTS[level]

        raw_lines = item.get("transcript", [])
        cleaned_lines = (
            [TS_PREFIX_RE.sub("", ln).strip() for ln in raw_lines if str(ln).strip()]
            if isinstance(raw_lines, list)
            else ([raw_lines.strip()] if raw_lines else [])
        )

        # For Listening Q9-Q39 (or B1-C2), the last transcript line on FreeTCF is usually the spoken question
        spoken_q = "" if sec == "reading" else item.get("spokenQuestion", "")
        if sec == "reading":
            transcript_text = ""
        elif not spoken_q and num >= 9 and len(cleaned_lines) >= 2:
            spoken_q = cleaned_lines[-1]
            transcript_text = " ".join(cleaned_lines[:-1])
        else:
            transcript_text = " ".join(cleaned_lines)

        raw_opts = item.get("options", {})
        if isinstance(raw_opts, dict):
            opt_list = [
                {"key": k, "fr": str(raw_opts[k]).strip() or k, "en": ""}
                for k in ("A", "B", "C", "D")
                if k in raw_opts
            ]
        elif isinstance(raw_opts, list) and raw_opts and "letter" in raw_opts[0]:
            opt_list = [
                {"key": o["letter"], "fr": str(o.get("text", "")).strip() or o["letter"], "en": str(o.get("en", "")).strip()}
                for o in raw_opts
            ]
        else:
            opt_list = raw_opts

        tr = translations_by_num.get(num, {})
        tr_opts = {o["key"]: o.get("en", "") for o in tr.get("options", [])}
        for o in opt_list:
            if not o.get("en") and o["key"] in tr_opts:
                o["en"] = tr_opts[o["key"]]
            # For Q1-Q8 audio-only options where FreeTCF button only says "A".."D",
            # pull full French option text from translation map if available
            if o["fr"] == o["key"] and tr_opts:
                for src_o in tr.get("options", []):
                    if src_o["key"] == o["key"] and src_o.get("fr"):
                        o["fr"] = src_o["fr"]

        raw_prompt_en = item.get("promptEn") or item.get("prompt_translation") or tr.get("promptEn", "")
        prompt_en = TR_PREFIX_RE.sub("", str(raw_prompt_en)).strip()
        passage = (item.get("passage") or "").strip()
        passage_en = (item.get("passageEn") or tr.get("passageEn", "")).strip()
        correct = (item.get("correct") or item.get("correct_answer") or "").strip()

        questions.append(
            {
                "id": f"{id_prefix}{paper_id.upper()}-Q{num}",
                "num": num,
                "level": level,
                "points": points,
                "prompt": (item.get("prompt") or "").strip(),
                "promptEn": prompt_en,
                "scene": item.get("scene") or tr.get("scene", ""),
                "imageUrl": item.get("imageUrl") or "",
                "audioUrl": "" if sec == "reading" else (item.get("audioUrl") or ""),
                "passage": passage,
                "passageEn": passage_en,
                "transcript": transcript_text,
                "transcriptEn": "" if sec == "reading" else (item.get("transcriptEn") or tr.get("transcriptEn", "")),
                "spokenQuestion": spoken_q,
                "spokenQuestionEn": "" if sec == "reading" else (item.get("spokenQuestionEn") or tr.get("spokenQuestionEn", "")),
                "options": opt_list,
                "correct": correct,
            }
        )

    return {
        "id": f"freetcf_{sec}_{paper_id}",
        "section": sec,
        "title": title,
        "code": code,
        "sourcePdf": "",
        "sourceUrl": f"https://freetcf.com/question?pageType=learn-test&category={sec}&paperId={paper_id}&qnumber=1",
        "questionCount": len(questions),
        "levels": ["A1", "A2", "B1", "B2", "C1", "C2"],
        "questions": questions,
    }


def save_freetcf_test(
    paper_id: str,
    title: str,
    code: str,
    raw_questions: list[dict[str, Any]],
    translations_by_num: dict[int, dict[str, Any]] | None = None,
    section: str = "listening",
) -> Path:
    sec = "reading" if section == "reading" else "listening"
    out_dir = DB_DIR / sec
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = build_test_payload(
        paper_id, title, code, raw_questions, translations_by_num, section=sec
    )
    out_path = out_dir / f"freetcf_{sec}_{paper_id}.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {out_path.relative_to(ROOT_DIR)} ({len(payload['questions'])} questions)")
    rebuild_catalog()
    return out_path
