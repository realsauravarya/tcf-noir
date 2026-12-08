#!/usr/bin/env python3
"""
Convert TCF Listening / Reading PDF test sheets into structured JSON DB files
and rebuild `db/catalog.json`.

Usage:
  python scripts/pdf_to_json.py pdfs/listening/tcfcan_listening_set_1.pdf --section listening
  python scripts/pdf_to_json.py --sync
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from pypdf import PdfReader

ROOT_DIR = Path(__file__).resolve().parent.parent
PDFS_DIR = ROOT_DIR / "pdfs"
DB_DIR = ROOT_DIR / "db"
CATALOG_PATH = DB_DIR / "catalog.json"

LEVEL_POINTS = {
    "A1": 3,
    "A2": 9,
    "B1": 15,
    "B2": 21,
    "C1": 26,
    "C2": 33,
}

LEVEL_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"]

HEADER_FOOTER_RE = re.compile(r"^.*\s·\sPage\s+\d+\s+of\s+\d+\s*$")
LEVEL_RE = re.compile(r"^(?:Level|Section)\s+(A1|A2|B1|B2|C1|C2)\b")
QUESTION_RE = re.compile(r"^Question\s+(\d+)(?:\s*\(([^)]+)\))?\s+(.*)$")
OPTION_RE = re.compile(r"^([A-D])\.\s*(.*)$")


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def infer_level_from_num(num: int) -> str:
    if num <= 4:
        return "A1"
    if num <= 10:
        return "A2"
    if num <= 19:
        return "B1"
    if num <= 29:
        return "B2"
    if num <= 35:
        return "C1"
    return "C2"


def points_for_question(num: int, level: str) -> int:
    if level in LEVEL_POINTS:
        return LEVEL_POINTS[level]
    return LEVEL_POINTS[infer_level_from_num(num)]


def extract_pdf_lines(pdf_path: Path) -> list[str]:
    reader = PdfReader(str(pdf_path))
    lines: list[str] = []
    for page in reader.pages:
        raw = page.extract_text() or ""
        for line in raw.splitlines():
            stripped = line.strip()
            if not stripped or HEADER_FOOTER_RE.match(stripped):
                continue
            lines.append(stripped)
    return lines


def parse_questions(lines: list[str], prefix_id: str) -> tuple[str, str, list[dict[str, Any]]]:
    title = ""
    source = ""
    current_level = ""
    questions: list[dict[str, Any]] = []
    current_q: dict[str, Any] | None = None
    mode: str | None = None  # "prompt" | "scene" | "transcript" | "spoken" | "passage" | "option"
    current_opt_key: str | None = None

    def flush_question() -> None:
        nonlocal current_q, current_opt_key, mode
        if current_q is not None:
            for opt in current_q["options"]:
                opt["fr"] = clean_text(opt["fr"])
            for field in ("prompt", "scene", "transcript", "spokenQuestion", "passage"):
                current_q[field] = clean_text(current_q[field])
            questions.append(current_q)
        current_q = None
        current_opt_key = None
        mode = None

    for idx, line in enumerate(lines):
        if idx == 0 and not LEVEL_RE.match(line) and not QUESTION_RE.match(line):
            title = line
            continue
        if idx in (1, 2) and line.startswith("Source:"):
            source = line
            continue

        lvl_match = LEVEL_RE.match(line)
        if lvl_match:
            current_level = lvl_match.group(1)
            continue

        q_match = QUESTION_RE.match(line)
        if q_match:
            flush_question()
            num = int(q_match.group(1))
            qid = (q_match.group(2) or f"{prefix_id}-Q{num}").strip()
            lvl = current_level or infer_level_from_num(num)
            current_q = {
                "id": qid,
                "num": num,
                "level": lvl,
                "points": points_for_question(num, lvl),
                "prompt": q_match.group(3).strip(),
                "promptEn": "",
                "scene": "",
                "passage": "",
                "passageEn": "",
                "transcript": "",
                "transcriptEn": "",
                "spokenQuestion": "",
                "spokenQuestionEn": "",
                "options": [],
                "correct": "",
            }
            mode = "prompt"
            continue

        if current_q is None:
            continue

        # Field prefixes
        if line.startswith("Image:"):
            current_q["scene"] = line[len("Image:") :].strip()
            mode = "scene"
            continue
        if line.startswith("Image & Audio:") or line.startswith("Audio:"):
            sep = line.find(":")
            current_q["transcript"] = line[sep + 1 :].strip()
            mode = "transcript"
            continue
        if line.startswith("Question audio :"):
            val = line[len("Question audio :") :].strip().strip("«»").strip()
            current_q["spokenQuestion"] = val
            mode = "spoken"
            continue
        if line.startswith("Transcript :"):
            current_q["transcript"] = line[len("Transcript :") :].strip()
            mode = "transcript"
            continue
        if line.startswith("Passage :") or line.startswith("Texte :"):
            sep = line.find(":")
            current_q["passage"] = line[sep + 1 :].strip()
            mode = "passage"
            continue

        opt_match = OPTION_RE.match(line)
        if opt_match:
            key = opt_match.group(1)
            text = opt_match.group(2)
            is_correct = "✓ Correct" in text
            text = text.replace("✓ Correct", "").strip()
            current_q["options"].append({"key": key, "fr": text, "en": ""})
            if is_correct:
                current_q["correct"] = key
            current_opt_key = key
            mode = "option"
            continue

        if line == "✓ Correct" and current_opt_key:
            current_q["correct"] = current_opt_key
            continue

        # Continuation lines
        if mode == "option" and current_q["options"]:
            if "✓ Correct" in line:
                current_q["correct"] = current_q["options"][-1]["key"]
                line = line.replace("✓ Correct", "").strip()
            if line:
                current_q["options"][-1]["fr"] += " " + line
        elif mode == "transcript":
            current_q["transcript"] += " " + line
        elif mode == "spoken":
            current_q["spokenQuestion"] += " " + line.strip("«»").strip()
        elif mode == "scene":
            current_q["scene"] += " " + line
        elif mode == "passage":
            current_q["passage"] += " " + line
        elif mode == "prompt":
            if not line.startswith("options)"):
                current_q["prompt"] += " " + line

    flush_question()
    return title, source, questions


def merge_existing_translations(
    questions: list[dict[str, Any]], existing_path: Path
) -> list[dict[str, Any]]:
    if not existing_path.exists():
        return questions
    try:
        old_data = json.loads(existing_path.read_text(encoding="utf-8"))
    except Exception:
        return questions

    old_by_id = {q["id"]: q for q in old_data.get("questions", [])}
    for q in questions:
        old = old_by_id.get(q["id"])
        if not old:
            continue
        for field in ("promptEn", "passageEn", "transcriptEn", "spokenQuestionEn"):
            if old.get(field) and not q.get(field):
                q[field] = old[field]
        old_opts = {o["key"]: o for o in old.get("options", [])}
        for opt in q["options"]:
            old_opt = old_opts.get(opt["key"])
            if old_opt and old_opt.get("en") and not opt.get("en"):
                opt["en"] = old_opt["en"]
        # Preserve refined French text if translations were anchored to it
        for field in ("prompt", "scene", "passage", "transcript", "spokenQuestion"):
            if old.get(field) and not q.get(field):
                q[field] = old[field]
    return questions


def convert_pdf(
    pdf_path: Path,
    section: str,
    title_override: str | None = None,
    code_override: str | None = None,
) -> Path:
    slug = pdf_path.stem.lower().replace(" ", "_")
    prefix = re.sub(r"[^A-Z0-9]", "", slug.upper())[:6] or "TST"
    lines = extract_pdf_lines(pdf_path)
    parsed_title, source_line, questions = parse_questions(lines, prefix)

    out_dir = DB_DIR / section
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{slug}.json"

    questions = merge_existing_translations(questions, out_path)

    existing_meta: dict[str, Any] = {}
    if out_path.exists():
        try:
            existing_meta = json.loads(out_path.read_text(encoding="utf-8"))
        except Exception:
            existing_meta = {}

    title = title_override or existing_meta.get("title") or parsed_title or pdf_path.stem
    code = code_override or existing_meta.get("code") or f"OP-{section.upper()[:3]}-{slug.upper()[:10]}"
    source_url = existing_meta.get("sourceUrl") or source_line

    payload = {
        "id": slug,
        "section": section,
        "title": title,
        "code": code,
        "sourcePdf": str(pdf_path.relative_to(ROOT_DIR)).replace("\\", "/")
        if pdf_path.is_relative_to(ROOT_DIR)
        else pdf_path.name,
        "sourceUrl": source_url,
        "questionCount": len(questions),
        "levels": [lvl for lvl in LEVEL_ORDER if any(q["level"] == lvl for q in questions)],
        "questions": questions,
    }

    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Converted {pdf_path.name} -> {out_path.relative_to(ROOT_DIR)} ({len(questions)} questions)")
    return out_path


def _catalog_sort_key(path: Path) -> tuple[int, int, str]:
    stem = path.stem.lower()
    m = re.search(r"_free(\d+)$", stem)
    if m:
        return (0, int(m.group(1)), stem)
    m = re.search(r"_(?:test|task)(\d+)$", stem)
    if m:
        return (1, int(m.group(1)), stem)
    return (2, 0, stem)


def rebuild_catalog() -> None:
    tests: list[dict[str, Any]] = []
    for section in ("listening", "reading", "writing", "speaking"):
        sec_dir = DB_DIR / section
        if not sec_dir.exists():
            continue
        for json_path in sorted(sec_dir.glob("*.json"), key=_catalog_sort_key):
            data = json.loads(json_path.read_text(encoding="utf-8"))
            questions = data.get("questions", [])
            has_translations = any(
                q.get("promptEn")
                or q.get("doc1En")
                or q.get("doc2En")
                or any(o.get("en") for o in q.get("options", []))
                for q in questions
            )
            tests.append(
                {
                    "id": data["id"],
                    "section": section,
                    "title": data.get("title", json_path.stem),
                    "code": data.get("code", json_path.stem.upper()),
                    "sourceUrl": data.get("sourceUrl", ""),
                    "sourcePdf": data.get("sourcePdf", ""),
                    "questionCount": len(questions),
                    "levels": data.get("levels", []),
                    "hasTranslations": has_translations,
                    "file": f"db/{section}/{json_path.name}",
                }
            )

    CATALOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    CATALOG_PATH.write_text(
        json.dumps({"version": 1, "tests": tests}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Catalog updated: {CATALOG_PATH.relative_to(ROOT_DIR)} ({len(tests)} tests)")


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert TCF PDF tests into JSON DB files.")
    parser.add_argument("pdf", nargs="?", help="Path to a PDF file to convert")
    parser.add_argument("--section", choices=["listening", "reading"], default="listening")
    parser.add_argument("--title", help="Optional display title override")
    parser.add_argument("--code", help="Optional tactical code override")
    parser.add_argument(
        "--sync",
        action="store_true",
        help="Scan pdfs/listening/*.pdf and pdfs/reading/*.pdf and rebuild db/catalog.json",
    )
    args = parser.parse_args()

    if args.sync:
        for section in ("listening", "reading"):
            sec_pdf_dir = PDFS_DIR / section
            if sec_pdf_dir.exists():
                for pdf_file in sorted(sec_pdf_dir.glob("*.pdf")):
                    convert_pdf(pdf_file, section)
        rebuild_catalog()
        return

    if not args.pdf:
        parser.error("Provide a PDF path or pass --sync")

    convert_pdf(Path(args.pdf).resolve(), args.section, args.title, args.code)
    rebuild_catalog()


if __name__ == "__main__":
    main()
