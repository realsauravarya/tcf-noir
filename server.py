#!/usr/bin/env python3
"""TCF Noir Quiz backend API + local static server (pure Python stdlib + SQLite)."""
from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
DB_PATH = Path(os.environ.get("TCF_DB_PATH", str(DATA_DIR / "tcf_quiz.db")))
SESSION_COOKIE = "tcf_session"
SESSION_DAYS = 30
SUPERADMIN_EMAIL = "superadmin@superadmin.com"
SUPERADMIN_PASSWORD = "Secret55!69"
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
FORBIDDEN_PREFIXES = ("/data/", "/scripts/", "/.git/", "/pdfs/")
FORBIDDEN_FILES = ("/server.py", "/.gitignore")


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def iso_now() -> str:
    return utc_now().isoformat()


def hash_password(password: str, salt: bytes | None = None) -> str:
    if salt is None:
        salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, dk_hex = stored.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        with conn:
            yield conn
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                display_name TEXT NOT NULL DEFAULT '',
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS site_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS user_answers (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                question_uid TEXT NOT NULL,
                section TEXT NOT NULL,
                test_id TEXT NOT NULL,
                level TEXT NOT NULL DEFAULT '',
                points INTEGER NOT NULL DEFAULT 0,
                chosen TEXT NOT NULL,
                correct TEXT NOT NULL,
                is_correct INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 1,
                updated_at TEXT NOT NULL,
                PRIMARY KEY (user_id, question_uid)
            );
            CREATE TABLE IF NOT EXISTS user_tasks (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                topic_uid TEXT NOT NULL,
                section TEXT NOT NULL,
                task INTEGER NOT NULL DEFAULT 1,
                draft_text TEXT NOT NULL DEFAULT '',
                practised INTEGER NOT NULL DEFAULT 0,
                word_count INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL,
                PRIMARY KEY (user_id, topic_uid)
            );
            CREATE TABLE IF NOT EXISTS user_session_state (
                user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                state_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "role" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")
        if "is_active" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1")

        now = iso_now()
        conn.execute(
            "INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES ('registration_open', '1', ?)",
            (now,),
        )
        conn.execute(
            "INSERT OR IGNORE INTO site_settings (key, value, updated_at) VALUES ('maintenance_banner', '', ?)",
            (now,),
        )
        conn.execute(
            """
            INSERT INTO users (email, display_name, password_hash, role, is_active, created_at)
            VALUES (?, 'Superadmin', ?, 'superadmin', 1, ?)
            ON CONFLICT(email) DO UPDATE SET
                role = 'superadmin',
                is_active = 1,
                password_hash = excluded.password_hash
            """,
            (SUPERADMIN_EMAIL, hash_password(SUPERADMIN_PASSWORD), now),
        )


def get_site_settings(conn: sqlite3.Connection) -> dict[str, Any]:
    rows = {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM site_settings").fetchall()}
    return {
        "registrationOpen": rows.get("registration_open", "1") == "1",
        "maintenanceBanner": rows.get("maintenance_banner", ""),
    }


def serialize_user(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "email": row["email"],
        "displayName": row["display_name"],
        "role": row["role"] if "role" in row.keys() else "user",
        "isActive": bool(row["is_active"]) if "is_active" in row.keys() else True,
    }


def build_admin_overview(conn: sqlite3.Connection) -> dict[str, Any]:
    ans_map: dict[int, dict[str, int]] = {}
    for r in conn.execute(
        """
        SELECT user_id,
               COUNT(*) AS total,
               SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS correct,
               SUM(CASE WHEN is_correct = 0 THEN 1 ELSE 0 END) AS wrong,
               MAX(updated_at) AS last_at
        FROM user_answers
        GROUP BY user_id
        """
    ):
        ans_map[int(r["user_id"])] = {
            "total": int(r["total"] or 0),
            "correct": int(r["correct"] or 0),
            "wrong": int(r["wrong"] or 0),
            "lastAt": r["last_at"] or "",
        }

    task_map: dict[int, dict[str, Any]] = {}
    for r in conn.execute(
        """
        SELECT user_id,
               SUM(CASE WHEN section = 'writing' THEN 1 ELSE 0 END) AS writing_count,
               SUM(CASE WHEN section = 'speaking' THEN 1 ELSE 0 END) AS speaking_count,
               SUM(CASE WHEN practised = 1 THEN 1 ELSE 0 END) AS practised_count,
               MAX(updated_at) AS last_at
        FROM user_tasks
        GROUP BY user_id
        """
    ):
        task_map[int(r["user_id"])] = {
            "writing": int(r["writing_count"] or 0),
            "speaking": int(r["speaking_count"] or 0),
            "practised": int(r["practised_count"] or 0),
            "lastAt": r["last_at"] or "",
        }

    users = []
    total_answers = 0
    total_tasks = 0
    active_users = 0
    for u in conn.execute(
        "SELECT id, email, display_name, role, is_active, created_at FROM users ORDER BY id ASC"
    ):
        uid = int(u["id"])
        a = ans_map.get(uid, {"total": 0, "correct": 0, "wrong": 0, "lastAt": ""})
        t = task_map.get(uid, {"writing": 0, "speaking": 0, "practised": 0, "lastAt": ""})
        if u["is_active"]:
            active_users += 1
        total_answers += a["total"]
        total_tasks += t["writing"] + t["speaking"]
        last_active = max(a["lastAt"], t["lastAt"], u["created_at"])
        users.append(
            {
                "id": uid,
                "email": u["email"],
                "displayName": u["display_name"],
                "role": u["role"],
                "isActive": bool(u["is_active"]),
                "createdAt": u["created_at"],
                "lastActiveAt": last_active,
                "answeredCount": a["total"],
                "correctCount": a["correct"],
                "wrongCount": a["wrong"],
                "writingCount": t["writing"],
                "speakingCount": t["speaking"],
                "practisedCount": t["practised"],
            }
        )

    sessions_count = conn.execute(
        "SELECT COUNT(*) AS cnt FROM sessions WHERE expires_at >= ?", (iso_now(),)
    ).fetchone()["cnt"]

    return {
        "stats": {
            "totalUsers": len(users),
            "activeUsers": active_users,
            "totalAnswers": total_answers,
            "totalTasks": total_tasks,
            "activeSessions": int(sessions_count or 0),
        },
        "siteSettings": get_site_settings(conn),
        "users": users,
    }


def build_user_progress(conn: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    answers_by_key: dict[str, str] = {}
    wrong_keys: list[str] = []
    answer_meta: dict[str, dict[str, Any]] = {}

    for row in conn.execute(
        "SELECT question_uid, section, test_id, level, points, chosen, correct, is_correct, attempts, updated_at "
        "FROM user_answers WHERE user_id = ?",
        (user_id,),
    ):
        uid = row["question_uid"]
        answers_by_key[uid] = row["chosen"]
        if not row["is_correct"]:
            wrong_keys.append(uid)
        answer_meta[uid] = {
            "section": row["section"],
            "testId": row["test_id"],
            "level": row["level"],
            "points": row["points"],
            "chosen": row["chosen"],
            "correct": row["correct"],
            "isCorrect": bool(row["is_correct"]),
            "attempts": row["attempts"],
            "updatedAt": row["updated_at"],
        }

    writing_drafts: dict[str, str] = {}
    writing_done: dict[str, bool] = {}
    speaking_notes: dict[str, str] = {}
    speaking_done: dict[str, bool] = {}
    task_meta: dict[str, dict[str, Any]] = {}

    for row in conn.execute(
        "SELECT topic_uid, section, task, draft_text, practised, word_count, updated_at "
        "FROM user_tasks WHERE user_id = ?",
        (user_id,),
    ):
        uid = row["topic_uid"]
        sec = row["section"]
        if sec == "writing":
            if row["draft_text"]:
                writing_drafts[uid] = row["draft_text"]
            if row["practised"]:
                writing_done[uid] = True
        elif sec == "speaking":
            if row["draft_text"]:
                speaking_notes[uid] = row["draft_text"]
            if row["practised"]:
                speaking_done[uid] = True
        task_meta[uid] = {
            "section": sec,
            "task": row["task"],
            "practised": bool(row["practised"]),
            "wordCount": row["word_count"],
            "updatedAt": row["updated_at"],
        }

    resume_state = None
    st_row = conn.execute(
        "SELECT state_json FROM user_session_state WHERE user_id = ?", (user_id,)
    ).fetchone()
    if st_row:
        try:
            resume_state = json.loads(st_row["state_json"])
        except Exception:
            resume_state = None

    return {
        "answersByKey": answers_by_key,
        "wrongKeys": wrong_keys,
        "answerMeta": answer_meta,
        "writingDrafts": writing_drafts,
        "writingDone": writing_done,
        "speakingNotes": speaking_notes,
        "speakingDone": speaking_done,
        "taskMeta": task_meta,
        "resumeState": resume_state,
    }


def apply_guest_sync(conn: sqlite3.Connection, user_id: int, sync: dict[str, Any]) -> None:
    """Import guest localStorage progress when registering or first syncing."""
    now = iso_now()
    for uid, item in (sync.get("answers") or {}).items():
        if not isinstance(item, dict):
            continue
        chosen = str(item.get("chosen") or "").strip()
        correct = str(item.get("correct") or "").strip()
        if not uid or not chosen:
            continue
        conn.execute(
            """
            INSERT INTO user_answers
                (user_id, question_uid, section, test_id, level, points, chosen, correct, is_correct, attempts, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            ON CONFLICT(user_id, question_uid) DO NOTHING
            """,
            (
                user_id,
                str(uid),
                str(item.get("section") or "listening"),
                str(item.get("testId") or ""),
                str(item.get("level") or ""),
                int(item.get("points") or 0),
                chosen,
                correct,
                1 if chosen == correct else 0,
                now,
            ),
        )

    for sec, drafts_map, done_map in (
        ("writing", sync.get("writingDrafts") or {}, sync.get("writingDone") or {}),
        ("speaking", sync.get("speakingNotes") or {}, sync.get("speakingDone") or {}),
    ):
        all_uids = set(drafts_map.keys()) | set(done_map.keys())
        for uid in all_uids:
            draft = str(drafts_map.get(uid) or "")
            practised = 1 if done_map.get(uid) else 0
            if not draft.strip() and not practised:
                continue
            words = len([w for w in re.split(r"[\s'’\-]+", draft.strip()) if w]) if draft.strip() else 0
            task_num = 1
            m = re.search(r"task(\d+)", uid)
            if m:
                task_num = int(m.group(1))
            conn.execute(
                """
                INSERT INTO user_tasks (user_id, topic_uid, section, task, draft_text, practised, word_count, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, topic_uid) DO NOTHING
                """,
                (user_id, str(uid), sec, task_num, draft, practised, words, now),
            )


class QuizHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:
        pass

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 4_000_000:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _send_json(
        self,
        status: int,
        payload: dict[str, Any],
        extra_headers: list[tuple[str, str]] | None = None,
    ) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _cookie_header(self, token: str, max_age: int) -> tuple[str, str]:
        secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
        return (
            "Set-Cookie",
            f"{SESSION_COOKIE}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}{secure}",
        )

    def _get_session_user(self, conn: sqlite3.Connection) -> sqlite3.Row | None:
        cookie_hdr = self.headers.get("Cookie")
        if not cookie_hdr:
            return None
        c = SimpleCookie()
        try:
            c.load(cookie_hdr)
        except Exception:
            return None
        morsel = c.get(SESSION_COOKIE)
        if not morsel or not morsel.value:
            return None
        thash = hash_token(morsel.value)
        row = conn.execute(
            """
            SELECT u.id, u.email, u.display_name, u.role, u.is_active, s.expires_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (thash,),
        ).fetchone()
        if not row:
            return None
        if row["expires_at"] < iso_now() or not row["is_active"]:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (thash,))
            return None
        return row

    def _create_session(self, conn: sqlite3.Connection, user_id: int) -> str:
        token = secrets.token_urlsafe(32)
        expires = (utc_now() + timedelta(days=SESSION_DAYS)).isoformat()
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (hash_token(token), user_id, expires),
        )
        return token

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)

        if path == "/api/health":
            return self._send_json(HTTPStatus.OK, {"ok": True})

        if path == "/api/auth/me":
            with get_conn() as conn:
                user = self._get_session_user(conn)
                settings = get_site_settings(conn)
                if not user:
                    return self._send_json(HTTPStatus.OK, {"user": None, "siteSettings": settings})
                return self._send_json(
                    HTTPStatus.OK,
                    {"user": serialize_user(user), "siteSettings": settings},
                )

        if path == "/api/admin/overview":
            with get_conn() as conn:
                user = self._get_session_user(conn)
                if not user or user["role"] != "superadmin":
                    return self._send_json(HTTPStatus.FORBIDDEN, {"error": "Superadmin access required."})
                return self._send_json(HTTPStatus.OK, build_admin_overview(conn))

        if path == "/api/progress":
            with get_conn() as conn:
                user = self._get_session_user(conn)
                if not user:
                    return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Not signed in."})
                return self._send_json(HTTPStatus.OK, build_user_progress(conn, user["id"]))

        if path.startswith("/api/"):
            return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API endpoint not found."})

        if path.startswith("/db/"):
            with get_conn() as conn:
                if not self._get_session_user(conn):
                    return self._send_json(
                        HTTPStatus.UNAUTHORIZED, {"error": "Sign in required to access TCF database."}
                    )

        if path in FORBIDDEN_FILES or any(path.startswith(p) for p in FORBIDDEN_PREFIXES):
            return self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")

        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        body = self._read_json()

        if path == "/api/auth/register":
            email = str(body.get("email") or "").strip().lower()
            password = str(body.get("password") or "")
            display_name = str(body.get("displayName") or "").strip()[:60]
            if not EMAIL_RE.match(email):
                return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Enter a valid email address."})
            if len(password) < 6:
                return self._send_json(
                    HTTPStatus.BAD_REQUEST, {"error": "Password must be at least 6 characters."}
                )
            if not display_name:
                display_name = email.split("@", 1)[0]

            with get_conn() as conn:
                settings = get_site_settings(conn)
                if not settings["registrationOpen"]:
                    return self._send_json(
                        HTTPStatus.FORBIDDEN,
                        {"error": "Public registration is currently closed by the administrator."},
                    )
                existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
                if existing:
                    return self._send_json(
                        HTTPStatus.CONFLICT, {"error": "An account with this email already exists."}
                    )
                cur = conn.execute(
                    "INSERT INTO users (email, display_name, password_hash, role, is_active, created_at) VALUES (?, ?, ?, 'user', 1, ?)",
                    (email, display_name, hash_password(password), iso_now()),
                )
                user_id = int(cur.lastrowid)
                if isinstance(body.get("localSync"), dict):
                    apply_guest_sync(conn, user_id, body["localSync"])
                token = self._create_session(conn, user_id)
                progress = build_user_progress(conn, user_id)
            return self._send_json(
                HTTPStatus.CREATED,
                {
                    "user": {"id": user_id, "email": email, "displayName": display_name, "role": "user", "isActive": True},
                    "progress": progress,
                    "siteSettings": settings,
                },
                [self._cookie_header(token, SESSION_DAYS * 86400)],
            )

        if path == "/api/auth/login":
            email = str(body.get("email") or "").strip().lower()
            password = str(body.get("password") or "")
            with get_conn() as conn:
                user = conn.execute(
                    "SELECT id, email, display_name, password_hash, role, is_active FROM users WHERE email = ?",
                    (email,),
                ).fetchone()
                if not user or not verify_password(password, user["password_hash"]):
                    return self._send_json(
                        HTTPStatus.UNAUTHORIZED, {"error": "Invalid email or password."}
                    )
                if not user["is_active"]:
                    return self._send_json(
                        HTTPStatus.FORBIDDEN, {"error": "This account has been disabled by the administrator."}
                    )
                token = self._create_session(conn, user["id"])
                progress = build_user_progress(conn, user["id"])
                settings = get_site_settings(conn)
            return self._send_json(
                HTTPStatus.OK,
                {
                    "user": serialize_user(user),
                    "progress": progress,
                    "siteSettings": settings,
                },
                [self._cookie_header(token, SESSION_DAYS * 86400)],
            )

        if path == "/api/auth/logout":
            cookie_hdr = self.headers.get("Cookie") or ""
            c = SimpleCookie()
            try:
                c.load(cookie_hdr)
                m = c.get(SESSION_COOKIE)
                if m and m.value:
                    with get_conn() as conn:
                        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(m.value),))
            except Exception:
                pass
            return self._send_json(HTTPStatus.OK, {"ok": True}, [self._cookie_header("", 0)])

        with get_conn() as conn:
            user = self._get_session_user(conn)
            if not user:
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Not signed in."})
            user_id = int(user["id"])

            if path == "/api/progress/answer":
                uid = str(body.get("questionUid") or "").strip()
                chosen = str(body.get("chosen") or "").strip()
                correct = str(body.get("correct") or "").strip()
                if not uid or not chosen:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Missing questionUid or chosen."})
                conn.execute(
                    """
                    INSERT INTO user_answers
                        (user_id, question_uid, section, test_id, level, points, chosen, correct, is_correct, attempts, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
                    ON CONFLICT(user_id, question_uid) DO UPDATE SET
                        chosen = excluded.chosen,
                        correct = excluded.correct,
                        is_correct = excluded.is_correct,
                        attempts = user_answers.attempts + 1,
                        updated_at = excluded.updated_at
                    """,
                    (
                        user_id,
                        uid,
                        str(body.get("section") or "listening"),
                        str(body.get("testId") or ""),
                        str(body.get("level") or ""),
                        int(body.get("points") or 0),
                        chosen,
                        correct,
                        1 if chosen == correct else 0,
                        iso_now(),
                    ),
                )
                return self._send_json(HTTPStatus.OK, {"ok": True})

            if path == "/api/progress/task":
                uid = str(body.get("topicUid") or "").strip()
                sec = str(body.get("section") or "writing").strip()
                if not uid or sec not in ("writing", "speaking"):
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid topicUid or section."})
                draft = str(body.get("draftText") or "")
                practised = 1 if body.get("practised") else 0
                word_count = int(body.get("wordCount") or 0)
                task_num = int(body.get("task") or 1)
                conn.execute(
                    """
                    INSERT INTO user_tasks (user_id, topic_uid, section, task, draft_text, practised, word_count, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(user_id, topic_uid) DO UPDATE SET
                        draft_text = excluded.draft_text,
                        practised = excluded.practised,
                        word_count = excluded.word_count,
                        updated_at = excluded.updated_at
                    """,
                    (user_id, uid, sec, task_num, draft, practised, word_count, iso_now()),
                )
                return self._send_json(HTTPStatus.OK, {"ok": True})

            if path == "/api/progress/reset":
                sec = str(body.get("section") or "").strip()
                uids = [str(u) for u in (body.get("questionUids") or []) if u]
                if sec in ("listening", "reading"):
                    if uids:
                        placeholders = ",".join("?" for _ in uids)
                        conn.execute(
                            f"DELETE FROM user_answers WHERE user_id = ? AND question_uid IN ({placeholders})",
                            [user_id, *uids],
                        )
                    else:
                        conn.execute(
                            "DELETE FROM user_answers WHERE user_id = ? AND section = ?",
                            (user_id, sec),
                        )
                elif sec in ("writing", "speaking"):
                    if uids:
                        placeholders = ",".join("?" for _ in uids)
                        conn.execute(
                            f"DELETE FROM user_tasks WHERE user_id = ? AND topic_uid IN ({placeholders})",
                            [user_id, *uids],
                        )
                    else:
                        conn.execute(
                            "DELETE FROM user_tasks WHERE user_id = ? AND section = ?",
                            (user_id, sec),
                        )
                return self._send_json(HTTPStatus.OK, {"ok": True})

            if path == "/api/progress/state":
                st = body.get("state")
                if not isinstance(st, dict):
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid state payload."})
                conn.execute(
                    """
                    INSERT INTO user_session_state (user_id, state_json, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET
                        state_json = excluded.state_json,
                        updated_at = excluded.updated_at
                    """,
                    (user_id, json.dumps(st, ensure_ascii=False), iso_now()),
                )
                return self._send_json(HTTPStatus.OK, {"ok": True})

            if path.startswith("/api/admin/"):
                if user["role"] != "superadmin":
                    return self._send_json(HTTPStatus.FORBIDDEN, {"error": "Superadmin access required."})

                if path == "/api/admin/settings":
                    reg_open = "1" if body.get("registrationOpen", True) else "0"
                    banner = str(body.get("maintenanceBanner") or "").strip()[:300]
                    now = iso_now()
                    conn.execute(
                        "INSERT INTO site_settings (key, value, updated_at) VALUES ('registration_open', ?, ?) "
                        "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                        (reg_open, now),
                    )
                    conn.execute(
                        "INSERT INTO site_settings (key, value, updated_at) VALUES ('maintenance_banner', ?, ?) "
                        "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                        (banner, now),
                    )
                    return self._send_json(HTTPStatus.OK, build_admin_overview(conn))

                if path == "/api/admin/users/create":
                    email = str(body.get("email") or "").strip().lower()
                    password = str(body.get("password") or "")
                    display_name = str(body.get("displayName") or "").strip()[:60]
                    role = "superadmin" if body.get("role") == "superadmin" else "user"
                    is_active = 1 if body.get("isActive", True) else 0
                    if not EMAIL_RE.match(email):
                        return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Enter a valid email address."})
                    if len(password) < 6:
                        return self._send_json(
                            HTTPStatus.BAD_REQUEST, {"error": "Password must be at least 6 characters."}
                        )
                    if not display_name:
                        display_name = email.split("@", 1)[0]
                    if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                        return self._send_json(
                            HTTPStatus.CONFLICT, {"error": "An account with this email already exists."}
                        )
                    conn.execute(
                        "INSERT INTO users (email, display_name, password_hash, role, is_active, created_at) "
                        "VALUES (?, ?, ?, ?, ?, ?)",
                        (email, display_name, hash_password(password), role, is_active, iso_now()),
                    )
                    return self._send_json(HTTPStatus.CREATED, build_admin_overview(conn))

                if path == "/api/admin/users/update":
                    target_id = int(body.get("userId") or 0)
                    target = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
                    if not target:
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found."})

                    new_email = str(body.get("email") or target["email"]).strip().lower()
                    new_name = str(body.get("displayName") if body.get("displayName") is not None else target["display_name"]).strip()[:60]
                    new_role = "superadmin" if body.get("role") == "superadmin" else "user"
                    new_active = 1 if body.get("isActive", True) else 0
                    new_pw = str(body.get("newPassword") or "")

                    if not EMAIL_RE.match(new_email):
                        return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Enter a valid email address."})
                    if target["email"] == SUPERADMIN_EMAIL and (new_email != SUPERADMIN_EMAIL or new_role != "superadmin" or new_active == 0):
                        return self._send_json(
                            HTTPStatus.BAD_REQUEST,
                            {"error": "Primary superadmin email, role, and active status cannot be disabled."},
                        )
                    if target_id == user_id and (new_role != "superadmin" or new_active == 0):
                        return self._send_json(
                            HTTPStatus.BAD_REQUEST,
                            {"error": "You cannot demote or disable your own signed-in superadmin account."},
                        )
                    dup = conn.execute(
                        "SELECT id FROM users WHERE email = ? AND id != ?", (new_email, target_id)
                    ).fetchone()
                    if dup:
                        return self._send_json(
                            HTTPStatus.CONFLICT, {"error": "Another account already uses that email."}
                        )
                    if new_pw and len(new_pw) < 6:
                        return self._send_json(
                            HTTPStatus.BAD_REQUEST, {"error": "New password must be at least 6 characters."}
                        )

                    pw_hash = hash_password(new_pw) if new_pw else target["password_hash"]
                    conn.execute(
                        "UPDATE users SET email = ?, display_name = ?, password_hash = ?, role = ?, is_active = ? WHERE id = ?",
                        (new_email, new_name, pw_hash, new_role, new_active, target_id),
                    )
                    if new_active == 0 or new_pw:
                        conn.execute("DELETE FROM sessions WHERE user_id = ?", (target_id,))
                    return self._send_json(HTTPStatus.OK, build_admin_overview(conn))

                if path == "/api/admin/users/reset-progress":
                    target_id = int(body.get("userId") or 0)
                    if not conn.execute("SELECT id FROM users WHERE id = ?", (target_id,)).fetchone():
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found."})
                    conn.execute("DELETE FROM user_answers WHERE user_id = ?", (target_id,))
                    conn.execute("DELETE FROM user_tasks WHERE user_id = ?", (target_id,))
                    conn.execute("DELETE FROM user_session_state WHERE user_id = ?", (target_id,))
                    return self._send_json(HTTPStatus.OK, build_admin_overview(conn))

                if path == "/api/admin/users/delete":
                    target_id = int(body.get("userId") or 0)
                    target = conn.execute("SELECT id, email FROM users WHERE id = ?", (target_id,)).fetchone()
                    if not target:
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found."})
                    if target["email"] == SUPERADMIN_EMAIL or target_id == user_id:
                        return self._send_json(
                            HTTPStatus.BAD_REQUEST,
                            {"error": "Cannot delete the primary or currently active superadmin account."},
                        )
                    conn.execute("DELETE FROM users WHERE id = ?", (target_id,))
                    return self._send_json(HTTPStatus.OK, build_admin_overview(conn))

        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API endpoint not found."})


def main() -> None:
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    parser = argparse.ArgumentParser(description="TCF Noir Quiz API & Static Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()

    init_db()
    srv = ThreadingHTTPServer((args.host, args.port), QuizHandler)
    print(f"TCF Noir Quiz server listening on http://{args.host}:{args.port} (DB: {DB_PATH})", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
