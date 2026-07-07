# web — Job Matching app

Next.js app: scrape LinkedIn jobs, parse a CV with Gemini, and rank matches with pgvector + LLM re-ranking. See the [root README](../README.md) for full setup.

## Run

```bash
docker compose up -d          # from repo root: Postgres + pgvector
npm install
cp .env.example .env.local    # fill in GEMINI_API_KEY, APIFY_API_KEY
npm run db:push               # sync Drizzle schema
npm run db:seed-admin         # create the admin account
npm run dev                   # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run db:push` | Push Drizzle schema to Postgres |
| `npm run db:studio` | Browse data in Drizzle Studio |
| `npm run db:seed-admin` | Create the admin user |
| `npx tsx scripts/scrape-jobs.ts` | Scrape jobs from the CLI |
| `npx tsx scripts/backfill-embeddings.ts` | Regenerate job embeddings |

## Layout

- `src/app/` — pages (`login`, `register`, `scrape`, `cv`, `matches`) and API routes
- `src/lib/` — `auth`, `db` (Drizzle), `scrape`, `embedding`, `llm`, `match`
- `scripts/` — one-off CLI utilities
