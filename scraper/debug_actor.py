"""Run this once to inspect the raw data the Apify actor returns."""
import json
from apify_client import ApifyClient
from dotenv import load_dotenv
import os

load_dotenv()

client = ApifyClient(os.getenv("APIFY_API_KEY"))

run = client.actor("curious_coder/linkedin-jobs-scraper").call(
    run_input={
        "urls": ["https://www.linkedin.com/jobs/search/?keywords=software+engineer"],
        "count": 10,
    }
)

items = list(client.dataset(run["defaultDatasetId"]).iterate_items())
print(f"\n=== {len(items)} item(s) returned ===\n")
for i, item in enumerate(items):
    print(f"--- Item {i} keys ---")
    print(json.dumps(item, indent=2, default=str))
    print()
