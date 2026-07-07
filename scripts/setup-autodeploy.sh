#!/bin/bash
set -e

echo "=== JobLens Auto-Deploy Setup ==="
echo

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}1. VERCEL SETUP${NC}"
echo "   → Go to https://vercel.com/account/tokens"
echo "   → Create a new token, copy it"
read -p "   Enter VERCEL_TOKEN: " VERCEL_TOKEN

echo "   → Go to https://vercel.com/account/settings (for ORG ID)"
echo "   → Copy your User/Team ID"
read -p "   Enter VERCEL_ORG_ID: " VERCEL_ORG_ID

echo "   → Create new project: https://vercel.com/new?source=github"
echo "   → Select joblens repo, root folder 'web'"
echo "   → After creating, go to Project Settings → General"
echo "   → Copy the Project ID"
read -p "   Enter VERCEL_PROJECT_ID: " VERCEL_PROJECT_ID

echo
echo -e "${BLUE}2. NEON DATABASE SETUP${NC}"
echo "   → Create project at https://neon.tech (free tier)"
echo "   → Enable Pooling in Connection Details"
echo "   → Copy the pooling connection string"
read -p "   Enter DATABASE_URL (Neon pooling string): " DATABASE_URL

echo
echo -e "${BLUE}3. API KEYS${NC}"
read -p "   Enter GEMINI_API_KEY (from https://ai.google.dev/aistudio): " GEMINI_API_KEY
read -p "   Enter APIFY_API_KEY (from https://apify.com/account/integrations): " APIFY_API_KEY

echo
echo -e "${YELLOW}Setting GitHub Secrets...${NC}"

# Add GitHub secrets
gh secret set VERCEL_TOKEN --body "$VERCEL_TOKEN" || echo "   ⚠ Could not set VERCEL_TOKEN (gh CLI not installed)"
gh secret set VERCEL_ORG_ID --body "$VERCEL_ORG_ID" || echo "   ⚠ Could not set VERCEL_ORG_ID"
gh secret set VERCEL_PROJECT_ID --body "$VERCEL_PROJECT_ID" || echo "   ⚠ Could not set VERCEL_PROJECT_ID"
gh secret set DATABASE_URL --body "$DATABASE_URL" || echo "   ⚠ Could not set DATABASE_URL"
gh secret set GEMINI_API_KEY --body "$GEMINI_API_KEY" || echo "   ⚠ Could not set GEMINI_API_KEY"
gh secret set APIFY_API_KEY --body "$APIFY_API_KEY" || echo "   ⚠ Could not set APIFY_API_KEY"

echo
echo -e "${GREEN}✓ GitHub Secrets set (if gh CLI is installed)${NC}"
echo

echo -e "${BLUE}4. VERCEL ENVIRONMENT VARIABLES${NC}"
echo "   → Go to https://vercel.com"
echo "   → Select your joblens project"
echo "   → Settings → Environment Variables"
echo "   → Add these (they auto-read from GitHub secrets):"
echo "     - DATABASE_URL"
echo "     - GEMINI_API_KEY"
echo "     - APIFY_API_KEY"
echo

echo -e "${BLUE}5. STREAMLIT CLOUD SETUP${NC}"
echo "   → Go to https://share.streamlit.io"
echo "   → Create new app: select repo joblens"
echo "   → Main file path: streamlit_app.py"
echo "   → Deploy"
echo "   → After deploy, go to app Settings (⋮ → Settings → Secrets)"
echo "   → Add:"
echo "     APIFY_API_KEY=<your key>"
echo "     DEFAULT_ADMIN_PASSWORD=<choose a password>"
echo

echo -e "${BLUE}6. INITIALIZE DATABASE (run locally)${NC}"
read -p "   Initialize database now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    export DATABASE_URL
    cd web
    npm install
    npm run db:push
    npm run db:seed-admin
    echo -e "${GREEN}✓ Database initialized${NC}"
fi

echo
echo -e "${GREEN}=== Setup Complete ===${NC}"
echo
echo "Next:"
echo "1. Verify Vercel & Streamlit Cloud deployments:"
echo "   - Vercel: https://vercel.com (should auto-deploy web/)"
echo "   - Streamlit: https://share.streamlit.io (should show your app)"
echo
echo "2. Push code to test auto-deploy:"
echo "   git push origin main"
echo
echo "3. Check deployment logs:"
echo "   - GitHub Actions: https://github.com/andyvox105/joblens/actions"
echo "   - Vercel: https://vercel.com → joblens → Deployments"
echo "   - Streamlit: app page → ⋮ → View logs"
