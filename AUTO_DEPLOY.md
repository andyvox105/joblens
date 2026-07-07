# Auto-Deploy Setup

After setup, every `git push` to `main` will auto-deploy both apps.

## Quick Setup (10 minutes)

### Option 1: Interactive setup script (recommended)

```bash
./scripts/setup-autodeploy.sh
```

This script will:
1. Ask for Vercel tokens + project ID
2. Ask for Neon database URL
3. Ask for API keys (Gemini, Apify)
4. Set GitHub Secrets automatically (requires `gh` CLI)
5. Initialize your database

### Option 2: Manual setup

If you prefer, follow these steps manually:

#### Step 1: Get Vercel credentials

1. Go to https://vercel.com/account/tokens
2. Create a **Personal Access Token**, copy it
3. Go to https://vercel.com/account/settings → copy your **User/Team ID**
4. Go to https://vercel.com/new → import `joblens` repo → select `web/` folder → deploy
5. After deployment, go to project **Settings** → **General** → copy **Project ID**

#### Step 2: Get Neon database URL

1. Go to https://neon.tech → create project (free tier)
2. In **Connection Details**, toggle **Pooling** to ON
3. Copy the **Pooling connection string** (includes `?sslmode=require`)

#### Step 3: Set GitHub Secrets

Go to https://github.com/andyvox105/joblens/settings/secrets/actions

Add these secrets:
| Name | Value |
|---|---|
| `VERCEL_TOKEN` | From step 1 |
| `VERCEL_ORG_ID` | From step 1 |
| `VERCEL_PROJECT_ID` | From step 1 |
| `DATABASE_URL` | From step 2 |
| `GEMINI_API_KEY` | From https://ai.google.dev/aistudio |
| `APIFY_API_KEY` | From https://apify.com/account/integrations |

#### Step 4: Configure Vercel

1. Go to https://vercel.com → joblens project
2. **Settings** → **Environment Variables**
3. Add these (they auto-link to GitHub secrets):
   - `DATABASE_URL`
   - `GEMINI_API_KEY`
   - `APIFY_API_KEY`

#### Step 5: Initialize database (run locally)

```bash
cd web
npm install
npm run db:push      # Sync schema to Neon
npm run db:seed-admin # Create admin account
```

#### Step 6: Setup Streamlit Cloud

1. Go to https://share.streamlit.io
2. Click **Create App**
3. Select repo `joblens`, branch `main`, main file `streamlit_app.py`
4. Deploy
5. After deployment, click **⋮** → **Settings** → **Secrets**
6. Add:
   ```toml
   APIFY_API_KEY = "your_key"
   DEFAULT_ADMIN_PASSWORD = "your_password"
   ```

---

## Testing auto-deploy

Make a small change and push:

```bash
echo "# Updated $(date)" >> README.md
git add README.md
git commit -m "test auto-deploy"
git push origin main
```

**Check deployment status:**

1. **GitHub Actions**: https://github.com/andyvox105/joblens/actions
   - Should show a green checkmark if tests pass and deploy succeeds

2. **Vercel**: https://vercel.com → joblens → Deployments
   - Should show a new deployment in progress

3. **Streamlit Cloud**: https://share.streamlit.io
   - Look for your app, should show "Updating" or completed status

---

## Troubleshooting auto-deploy

### GitHub Actions: Deployment failed

**Check logs**: https://github.com/andyvox105/joblens/actions → click the failed workflow → see error details

Common issues:
- Missing `VERCEL_TOKEN` or `VERCEL_PROJECT_ID` in GitHub Secrets
- `vercel.json` is missing or malformed
- Node version mismatch (check `.nvmrc` or `package.json` engines)

### Vercel: Build failed

**Check logs**: https://vercel.com → joblens → Deployments → click failed deployment

Common issues:
- Missing environment variables (DATABASE_URL, GEMINI_API_KEY, APIFY_API_KEY)
- `npm run build` fails — usually Next.js config issue or missing deps
- TypeScript errors in the code

Fix and redeploy:

```bash
git push origin main  # Re-trigger GitHub Actions
```

### Streamlit Cloud: App not updating

Streamlit Cloud auto-deploys every commit to `main`. If it's not updating:

1. Check https://share.streamlit.io → your app → **⋮** → **View logs**
2. If logs show "requirements.txt not found", ensure `scraper/requirements.txt` exists
3. Manually trigger redeploy: app page → **⋮** → **Rerun** (or wait ~5 min for auto-redeploy)

### Database: Connection timeout

If Vercel shows `Error: connect ECONNREFUSED`:

1. Verify `DATABASE_URL` is correct in Vercel **Environment Variables**
2. Connection string must include `?sslmode=require` (Neon pooling format)
3. Verify Neon project is still active (free tier projects may sleep after 24h inactivity)

---

## Disable auto-deploy (if needed)

### Disable GitHub Actions

```bash
# Remove the workflow file
rm .github/workflows/deploy.yml
git add .github/workflows/deploy.yml
git commit -m "Disable auto-deploy"
git push origin main
```

### Disable Vercel auto-deploy

Go to https://vercel.com → joblens → Settings → Git → disable auto-deploy from branch

### Disable Streamlit Cloud auto-deploy

Streamlit Cloud always auto-deploys on push. To disable:
1. Pause the app: https://share.streamlit.io → your app → **⋮** → **Pause app**
2. To re-enable, click **Resume**

---

## Re-deploy manually (without pushing code)

If you only changed secrets/env vars and want to redeploy:

**Vercel:**
```bash
vercel deploy --prod
```

**Streamlit Cloud:**
Go to app page → **⋮** → **Rerun** (or just wait, it auto-redeploys)

---

## Next steps

After auto-deploy is working:

1. Set up a simple CI/CD pipeline to run tests on every PR (see `.github/workflows/deploy.yml`)
2. Add staging deployments (Vercel Preview deployments auto-create for each PR)
3. Monitor performance: Vercel Analytics + Neon monitoring dashboard
4. Set up alerts: Vercel alerts + Streamlit Cloud notifications
