import argparse
import sqlite3
from datetime import datetime, timezone

from apify_client import ApifyClient
from dotenv import load_dotenv
import os

load_dotenv()

ACTOR_ID = "valig/linkedin-jobs-scraper"

EXPERIENCE_LEVELS = {
    "internship": "1",
    "entry": "2",
    "associate": "3",
    "mid-senior": "4",
    "director": "5",
    "executive": "6",
}
CONTRACT_TYPES = {
    "full-time": "F",
    "part-time": "P",
    "contract": "C",
    "temporary": "T",
    "internship": "I",
    "other": "O",
}
REMOTE_OPTIONS = {
    "on-site": "1",
    "remote": "2",
    "hybrid": "3",
}
DATE_POSTED_OPTIONS = {
    "any": "",
    "month": "r2592000",
    "week": "r604800",
    "day": "r86400",
}


def strip_html(html: str) -> str:
    import re
    return re.sub(r"<[^>]+>", " ", html or "").strip()


def run_scrape(
    user_id: int,
    keywords: str,
    location: str,
    limit: int,
    experience_level: str = "",
    contract_type: str = "",
    remote: str = "",
    date_posted: str = "",
) -> int:
    from db import init_db, get_conn

    from db import get_config
    api_key = os.getenv("APIFY_API_KEY") or get_config("apify_api_key") or ""
    if not api_key or api_key == "your_apify_api_key_here":
        raise SystemExit("Set APIFY_API_KEY in the Config tab or .env before running.")

    client = ApifyClient(api_key)

    run_input: dict = {"title": keywords, "location": location, "limit": max(limit, 10)}
    if experience_level:
        run_input["experienceLevel"] = experience_level.split(",")
    if contract_type:
        run_input["contractType"] = contract_type.split(",")
    if remote:
        run_input["remote"] = remote.split(",")
    if date_posted:
        run_input["datePosted"] = date_posted

    print(f"Keywords   : {keywords}")
    print(f"Location   : {location}")
    print(f"Limit      : {limit}")
    print(f"Filters    : experienceLevel={experience_level} contractType={contract_type} "
          f"remote={remote} datePosted={date_posted}")
    print("Running Apify actor…")

    run = client.actor(ACTOR_ID).call(run_input=run_input)

    dataset_id = run.get("defaultDatasetId")
    if not dataset_id:
        raise SystemExit("Actor run produced no dataset.")

    items = list(client.dataset(dataset_id).iterate_items())
    print(f"Actor returned {len(items)} item(s)")

    init_db()
    now = datetime.now(timezone.utc).isoformat()
    inserted = 0

    with get_conn() as conn:
        for item in items:
            title = item.get("title") or ""
            company = item.get("companyName") or ""
            location_val = item.get("location") or ""
            description = strip_html(item.get("descriptionHtml") or "") or item.get("description") or ""
            apply_url = item.get("url") or ""
            item_remote_flag = (item.get("workType") or "") + (item.get("location") or "") + title
            is_remote = 1 if "remote" in item_remote_flag.lower() else 0

            try:
                conn.execute(
                    """
                    INSERT OR IGNORE INTO jobs
                        (user_id, keyword, title, company, location, is_remote, description, apply_url, scraped_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (user_id, keywords, title, company, location_val, is_remote, description, apply_url, now),
                )
                if conn.execute("SELECT changes()").fetchone()[0]:
                    inserted += 1
            except sqlite3.Error as e:
                print(f"  DB error for '{title}': {e}")
        conn.commit()

    print(f"Inserted {inserted} new job(s)")
    return inserted


def main() -> None:
    parser = argparse.ArgumentParser(description="Scrape LinkedIn jobs via Apify")
    parser.add_argument("--user-id", type=int, required=True)
    parser.add_argument("--keywords", default="")
    parser.add_argument("--location", default="")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--experience-level", default="", help="Comma-separated codes, e.g. 4,5")
    parser.add_argument("--contract-type", default="", help="Comma-separated codes, e.g. F,P")
    parser.add_argument("--remote", default="", help="Comma-separated codes, e.g. 2,3")
    parser.add_argument("--date-posted", default="", help="One of: '', r2592000, r604800, r86400")
    args = parser.parse_args()
    run_scrape(
        args.user_id,
        args.keywords,
        args.location,
        args.limit,
        args.experience_level,
        args.contract_type,
        args.remote,
        args.date_posted,
    )


if __name__ == "__main__":
    main()
