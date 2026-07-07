# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two apps in one repo:
- `scraper/` — Python + Streamlit + SQLite standalone LinkedIn scraper (described below).
- `web/` — Next.js + Postgres (pgvector) job-matching app, the main development direction (see `web/README.md` and `plan.md`). Postgres runs via `docker-compose.yml` at the root; schema init in `db/init/`.

## Running the Streamlit scraper

```bash
cd scraper

# Install Python dependencies
pip install -r requirements.txt

# Launch the Streamlit dashboard
streamlit run dashboard.py

# Run a scrape directly from the CLI (requires a user id, see Auth section)
python3 scrape.py --user-id 1 --keywords "data engineer" --location "Vietnam" --limit 20

# Optional CLI filters
python3 scrape.py --user-id 1 --keywords "data engineer" --experience-level "4" --contract-type "F" --remote "2,3" --date-posted "r604800"
```

Requires `APIFY_API_KEY` — set in `scraper/.env` or via the Config tab in the dashboard (shared/global across all users).

## Scraper architecture

All paths below are relative to `scraper/`.

**Current stack:**
- `scrape.py` — calls the Apify actor `valig/linkedin-jobs-scraper`, normalises results, and writes to SQLite via `db.py`. Invoked from CLI or triggered by the dashboard via `sys.executable`. Requires `--user-id` so scraped jobs are scoped to the right account.
- `db.py` — all SQLite access (`jobs.db`). Four tables: `jobs`, `keywords`, `config`, `users`. `init_db()` is idempotent and runs migrations (ALTER TABLE / table rebuilds) on startup. `jobs` and `keywords` are scoped by `user_id`; `config` stays global.
- `dashboard.py` — Streamlit UI. Gates all tabs behind a login/register screen (`st.session_state["user"]`). Three tabs once logged in: Jobs (grouped by keyword), Keywords (CRUD + per-keyword run), Config (Apify key storage, shared across users).

**Data flow:** user triggers "▶ Run" in dashboard → `sys.executable scrape.py` subprocess (passing `--user-id`) with env `APIFY_API_KEY` → Apify actor → results written to `jobs` table scoped to that user → `st.rerun()` refreshes the view.

## Auth

- Hand-rolled: `bcrypt` password hashing + a `users` table in `jobs.db` + `st.session_state["user"]` — no external auth library.
- `keywords` and `jobs` are scoped per-user via a `user_id` column; `config` (the Apify API key) stays global/shared across all accounts.
- On first run after this feature was added, `init_db()` auto-creates a default `admin` account and assigns all pre-existing keywords/jobs to it, so no data is lost. Its password comes from the `DEFAULT_ADMIN_PASSWORD` env var, falling back to `changeme` — change it after first login (no in-app change-password flow yet).
- `st.session_state` can reset on some hard browser refreshes/reconnects — acceptable for a personal-use app; just log in again. No cookie-based session persistence is implemented.

**Filter codes** (defined in `scrape.py`, imported by `dashboard.py`):
- Experience: `1`–`6` (internship → executive)
- Contract: `F P C T I O`
- Remote: `1`=on-site, `2`=remote, `3`=hybrid
- Date posted: `""`, `r2592000` (month), `r604800` (week), `r86400` (day)

## Python version note

The system Python on this machine is 3.9. Use `Optional[X]` from `typing` instead of `X | None`, and avoid built-in generic aliases (`list[str]`) in module-level type annotations.
