# LinkedIn Job Matching

Personal job-hunting toolkit with two apps:

| App | Stack | Purpose |
|---|---|---|
| [`web/`](web/) | Next.js + Postgres (pgvector) + Gemini | **Main app** — scrape jobs, upload a CV, get AI-ranked matches (fit score, skill gaps, apply tips) |
| [`scraper/`](scraper/) | Python + Streamlit + SQLite | Lightweight standalone LinkedIn scraper dashboard |

```
[ Scraper ]                     [ CV parse ]
Apify / Crawlee                 LLM extract → profile
      │                               │
      └────────────┐    ┌────────────┘
                   ▼    ▼
        [ Postgres + pgvector ]
                   │
                   ▼
   [ Matching: vector top-N + LLM re-rank ]
                   │
                   ▼
            [ Dashboard ]
```

## Prerequisites

- Node.js 20+ and npm
- Docker (for Postgres)
- Python 3.9+ (only for the Streamlit scraper)
- API keys: [Apify](https://apify.com) (scraping), [Google Gemini](https://ai.google.dev) (CV parsing / matching)

## Quick start — web app (main)

```bash
# 1. Start Postgres (pgvector) — schema in db/init/ is applied automatically
docker compose up -d

# 2. Install dependencies
cd web
npm install

# 3. Configure environment
cp .env.example .env.local   # then fill in GEMINI_API_KEY and APIFY_API_KEY

# 4. Sync database schema and create the admin account
npm run db:push
npm run db:seed-admin

# 5. Run
npm run dev
```

Open <http://localhost:3000>, log in (or register), then:

1. **Scrape** — configure keywords/filters and pull jobs into the database.
2. **CV** — upload a PDF/DOCX; the profile is extracted by LLM and editable.
3. **Matches** — jobs ranked by vector similarity + LLM re-rank, with fit score, matched/missing skills, and apply tips.

Useful scripts (run inside `web/`):

| Command | What it does |
|---|---|
| `npm run db:studio` | Browse the database with Drizzle Studio |
| `npx tsx scripts/scrape-jobs.ts` | Run a scrape from the CLI |
| `npx tsx scripts/backfill-embeddings.ts` | Re-generate embeddings for existing jobs |

## Quick start — Streamlit scraper (standalone)

```bash
cd scraper
pip install -r requirements.txt
cp .env.example .env         # fill in APIFY_API_KEY
streamlit run dashboard.py
```

Open <http://localhost:8501>. First login: `admin` / value of `DEFAULT_ADMIN_PASSWORD` (default `changeme`).

Data is stored locally in `scraper/jobs.db` (SQLite). You can also scrape from the CLI:

```bash
python3 scrape.py --user-id 1 --keywords "data engineer" --location "Vietnam" --limit 20
```

## Project structure

```
.
├── docker-compose.yml     # Postgres 16 + pgvector for the web app
├── db/init/               # SQL schema applied on first container start
├── web/                   # Next.js app (UI + API + matching engine)
│   ├── src/app/           # Pages: login, register, scrape, cv, matches
│   ├── src/lib/           # auth, db (Drizzle), scraping, embeddings, LLM, matching
│   └── scripts/           # seed-admin, scrape-jobs, backfill-embeddings
├── scraper/               # Streamlit scraper (SQLite, self-contained)
│   ├── dashboard.py       # UI: login → Jobs / Keywords / Config tabs
│   ├── scrape.py          # Apify actor call + normalisation (also a CLI)
│   └── db.py              # SQLite access + migrations + user auth
└── plan.md                # Roadmap and architecture notes
```

## Environment variables

| File | Variable | Notes |
|---|---|---|
| `web/.env.local` | `DATABASE_URL` | Defaults match `docker-compose.yml` |
| | `GEMINI_API_KEY` | CV parsing, embeddings, re-ranking |
| | `APIFY_API_KEY` | LinkedIn scraping actor |
| `scraper/.env` | `APIFY_API_KEY` | Same Apify token |
| | `DEFAULT_ADMIN_PASSWORD` | First-run admin password (optional) |

Never commit `.env` / `.env.local` — they are gitignored.

## Deployment

### Option 1: Auto-deploy (recommended)

Every `git push` to `main` automatically deploys both apps.

**Setup: 10 minutes**
```bash
./scripts/setup-autodeploy.sh
```

See [AUTO_DEPLOY.md](AUTO_DEPLOY.md) for details.

### Option 2: Manual deploy

**See [DEPLOYMENT.md](DEPLOYMENT.md)** for step-by-step instructions.

Quick summary (zero-cost setup):

| App | Where | Cost |
|---|---|---|
| `web/` | Vercel | Free tier |
| `scraper/` | Streamlit Cloud | Free tier |
| Database | Neon.tech | Free tier |

All three services offer GitHub integration — simply connect your repo and set environment variables. Takes ~15 minutes total.
