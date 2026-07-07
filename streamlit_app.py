# Placeholder for Streamlit Cloud — points to scraper/dashboard.py
# Streamlit Cloud needs a top-level file to recognize the repo.
# The actual app is in scraper/dashboard.py

import subprocess
import sys

# Re-run the actual dashboard from scraper/
if __name__ == "__main__":
    subprocess.run([sys.executable, "-m", "streamlit", "run", "scraper/dashboard.py"])
