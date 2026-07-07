import subprocess
import sys
import os

import streamlit as st

# ensure db is ready
import db as database
from scrape import EXPERIENCE_LEVELS, CONTRACT_TYPES, REMOTE_OPTIONS, DATE_POSTED_OPTIONS
database.init_db()

EXPERIENCE_LABELS = {v: k.replace("-", " ").title() for k, v in EXPERIENCE_LEVELS.items()}
CONTRACT_LABELS = {v: k.replace("-", " ").title() for k, v in CONTRACT_TYPES.items()}
REMOTE_LABELS = {v: k.replace("-", " ").title() for k, v in REMOTE_OPTIONS.items()}
DATE_POSTED_LABELS = {v: k.title() for k, v in DATE_POSTED_OPTIONS.items()}


def _codes_to_csv(codes: list[str]) -> str:
    return ",".join(codes)


def _csv_to_codes(csv: str) -> list[str]:
    return [c for c in (csv or "").split(",") if c]

st.set_page_config(page_title="LinkedIn Jobs", page_icon="💼", layout="wide")
st.title("💼 LinkedIn Job Scraper")

if "user" not in st.session_state:
    st.session_state["user"] = None

if st.session_state["user"] is None:
    login_tab, register_tab = st.tabs(["Log in", "Register"])

    with login_tab:
        with st.form("login_form"):
            login_username = st.text_input("Username")
            login_password = st.text_input("Password", type="password")
            if st.form_submit_button("Log in", type="primary"):
                user = database.verify_password(login_username, login_password)
                if user:
                    st.session_state["user"] = user
                    st.rerun()
                else:
                    st.error("Invalid username or password.")

    with register_tab:
        with st.form("register_form"):
            reg_username = st.text_input("Choose a username")
            reg_password = st.text_input("Choose a password", type="password")
            reg_password2 = st.text_input("Confirm password", type="password")
            if st.form_submit_button("Register", type="primary"):
                if not reg_username.strip() or not reg_password:
                    st.warning("Username and password cannot be empty.")
                elif reg_password != reg_password2:
                    st.warning("Passwords do not match.")
                else:
                    try:
                        new_id = database.create_user(reg_username, reg_password)
                        st.session_state["user"] = {"id": new_id, "username": reg_username.strip()}
                        st.success("Account created — you're logged in.")
                        st.rerun()
                    except Exception:
                        st.error("Username already taken.")

    st.stop()

current_user = st.session_state["user"]

with st.sidebar:
    st.markdown(f"Logged in as **{current_user['username']}**")
    if st.button("Log out"):
        st.session_state["user"] = None
        st.rerun()

tab_home, tab_keywords, tab_config = st.tabs(["🏠 Jobs", "🔑 Keywords", "⚙️ Config"])


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 1 — HOME: job list grouped by keyword
# ═══════════════════════════════════════════════════════════════════════════════
with tab_home:
    remote_only = st.checkbox("Remote only")

    job_counts = database.count_jobs_by_keyword(current_user["id"])
    keywords_in_db = [k["keyword"] for k in database.list_keywords(current_user["id"])]

    # show keywords that have jobs, in order of keyword table
    displayed = [k for k in keywords_in_db if k in job_counts]
    # also show any orphan keyword groups (scraped but not in keyword table)
    orphans = [k for k in job_counts if k not in keywords_in_db]
    all_groups = displayed + orphans

    if not all_groups:
        st.info("No jobs yet. Go to the **Keywords** tab to add keywords and run a scrape.")
    else:
        for kw in all_groups:
            jobs = database.list_jobs(current_user["id"], keyword=kw, remote_only=remote_only)
            if not jobs:
                continue
            with st.expander(f"🔍 **{kw}** — {len(jobs)} job(s)", expanded=True):
                for job in jobs:
                    c1, c2, c3 = st.columns([5, 2, 1])
                    with c1:
                        remote_badge = "  🌐 Remote" if job["is_remote"] else ""
                        st.markdown(
                            f"**{job['title']}**  \n"
                            f"{job['company']} · {job['location']}{remote_badge}"
                        )
                    with c2:
                        scraped = (job["scraped_at"] or "")[:10]
                        st.caption(scraped)
                    with c3:
                        if job["apply_url"]:
                            st.link_button("Apply", job["apply_url"])
                    if job["description"]:
                        with st.popover("Description"):
                            desc = str(job["description"])
                            st.markdown(desc[:3000] + ("…" if len(desc) > 3000 else ""))
                    st.divider()


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 2 — KEYWORD MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════════
with tab_keywords:
    st.subheader("Add keyword")

    with st.form("add_kw_form", clear_on_submit=True):
        col1, col2, col3 = st.columns([3, 3, 1])
        with col1:
            new_kw = st.text_input("Keyword", placeholder="e.g. data engineer")
        with col2:
            new_loc = st.text_input("Location", placeholder="e.g. Vietnam")
        with col3:
            new_limit = st.number_input("Limit", min_value=10, max_value=200, value=20)

        f1, f2, f3, f4 = st.columns(4)
        with f1:
            new_exp_labels = st.multiselect("Experience level", list(EXPERIENCE_LABELS.values()))
        with f2:
            new_contract_labels = st.multiselect("Contract type", list(CONTRACT_LABELS.values()))
        with f3:
            new_remote_labels = st.multiselect("Remote", list(REMOTE_LABELS.values()))
        with f4:
            new_date_label = st.selectbox("Date posted", list(DATE_POSTED_LABELS.values()))

        submitted = st.form_submit_button("Add", type="primary")
        if submitted:
            if new_kw.strip():
                exp_codes = [k for k, v in EXPERIENCE_LABELS.items() if v in new_exp_labels]
                contract_codes = [k for k, v in CONTRACT_LABELS.items() if v in new_contract_labels]
                remote_codes = [k for k, v in REMOTE_LABELS.items() if v in new_remote_labels]
                date_code = next(k for k, v in DATE_POSTED_LABELS.items() if v == new_date_label)
                database.add_keyword(
                    current_user["id"], new_kw, new_loc, new_limit,
                    _codes_to_csv(exp_codes), _codes_to_csv(contract_codes),
                    _codes_to_csv(remote_codes), date_code,
                )
                st.success(f"Added **{new_kw}**")
                st.rerun()
            else:
                st.warning("Keyword cannot be empty.")

    st.divider()
    st.subheader("Saved keywords")

    kw_list = database.list_keywords(current_user["id"])
    if not kw_list:
        st.info("No keywords yet. Add one above.")
    else:
        for kw in kw_list:
            with st.container(border=True):
                col_info, col_run, col_edit, col_del = st.columns([5, 1, 1, 1])

                with col_info:
                    job_count = database.count_jobs_by_keyword(current_user["id"]).get(kw["keyword"], 0)
                    st.markdown(f"**{kw['keyword']}**")
                    st.caption(
                        f"Location: {kw['location'] or 'Any'} · "
                        f"Limit: {kw['job_limit']} · "
                        f"Jobs scraped: {job_count}"
                    )
                    filter_bits = []
                    if kw.get("experience_level"):
                        filter_bits.append("Level: " + ", ".join(
                            EXPERIENCE_LABELS.get(c, c) for c in _csv_to_codes(kw["experience_level"])
                        ))
                    if kw.get("contract_type"):
                        filter_bits.append("Contract: " + ", ".join(
                            CONTRACT_LABELS.get(c, c) for c in _csv_to_codes(kw["contract_type"])
                        ))
                    if kw.get("remote"):
                        filter_bits.append("Remote: " + ", ".join(
                            REMOTE_LABELS.get(c, c) for c in _csv_to_codes(kw["remote"])
                        ))
                    if kw.get("date_posted"):
                        filter_bits.append("Posted: " + DATE_POSTED_LABELS.get(kw["date_posted"], kw["date_posted"]))
                    if filter_bits:
                        st.caption(" · ".join(filter_bits))

                with col_run:
                    if st.button("▶ Run", key=f"run_{kw['id']}", type="primary"):
                        api_key = database.get_config("apify_api_key")
                        if not api_key:
                            st.error("Set Apify API key in Config tab first.")
                        else:
                            env = os.environ.copy()
                            env["APIFY_API_KEY"] = api_key
                            cmd = [
                                sys.executable,
                                os.path.join(os.path.dirname(__file__), "scrape.py"),
                                "--user-id", str(current_user["id"]),
                                "--keywords", kw["keyword"],
                                "--location", kw["location"] or "",
                                "--limit", str(kw["job_limit"]),
                                "--experience-level", kw.get("experience_level") or "",
                                "--contract-type", kw.get("contract_type") or "",
                                "--remote", kw.get("remote") or "",
                                "--date-posted", kw.get("date_posted") or "",
                            ]
                            with st.spinner(f"Scraping '{kw['keyword']}'…"):
                                result = subprocess.run(cmd, capture_output=True, text=True, env=env)
                            if result.returncode == 0:
                                last_line = result.stdout.strip().split("\n")[-1]
                                st.success(last_line)
                                st.rerun()
                            else:
                                st.error(result.stderr.strip() or "Scrape failed.")

                with col_edit:
                    if st.button("✏️ Edit", key=f"edit_{kw['id']}"):
                        st.session_state[f"editing_{kw['id']}"] = True

                with col_del:
                    if st.button("🗑️ Delete", key=f"del_{kw['id']}"):
                        database.delete_keyword(current_user["id"], kw["id"])
                        st.rerun()

            # inline edit form
            if st.session_state.get(f"editing_{kw['id']}"):
                with st.form(f"edit_form_{kw['id']}"):
                    e1, e2, e3 = st.columns([3, 3, 1])
                    with e1:
                        edit_kw = st.text_input("Keyword", value=kw["keyword"])
                    with e2:
                        edit_loc = st.text_input("Location", value=kw["location"])
                    with e3:
                        edit_limit = st.number_input("Limit", min_value=10, max_value=200, value=kw["job_limit"])

                    ef1, ef2, ef3, ef4 = st.columns(4)
                    with ef1:
                        edit_exp_labels = st.multiselect(
                            "Experience level", list(EXPERIENCE_LABELS.values()),
                            default=[EXPERIENCE_LABELS.get(c, c) for c in _csv_to_codes(kw.get("experience_level"))],
                        )
                    with ef2:
                        edit_contract_labels = st.multiselect(
                            "Contract type", list(CONTRACT_LABELS.values()),
                            default=[CONTRACT_LABELS.get(c, c) for c in _csv_to_codes(kw.get("contract_type"))],
                        )
                    with ef3:
                        edit_remote_labels = st.multiselect(
                            "Remote", list(REMOTE_LABELS.values()),
                            default=[REMOTE_LABELS.get(c, c) for c in _csv_to_codes(kw.get("remote"))],
                        )
                    with ef4:
                        date_values = list(DATE_POSTED_LABELS.values())
                        current_date_label = DATE_POSTED_LABELS.get(kw.get("date_posted") or "", date_values[0])
                        edit_date_label = st.selectbox(
                            "Date posted", date_values, index=date_values.index(current_date_label)
                        )

                    save, cancel = st.columns(2)
                    with save:
                        if st.form_submit_button("Save", type="primary"):
                            exp_codes = [k for k, v in EXPERIENCE_LABELS.items() if v in edit_exp_labels]
                            contract_codes = [k for k, v in CONTRACT_LABELS.items() if v in edit_contract_labels]
                            remote_codes = [k for k, v in REMOTE_LABELS.items() if v in edit_remote_labels]
                            date_code = next(k for k, v in DATE_POSTED_LABELS.items() if v == edit_date_label)
                            database.update_keyword(
                                current_user["id"], kw["id"], edit_kw, edit_loc, edit_limit,
                                _codes_to_csv(exp_codes), _codes_to_csv(contract_codes),
                                _codes_to_csv(remote_codes), date_code,
                            )
                            del st.session_state[f"editing_{kw['id']}"]
                            st.rerun()
                    with cancel:
                        if st.form_submit_button("Cancel"):
                            del st.session_state[f"editing_{kw['id']}"]
                            st.rerun()


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 3 — CONFIG
# ═══════════════════════════════════════════════════════════════════════════════
with tab_config:
    st.subheader("Apify settings")

    current_key = database.get_config("apify_api_key")
    masked = ("*" * (len(current_key) - 6) + current_key[-6:]) if len(current_key) > 6 else current_key

    if current_key:
        st.success(f"API key saved: `{masked}`")
    else:
        st.warning("No API key saved yet.")

    with st.form("config_form"):
        new_key = st.text_input(
            "Apify API key",
            type="password",
            placeholder="apify_api_...",
            help="Find your key at apify.com → Settings → Integrations",
        )
        if st.form_submit_button("Save", type="primary"):
            if new_key.strip():
                database.set_config("apify_api_key", new_key.strip())
                st.success("API key saved.")
                st.rerun()
            else:
                st.warning("Key cannot be empty.")

    st.divider()
    st.subheader("About")
    st.markdown("""
- **Apify actor:** `valig/linkedin-jobs-scraper`
- **Database:** `jobs.db` (SQLite, local)
- **Source:** `scrape.py`, `db.py`, `dashboard.py`
""")
