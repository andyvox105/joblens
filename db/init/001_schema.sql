-- Phase 0: nền tảng — 3 schema cốt lõi (Config, Data A, Data B) + Match result
-- Kích thước embedding: 768 (Gemini text-embedding). Đổi nếu dùng model khác.

CREATE EXTENSION IF NOT EXISTS vector;

-- ── Config cào job ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS job_configs (
    id           SERIAL PRIMARY KEY,
    keywords     TEXT NOT NULL,
    location     TEXT DEFAULT '',
    level        TEXT DEFAULT '',        -- vd: mid-senior, entry...
    job_type     TEXT DEFAULT '',        -- vd: full-time, remote...
    source       TEXT DEFAULT '',        -- vd: itviec, topcv, linkedin...
    max_results  INTEGER DEFAULT 50,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Data A — Job đã chuẩn hóa ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS jobs (
    id               SERIAL PRIMARY KEY,
    config_id        INTEGER REFERENCES job_configs(id) ON DELETE SET NULL,
    title            TEXT NOT NULL,
    company          TEXT DEFAULT '',
    description      TEXT DEFAULT '',
    required_skills  TEXT[] DEFAULT '{}',
    salary           TEXT DEFAULT '',
    url              TEXT NOT NULL UNIQUE,
    posted_date      TIMESTAMPTZ,
    embedding        vector(768),
    scraped_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jobs_embedding_idx
    ON jobs USING hnsw (embedding vector_cosine_ops);

-- ── Data B — Profile ứng viên ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
    id               SERIAL PRIMARY KEY,
    source_filename  TEXT DEFAULT '',
    skills           JSONB DEFAULT '[]',   -- [{ "name": "React", "years": 3 }, ...]
    experience       JSONB DEFAULT '[]',   -- [{ "title", "company", "start", "end", "highlights"[] }, ...]
    education        JSONB DEFAULT '[]',   -- [{ "school", "degree", "field", "year" }, ...]
    languages        TEXT[] DEFAULT '{}',
    desired_salary   TEXT DEFAULT '',
    embedding        vector(768),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_embedding_idx
    ON profiles USING hnsw (embedding vector_cosine_ops);

-- ── Match result ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS match_results (
    id              SERIAL PRIMARY KEY,
    profile_id      INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    job_id          INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    fit_score       INTEGER NOT NULL CHECK (fit_score BETWEEN 0 AND 100),
    matched_skills  TEXT[] DEFAULT '{}',
    missing_skills  TEXT[] DEFAULT '{}',
    reason          TEXT DEFAULT '',
    apply_tips      TEXT DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (profile_id, job_id)
);
