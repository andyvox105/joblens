import { config } from "dotenv";
config({ path: ".env.local" });
import { scrapeAndStore, type JobInput } from "@/lib/scrape";

// CLI parsing
const args = process.argv.slice(2);
const input: JobInput = {
  keywords: "software engineer",
  location: "Vietnam",
};
let userId: number | undefined;

for (let i = 0; i < args.length; i += 2) {
  const key = args[i].replace(/^--/, "");
  const value = args[i + 1];

  if (key === "keywords") input.keywords = value;
  if (key === "location") input.location = value;
  if (key === "level") input.level = value;
  if (key === "job-type") input.jobType = value;
  if (key === "source") input.source = value;
  if (key === "limit") input.limit = parseInt(value, 10);
  if (key === "profile-id") input.profileId = parseInt(value, 10);
  if (key === "user-id") userId = parseInt(value, 10);
}

if (!userId) {
  console.error("Error: --user-id is required");
  process.exit(1);
}

console.log(
  `📋 Starting scrape: keywords="${input.keywords}", location="${input.location}"`
);

scrapeAndStore(input, userId, "vi", console.log)
  .then((summary) => {
    console.log(
      `\n📊 Summary: ${summary.inserted} inserted, ${summary.skipped} skipped, ${summary.failed} failed`
    );
    console.log(`Config ID: ${summary.configId}`);
    if (summary.matched) {
      console.log(
        `Matched: ${summary.matched.enriched}/${summary.matched.candidates} enriched`
      );
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error("Error:", err.message);
    process.exit(1);
  });
