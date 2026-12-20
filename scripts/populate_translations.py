"""Populate missing English translations across db/listening and db/reading JSON files."""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import pathlib
import re
import sys
import threading
import time
from typing import Any

import requests

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE_PATH = ROOT / "scripts" / ".en_cache.json"
API_URL = "https://translate.googleapis.com/translate_a/single"

SEP_TEMPLATE = "\n\n<<<TCFSEG{idx}>>>\n\n"
SEP_RE = re.compile(r"<<<\s*TCFSEG\s*(\d+)\s*>>>")


def translate_single(text: str, session: requests.Session) -> str:
    """Translate a single French string to English via Google GTX."""
    if not text.strip():
        return ""
    for attempt in range(4):
        try:
            res = session.post(
                API_URL,
                params={"client": "gtx", "sl": "fr", "tl": "en", "dt": "t"},
                data={"q": text},
                timeout=20,
            )
            if res.status_code == 200:
                payload = res.json()
                return "".join(seg[0] for seg in payload[0] if seg and seg[0]).strip()
            if res.status_code in (429, 500, 502, 503):
                time.sleep(1.5 * (attempt + 1))
                continue
        except Exception:
            time.sleep(1.0 * (attempt + 1))
    return ""


def translate_batch(batch: list[str], session: requests.Session) -> dict[str, str]:
    """Translate a batch of unique French strings using indexed markers, with single fallback."""
    if not batch:
        return {}
    if len(batch) == 1:
        return {batch[0]: translate_single(batch[0], session)}

    pieces: list[str] = []
    for i, item in enumerate(batch):
        pieces.append(f"<<<TCFSEG{i}>>>\n{item}")
    joined = "\n\n".join(pieces)

    for attempt in range(3):
        try:
            res = session.post(
                API_URL,
                params={"client": "gtx", "sl": "fr", "tl": "en", "dt": "t"},
                data={"q": joined},
                timeout=25,
            )
            if res.status_code == 200:
                payload = res.json()
                full_out = "".join(seg[0] for seg in payload[0] if seg and seg[0])
                matches = list(SEP_RE.finditer(full_out))
                if len(matches) == len(batch) and [int(m.group(1)) for m in matches] == list(range(len(batch))):
                    result: dict[str, str] = {}
                    for i, m in enumerate(matches):
                        start = m.end()
                        end = matches[i + 1].start() if i + 1 < len(matches) else len(full_out)
                        result[batch[i]] = full_out[start:end].strip()
                    return result
                break
            if res.status_code in (429, 500, 502, 503):
                time.sleep(1.5 * (attempt + 1))
                continue
        except Exception:
            time.sleep(1.0 * (attempt + 1))

    # Fallback: split into halves or single items to preserve 100% alignment
    if len(batch) > 4:
        mid = len(batch) // 2
        out = translate_batch(batch[:mid], session)
        out.update(translate_batch(batch[mid:], session))
        return out
    return {item: translate_single(item, session) for item in batch}


def collect_missing_strings(files: list[pathlib.Path]) -> list[str]:
    """Collect unique non-empty French strings missing an English translation."""
    seen: set[str] = set()
    ordered: list[str] = []
    for fpath in files:
        data = json.loads(fpath.read_text(encoding="utf-8"))
        for q in data.get("questions", []):
            for fr_k, en_k in (
                ("prompt", "promptEn"),
                ("passage", "passageEn"),
                ("transcript", "transcriptEn"),
                ("spokenQuestion", "spokenQuestionEn"),
                ("title", "titleEn"),
                ("doc1", "doc1En"),
                ("doc2", "doc2En"),
                ("modelAnswer", "modelAnswerEn"),
            ):
                fr = (q.get(fr_k) or "").strip()
                en = (q.get(en_k) or "").strip()
                if fr and not en and fr not in seen:
                    seen.add(fr)
                    ordered.append(fr)
            for opt in q.get("options", []):
                fr = (opt.get("fr") or "").strip()
                en = (opt.get("en") or "").strip()
                if fr and not en and fr not in seen:
                    seen.add(fr)
                    ordered.append(fr)
    return ordered


def chunk_strings(items: list[str], max_chars: int = 1200, max_items: int = 8) -> list[list[str]]:
    """Group strings into character-bounded batches."""
    batches: list[list[str]] = []
    cur: list[str] = []
    cur_len = 0
    for item in items:
        cost = len(item) + 20
        if cur and (cur_len + cost > max_chars or len(cur) >= max_items):
            batches.append(cur)
            cur = [item]
            cur_len = cost
        else:
            cur.append(item)
            cur_len += cost
    if cur:
        batches.append(cur)
    return batches


def apply_translations(files: list[pathlib.Path], cache: dict[str, str]) -> int:
    """Write cached English translations back into test JSON files and update catalog."""
    updated_fields = 0
    file_has_en: dict[str, bool] = {}

    for fpath in files:
        data = json.loads(fpath.read_text(encoding="utf-8"))
        changed = False
        any_en = False
        for q in data.get("questions", []):
            for fr_k, en_k in (
                ("prompt", "promptEn"),
                ("passage", "passageEn"),
                ("transcript", "transcriptEn"),
                ("spokenQuestion", "spokenQuestionEn"),
                ("title", "titleEn"),
                ("doc1", "doc1En"),
                ("doc2", "doc2En"),
                ("modelAnswer", "modelAnswerEn"),
            ):
                fr = (q.get(fr_k) or "").strip()
                en = (q.get(en_k) or "").strip()
                if fr and not en and cache.get(fr):
                    q[en_k] = cache[fr]
                    changed = True
                    updated_fields += 1
                if (q.get(en_k) or "").strip():
                    any_en = True
            for opt in q.get("options", []):
                fr = (opt.get("fr") or "").strip()
                en = (opt.get("en") or "").strip()
                if fr and not en and cache.get(fr):
                    opt["en"] = cache[fr]
                    changed = True
                    updated_fields += 1
                if (opt.get("en") or "").strip():
                    any_en = True
        if changed:
            fpath.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        rel = fpath.relative_to(ROOT).as_posix()
        file_has_en[rel] = any_en

    catalog_path = ROOT / "db" / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    cat_changed = False
    for entry in catalog.get("tests", []):
        rel = entry.get("file", "")
        if rel in file_has_en and entry.get("hasTranslations") != file_has_en[rel]:
            entry["hasTranslations"] = file_has_en[rel]
            cat_changed = True
    if cat_changed:
        catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    return updated_fields


_WORKER_TRANSLATION = None


def _init_argos(delay_sec: float = 0.0) -> None:
    """Initialize Argos Translate model once per worker process."""
    global _WORKER_TRANSLATION
    if _WORKER_TRANSLATION is not None:
        return
    if delay_sec:
        time.sleep(delay_sec)
    import argostranslate.translate

    langs = argostranslate.translate.get_installed_languages()
    fr_lang = next(x for x in langs if x.code == "fr")
    en_lang = next(x for x in langs if x.code == "en")
    _WORKER_TRANSLATION = fr_lang.get_translation(en_lang)
    # Warm stanza pipeline once inside this worker under lock/stagger
    _WORKER_TRANSLATION.translate("Bonjour.")


def _offline_worker(text: str) -> tuple[str, str]:
    """Translate a single string offline in a worker process."""
    return (text, translate_offline(text, _WORKER_TRANSLATION))


def translate_offline(text: str, translator: Any = None) -> str:
    """Translate text offline using Argos Translate, preserving line breaks."""
    if translator is None:
        import argostranslate.translate

        def _tx(s: str) -> str:
            return argostranslate.translate.translate(s, "fr", "en").strip()
    else:
        def _tx(s: str) -> str:
            return translator.translate(s).strip()

    lines = text.splitlines()
    if len(lines) <= 1:
        return _tx(text)
    return "\n".join(_tx(ln) if ln.strip() else "" for ln in lines).strip()


def _offline_chunk_task(args_tuple: tuple[int, list[str]]) -> list[tuple[str, str]]:
    """Worker task that translates a chunk cleanly with staggered init."""
    idx, items = args_tuple
    _init_argos(delay_sec=(idx % 4) * 1.5 if idx < 4 else 0.0)
    return [_offline_worker(item) for item in items]


def main() -> int:
    parser = argparse.ArgumentParser(description="Populate English translations for TCF DB.")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--limit", type=int, default=0, help="Limit unique strings (for testing)")
    parser.add_argument("--offline", action="store_true", help="Use local Argos Translate FR->EN model")
    args = parser.parse_args()

    files = (
        sorted((ROOT / "db" / "listening").glob("*.json"))
        + sorted((ROOT / "db" / "reading").glob("*.json"))
        + sorted((ROOT / "db" / "writing").glob("*.json"))
        + sorted((ROOT / "db" / "speaking").glob("*.json"))
    )
    cache: dict[str, str] = {}
    if CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))

    missing = [s for s in collect_missing_strings(files) if not cache.get(s)]
    if args.limit > 0:
        missing = missing[: args.limit]
    print(f"Missing unique strings to translate: {len(missing)} (cached: {len(cache)})", flush=True)

    if missing and args.offline:
        # Warm once sequentially first so stanza resources are cached cleanly on disk
        translate_offline("Bonjour.")
        groups = [missing[i : i + 100] for i in range(0, len(missing), 100)]
        done = 0
        with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:
            for chunk_res in pool.map(_offline_chunk_task, list(enumerate(groups))):
                for item, en in chunk_res:
                    if en:
                        cache[item] = en
                    done += 1
                CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
                print(f"Offline progress: {done}/{len(missing)} ({len(cache)} cached)", flush=True)
    elif missing:
        batches = chunk_strings(missing)
        print(f"Prepared {len(batches)} batches across {args.workers} workers.", flush=True)
        lock = threading.Lock()
        done_batches = 0
        tls = threading.local()

        def worker(batch: list[str]) -> dict[str, str]:
            if not hasattr(tls, "session"):
                tls.session = requests.Session()
            return translate_batch(batch, tls.session)

        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
            futures = [pool.submit(worker, b) for b in batches]
            for fut in concurrent.futures.as_completed(futures):
                res = fut.result()
                with lock:
                    for k, v in res.items():
                        if v:
                            cache[k] = v
                    done_batches += 1
                    if done_batches % 20 == 0 or done_batches == len(batches):
                        CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
                        print(f"Progress: {done_batches}/{len(batches)} batches ({len(cache)} cached)", flush=True)

    updated = apply_translations(files, cache)
    remaining = len(collect_missing_strings(files))
    print(f"Applied {updated} translations to JSON files. Remaining missing strings: {remaining}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
