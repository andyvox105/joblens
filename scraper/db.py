import sqlite3
import os
from typing import Optional

import bcrypt

DB_PATH = os.path.join(os.path.dirname(__file__), "jobs.db")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                keyword     TEXT DEFAULT '',
                title       TEXT,
                company     TEXT,
                location    TEXT,
                is_remote   INTEGER DEFAULT 0,
                description TEXT,
                apply_url   TEXT UNIQUE,
                scraped_at  TEXT
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS keywords (
                id               INTEGER PRIMARY KEY AUTOINCREMENT,
                keyword          TEXT NOT NULL,
                location         TEXT DEFAULT '',
                job_limit        INTEGER DEFAULT 20,
                experience_level TEXT DEFAULT '',
                contract_type    TEXT DEFAULT '',
                remote           TEXT DEFAULT '',
                date_posted      TEXT DEFAULT '',
                created_at       TEXT
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS config (
                key   TEXT PRIMARY KEY,
                value TEXT
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                username      TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at    TEXT
            )
        """)
        # migrate: add keyword col to jobs if missing
        try:
            conn.execute("ALTER TABLE jobs ADD COLUMN keyword TEXT DEFAULT ''")
        except Exception:
            pass
        # migrate: add new filter columns to keywords if missing
        for col in ("experience_level", "contract_type", "remote", "date_posted"):
            try:
                conn.execute(f"ALTER TABLE keywords ADD COLUMN {col} TEXT DEFAULT ''")
            except Exception:
                pass
        # migrate: add user_id to keywords if missing
        try:
            conn.execute("ALTER TABLE keywords ADD COLUMN user_id INTEGER")
        except Exception:
            pass
        conn.commit()

        admin_id = _migrate_user_scoping(conn)
        _migrate_jobs_user_scoping(conn, admin_id)


def _migrate_user_scoping(conn: sqlite3.Connection) -> Optional[int]:
    """Seed a default admin user and backfill legacy keywords rows onto it."""
    orphan_kw = conn.execute("SELECT COUNT(*) FROM keywords WHERE user_id IS NULL").fetchone()[0]
    if orphan_kw == 0:
        return None

    admin = conn.execute("SELECT id FROM users WHERE username = ?", ("admin",)).fetchone()
    if admin is None:
        from datetime import datetime, timezone
        default_password = os.environ.get("DEFAULT_ADMIN_PASSWORD", "changeme")
        pw_hash = bcrypt.hashpw(default_password.encode(), bcrypt.gensalt()).decode()
        now = datetime.now(timezone.utc).isoformat()
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
            ("admin", pw_hash, now),
        )
        admin_id = cur.lastrowid
        print(
            "[migration] Created default admin user 'admin' to own pre-existing data — "
            "set DEFAULT_ADMIN_PASSWORD before first run, or its password is 'changeme'."
        )
    else:
        admin_id = admin["id"]

    conn.execute("UPDATE keywords SET user_id = ? WHERE user_id IS NULL", (admin_id,))
    conn.commit()
    return admin_id


def _migrate_jobs_user_scoping(conn: sqlite3.Connection, admin_id: Optional[int]) -> None:
    """Rebuild jobs table to add user_id and scope apply_url uniqueness per-user."""
    cols = [r["name"] for r in conn.execute("PRAGMA table_info(jobs)").fetchall()]
    if "user_id" in cols:
        return

    if admin_id is None:
        row = conn.execute("SELECT id FROM users WHERE username = ?", ("admin",)).fetchone()
        admin_id = row["id"] if row else None

    conn.execute("""
        CREATE TABLE jobs_new (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER,
            keyword     TEXT DEFAULT '',
            title       TEXT,
            company     TEXT,
            location    TEXT,
            is_remote   INTEGER DEFAULT 0,
            description TEXT,
            apply_url   TEXT,
            scraped_at  TEXT,
            UNIQUE(user_id, apply_url)
        )
    """)
    conn.execute(
        f"""
        INSERT INTO jobs_new
            (id, user_id, keyword, title, company, location, is_remote, description, apply_url, scraped_at)
        SELECT id, {admin_id if admin_id is not None else 'NULL'}, keyword, title, company,
               location, is_remote, description, apply_url, scraped_at
        FROM jobs
        """
    )
    conn.execute("DROP TABLE jobs")
    conn.execute("ALTER TABLE jobs_new RENAME TO jobs")
    conn.commit()


# ── Users / auth ───────────────────────────────────────────────────────────────

def create_user(username: str, password: str) -> int:
    from datetime import datetime, timezone
    pw_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
            (username.strip(), pw_hash, now),
        )
        conn.commit()
        return cur.lastrowid


def get_user_by_username(username: str) -> Optional[dict]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, username, password_hash, created_at FROM users WHERE username = ?",
            (username.strip(),),
        ).fetchone()
        return dict(row) if row else None


def verify_password(username: str, password: str) -> Optional[dict]:
    user = get_user_by_username(username)
    if user is None:
        return None
    if bcrypt.checkpw(password.encode(), user["password_hash"].encode()):
        return {"id": user["id"], "username": user["username"]}
    return None


# ── Keywords CRUD ─────────────────────────────────────────────────────────────

def list_keywords(user_id: int) -> list:
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT id, keyword, location, job_limit, experience_level, contract_type,
                      remote, date_posted, created_at
               FROM keywords WHERE user_id = ? ORDER BY id DESC""",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def add_keyword(
    user_id: int,
    keyword: str,
    location: str,
    job_limit: int,
    experience_level: str = "",
    contract_type: str = "",
    remote: str = "",
    date_posted: str = "",
) -> None:
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """INSERT INTO keywords
                (user_id, keyword, location, job_limit, experience_level, contract_type, remote, date_posted, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (user_id, keyword.strip(), location.strip(), job_limit, experience_level, contract_type, remote, date_posted, now),
        )
        conn.commit()


def update_keyword(
    user_id: int,
    kw_id: int,
    keyword: str,
    location: str,
    job_limit: int,
    experience_level: str = "",
    contract_type: str = "",
    remote: str = "",
    date_posted: str = "",
) -> None:
    with get_conn() as conn:
        cur = conn.execute(
            """UPDATE keywords
               SET keyword=?, location=?, job_limit=?, experience_level=?, contract_type=?, remote=?, date_posted=?
               WHERE id=? AND user_id=?""",
            (keyword.strip(), location.strip(), job_limit, experience_level, contract_type, remote, date_posted, kw_id, user_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise PermissionError("Keyword not found or not owned by this user.")


def delete_keyword(user_id: int, kw_id: int) -> None:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM keywords WHERE id=? AND user_id=?", (kw_id, user_id))
        conn.commit()
        if cur.rowcount == 0:
            raise PermissionError("Keyword not found or not owned by this user.")


# ── Config ────────────────────────────────────────────────────────────────────

def get_config(key: str, default: str = "") -> str:
    with get_conn() as conn:
        row = conn.execute("SELECT value FROM config WHERE key=?", (key,)).fetchone()
        return row["value"] if row else default


def set_config(key: str, value: str) -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value),
        )
        conn.commit()


# ── Jobs ──────────────────────────────────────────────────────────────────────

def list_jobs(user_id: int, keyword: Optional[str] = None, remote_only: bool = False) -> list:
    query = "SELECT * FROM jobs"
    params: list = [user_id]
    clauses: list = ["user_id = ?"]
    if keyword:
        clauses.append("keyword = ?")
        params.append(keyword)
    if remote_only:
        clauses.append("is_remote = 1")
    query += " WHERE " + " AND ".join(clauses)
    query += " ORDER BY id DESC"
    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
        return [dict(r) for r in rows]


def count_jobs_by_keyword(user_id: int) -> dict:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT keyword, COUNT(*) as cnt FROM jobs WHERE user_id = ? GROUP BY keyword",
            (user_id,),
        ).fetchall()
        return {r["keyword"]: r["cnt"] for r in rows}
