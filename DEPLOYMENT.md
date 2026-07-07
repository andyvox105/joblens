# Deployment Guide

Deploy JobLens: two independent apps + shared Postgres database.

| App | Platform | Cost | Setup time |
|---|---|---|---|
| `web/` (Next.js) | Vercel | Free tier (0.5GB RAM, 10GB egress/mo) | ~5 min |
| `scraper/` (Streamlit) | Streamlit Cloud | Free tier (3 apps limit, no compute limit) | ~5 min |
| Postgres + pgvector | Neon.tech | Free tier (3 projects, 0.5 GB storage) | ~10 min |

**Total cost: $0** for personal use. Scale to paid only if needed (job matching at scale).

---

## 1. Postgres database (Neon.tech) — shared by both apps

### Setup

1. Sign up at https://neon.tech (GitHub login is easiest).
2. Create a new project:
   - Name: `joblens` (or any name)
   - Region: closest to you (doesn't matter much for this app)
   - Postgres version: 16+ (includes pgvector)
3. Copy the connection string (looks like `postgres://user:pass@host:5432/db`).
4. Expand **Connection Details** → toggle **Pooling** to ON (required for serverless):
   - Pool size: 3
   - Branch: main
   - Note the pooling connection string: `postgres://...?sslmode=require`

### Apply schema

Once you have the connection string:

```bash
cd web

# Update .env.local with your Neon connection string
DATABASE_URL="postgres://user:pass@host/neon?sslmode=require"

# Run migrations
npm run db:push

# Seed the admin account
npm run db:seed-admin
```

Done — Postgres is ready.

---

## 2. Deploy Next.js web app (Vercel)

### Prerequisites

- Vercel account (GitHub login)
- Pushed code on GitHub
- Postgres connection string (from step 1)
- `GEMINI_API_KEY` and `APIFY_API_KEY` (from `.env.local`)

### Deploy

1. Go to https://vercel.com/new.
2. **Import Git Repository** → select `joblens` (GitHub).
3. Root directory: `web`
4. Environment variables:
   ```
   DATABASE_URL=<your Neon pooling connection string>
   GEMINI_API_KEY=<your Gemini API key>
   APIFY_API_KEY=<your Apify API key>
   ```
5. Click **Deploy**.

Vercel will build and deploy in ~2 min. Your app is live at `https://joblens-<random>.vercel.app`.

### Post-deploy

- Test login at the deployed URL.
- If you get a database error, check **Vercel Settings** → **Environment Variables** are set correctly.
- Run the seed script once on your local machine (before deploying) so the admin account exists in Neon.

---

## 3. Deploy Streamlit scraper (Streamlit Cloud)

The Streamlit scraper is much simpler since it doesn't need the database — it's a standalone app for job scraping only.

### Prerequisites

- Streamlit Cloud account (GitHub login, free)
- Pushed code on GitHub
- `APIFY_API_KEY` (for scraping)

### Deploy

1. Go to https://share.streamlit.io.
2. Click **Create App**.
3. Repository: `andyvox105/joblens`
4. Branch: `main`
5. Main file path: `scraper/dashboard.py`
6. Click **Deploy**.

Streamlit Cloud will build and deploy in ~1 min. Your app is live at `https://joblens-scraper-<random>.streamlit.app`.

### Configure secrets

Streamlit Cloud keeps secrets in a `.streamlit/secrets.toml` file (you don't commit this).

1. In the Streamlit Cloud app page, click **⋮** → **Settings** → **Secrets** (or go to the app URL and click **⋮** → **Manage app** → **Secrets**).
2. Add:
   ```toml
   APIFY_API_KEY = "apify_api_..."
   DEFAULT_ADMIN_PASSWORD = "your_secure_password"
   ```
3. Save. Streamlit reloads the app automatically.

### First login

- URL: `https://joblens-scraper-<random>.streamlit.app`
- Username: `admin`
- Password: value of `DEFAULT_ADMIN_PASSWORD` above

---

## 4. Connect the apps (optional)

Both apps are independent, but you can configure them to share data:

- **Web app** has a `/scrape` page that calls the Apify actor directly (no Streamlit scraper needed).
- **Streamlit scraper** is useful for quick CLI scraping without a browser.

If you want the Streamlit scraper to write to the shared Neon database instead of local SQLite, modify `scraper/db.py` to connect to Postgres — but this is a future enhancement.

---

## Environment variables — checklist

### `web/.env.local` (Vercel)

| Var | Source | Notes |
|---|---|---|
| `DATABASE_URL` | Neon **Pooling** connection string | Must use pooling (`?sslmode=require`) for Vercel |
| `GEMINI_API_KEY` | https://ai.google.dev/aistudio | Free tier |
| `APIFY_API_KEY` | https://apify.com/account/integrations | Shared with scraper |

### `scraper/.env` (local, Streamlit Cloud)

| Var | Source | Notes |
|---|---|---|
| `APIFY_API_KEY` | https://apify.com/account/integrations | Same as web app |
| `DEFAULT_ADMIN_PASSWORD` | Your choice | Set once; can't be changed in app yet |

---

## Troubleshooting

### Vercel: `Error: connect ECONNREFUSED (database)`

- Neon connection string is wrong or doesn't include `?sslmode=require`.
- Check **Vercel Settings** → **Environment Variables** are exactly as in `.env.local`.
- Test the connection locally first: `npm run db:studio` should connect.

### Streamlit Cloud: `ImportError: No module named 'bcrypt'`

- `requirements.txt` is missing from root; Streamlit Cloud looks there.
- Solution: place `scraper/requirements.txt` at the repo root **OR** create a `scraper/requirements.txt` and tell Streamlit Cloud where to find it (in the app settings).

### Web app: `400 Bad Request` on `/api/scrape`

- Missing `APIFY_API_KEY` environment variable.
- Check Vercel logs: **Vercel dashboard** → your app → **Logs** → **Function** tab.

---

## Scaling (future)

- **Database**: Neon free tier is 0.5 GB storage. Upgrade to paid ($20/mo) for more storage and higher connection limits.
- **Web app**: Vercel free tier handles ~1000 requests/day. Upgrade to **Pro** ($20/mo) for more egress and priority support.
- **Scraper**: Streamlit Cloud free tier is unlimited compute, but apps go to sleep after 1 hour idle. Upgrade to **Streamlit for Teams** for always-on and custom domains.

---

## Summary

```
1. Create Neon Postgres project → copy pooling connection string
2. git push joblens/main to GitHub
3. Vercel: import web/, set DATABASE_URL + secrets → deploy
4. Streamlit Cloud: import scraper/dashboard.py, set APIFY_API_KEY → deploy
5. Test: log in to both apps, try a scrape and job match
```

Questions? Check logs:
- Vercel: dashboard → app → **Logs** → **Function**
- Streamlit Cloud: app page → **⋮** → **View logs**
- Neon: dashboard → **Monitoring** → query errors / connection issues
