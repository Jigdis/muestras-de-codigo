"""Public reconstruction: transaction-protected contribution replay.

This sample uses SQLite for portability. It is not Rutli source code or its
production database schema.
"""
from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path
import sqlite3
from uuid import uuid4


class ReplayConflict(ValueError):
    """A retry key has already been committed for a different payload."""


SCHEMA = """
CREATE TABLE IF NOT EXISTS contributions (
    id TEXT PRIMARY KEY,
    stop_id TEXT NOT NULL,
    correction TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS replay_log (
    actor TEXT NOT NULL,
    retry_key TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    contribution_id TEXT NOT NULL REFERENCES contributions(id),
    PRIMARY KEY (actor, retry_key)
);
"""


def open_database(path: Path) -> sqlite3.Connection:
    db = sqlite3.connect(path, isolation_level=None, timeout=5)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize(path: Path) -> None:
    db = open_database(path)
    try:
        db.executescript(SCHEMA)
    finally:
        db.close()


def accept(path: Path, actor: str, key: str, stop_id: str, correction: str) -> dict:
    fields = [actor, key, stop_id, correction]
    if any(not isinstance(value, str) or not value.strip() for value in fields):
        raise ValueError("All four fields must contain text")
    correction = correction.strip()
    # Fixed field order + normalized correction define the replay contract.
    body = json.dumps([stop_id, correction], ensure_ascii=False, separators=(",", ":"))
    fingerprint = sha256(body.encode("utf-8")).hexdigest()
    db = open_database(path)
    try:
        # Reserve the write transaction before consulting the replay register.
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute(
            """
            SELECT r.fingerprint, c.id, c.stop_id, c.correction
            FROM replay_log r JOIN contributions c ON c.id = r.contribution_id
            WHERE r.actor = ? AND r.retry_key = ?
            """,
            (actor, key),
        ).fetchone()
        if existing:
            if existing["fingerprint"] != fingerprint:
                raise ReplayConflict("Retry key belongs to a different contribution")
            result = {name: existing[name] for name in ("id", "stop_id", "correction")}
        else:
            result = {"id": uuid4().hex, "stop_id": stop_id, "correction": correction}
            db.execute(
                "INSERT INTO contributions VALUES (?, ?, ?)",
                (result["id"], stop_id, correction),
            )
            db.execute(
                "INSERT INTO replay_log VALUES (?, ?, ?, ?)",
                (actor, key, fingerprint, result["id"]),
            )
        db.commit()
        return result
    except BaseException:
        db.rollback()
        raise
    finally:
        db.close()
