# First-time setup guide

After cloning the repo, run these steps **once** to get everything working locally.

## Prerequisites

- Node.js 20+ (or use `nvm install` to auto-read `.nvmrc`)
- Python 3.9+
- Docker (for local Postgres, optional)

## 1. Install dependencies

```bash
cd web
npm install

cd ../scraper
pip install -r requirements.txt
```

## 2. Setup local database (with Docker)

```bash
# From repo root
docker compose up -d

# Wait a few seconds for Postgres to start, then sync schema
cd web
npm run db:push
npm run db:seed-admin

# Verify connection
npm run db:studio  # Opens Drizzle Studio at localhost:3000
```

## 3. Configure environment

```bash
# Scraper
cd ../scraper
cp .env.example .env
# Edit .env and add your APIFY_API_KEY

# Web app
cd ../web
cp .env.example .env.local
# Edit .env.local and add:
#   - DATABASE_URL (postgres://localhost/...)
#   - GEMINI_API_KEY
#   - APIFY_API_KEY
```

## 4. Run locally

**Terminal 1: Web app**
```bash
cd web
npm run dev
# http://localhost:3000
```

**Terminal 2: Streamlit scraper**
```bash
cd scraper
streamlit run dashboard.py
# http://localhost:8501
```

## 5. Test

- Web app: http://localhost:3000 → Register → Scrape jobs → View matches
- Scraper: http://localhost:8501 → Log in (admin/changeme) → Add keywords → Scrape
- Database: `npm run db:studio` to browse data

---

## Troubleshooting

### `Error: connect ECONNREFUSED localhost:5432`

Postgres is not running. Check Docker:
```bash
docker compose ps
docker compose logs postgres
```

### Module not found errors

```bash
# Reinstall dependencies
cd web && rm -rf node_modules package-lock.json && npm install

cd ../scraper && pip install --force-reinstall -r requirements.txt
```

### `bcrypt` import error in scraper

```bash
pip install bcrypt
```

### Port already in use

- Web app (3000): `lsof -i :3000` → kill process or change port
- Scraper (8501): `lsof -i :8501` → kill process or run `streamlit run --server.port 8502 dashboard.py`
- Postgres (5432): Docker container; stop it with `docker compose down`

---

## Next steps

1. Add your keywords and scrape some jobs
2. Upload a CV to test the matching engine
3. Read [DEPLOYMENT.md](DEPLOYMENT.md) to deploy to production
4. (Optional) Run `./scripts/setup-autodeploy.sh` to enable auto-deploy on push
