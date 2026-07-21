import { ApifyClient } from "apify-client";
import { getDb } from "@/lib/db";
import { jobs, jobConfigs } from "@/lib/db/schema";
import { generateEmbeddings, jobEmbeddingText } from "@/lib/embedding";
import { runMatchForConfig } from "@/lib/match";
import type { Locale } from "@/lib/i18n/shared";

const APIFY_ACTOR_ID = "valig/linkedin-jobs-scraper";

export interface JobInput {
  keywords: string;
  location: string;
  level?: string;
  jobType?: string;
  source?: string;
  limit?: number;
  profileId?: number;
}

export interface NormalizedJob {
  title: string;
  company: string;
  description: string;
  requiredSkills: string[];
  salary: string;
  url: string;
  postedDate: Date | null;
}

export interface ScrapeSummary {
  configId: number;
  fetched: number;
  inserted: number;
  skipped: number;
  failed: number;
  matched: { candidates: number; enriched: number; failedBatches: number } | null;
}

const LEVEL_MAP: Record<string, string> = {
  internship: "1",
  entry: "2",
  associate: "3",
  "mid-senior": "4",
  director: "5",
  executive: "6",
};

const TYPE_MAP: Record<string, string> = {
  "full-time": "F",
  "part-time": "P",
  contract: "C",
  temporary: "T",
  internship: "I",
  other: "O",
};

export async function fetchJobsFromApify(input: JobInput): Promise<NormalizedJob[]> {
  const apiKey = process.env.APIFY_API_KEY;
  if (!apiKey) throw new Error("APIFY_API_KEY not set");

  const client = new ApifyClient({ token: apiKey });

  const apifyInput: Record<string, unknown> = {
    title: input.keywords,
    location: input.location,
    limit: input.limit || 50,
  };
  if (input.level && LEVEL_MAP[input.level]) {
    apifyInput.experienceLevel = [LEVEL_MAP[input.level]];
  }
  if (input.jobType && TYPE_MAP[input.jobType]) {
    apifyInput.contractType = [TYPE_MAP[input.jobType]];
  }

  const run = await client.actor(APIFY_ACTOR_ID).call(apifyInput);
  if (!run.defaultDatasetId) {
    throw new Error("Actor run produced no dataset");
  }

  const items = await client.dataset(run.defaultDatasetId).listItems();

  /* eslint-disable @typescript-eslint/no-explicit-any */
  return items.items.map((item: any) => ({
    title: item.title || "",
    company: item.companyName || "",
    description: item.description || "",
    requiredSkills: item.requiredSkills || [],
    salary: item.salary || "",
    url: item.url || "",
    postedDate: item.postedDate ? new Date(item.postedDate) : null,
  }));
}

export async function scrapeAndStore(
  input: JobInput,
  userId: number,
  locale: Locale,
  log: (msg: string) => void = () => {}
): Promise<ScrapeSummary> {
  const db = getDb();

  const [config] = await db
    .insert(jobConfigs)
    .values({
      userId,
      keywords: input.keywords,
      location: input.location,
      level: input.level || "",
      jobType: input.jobType || "",
      source: input.source || "linkedin",
      maxResults: input.limit || 50,
    })
    .returning();

  log(`✓ Saved config ID: ${config.id}`);
  log("🔄 Calling Apify actor...");

  const normalizedJobs = await fetchJobsFromApify(input);
  log(`✓ Fetched ${normalizedJobs.length} items from Apify`);

  let inserted = 0;
  let skipped = 0;
  let failed = 0;

  // Embed tất cả job trong một (vài) request batch thay vì tuần tự từng job
  log("🔄 Generating embeddings...");
  let embeddings: (number[] | null)[];
  try {
    embeddings = await generateEmbeddings(normalizedJobs.map(jobEmbeddingText));
  } catch (err) {
    log(`  ✗ Batch embedding failed: ${(err as Error).message}`);
    embeddings = normalizedJobs.map(() => null);
  }

  for (let i = 0; i < normalizedJobs.length; i++) {
    const job = normalizedJobs[i];
    const progress = `${i + 1}/${normalizedJobs.length}`;
    try {
      const result = await db
        .insert(jobs)
        .values({
          userId,
          configId: config.id,
          title: job.title,
          company: job.company,
          description: job.description,
          requiredSkills: job.requiredSkills,
          salary: job.salary,
          url: job.url,
          postedDate: job.postedDate,
          embedding: embeddings[i],
        })
        .onConflictDoNothing({ target: [jobs.userId, jobs.url] })
        .returning();

      if (result.length > 0) {
        inserted++;
        log(`  [${progress}] ✓ ${job.title}`);
      } else {
        skipped++;
        log(`  [${progress}] ⊘ ${job.title} (duplicate URL)`);
      }
    } catch (err) {
      failed++;
      log(`  [${progress}] ✗ ${job.title}: ${(err as Error).message}`);
    }
  }

  let matched: ScrapeSummary["matched"] = null;
  if (input.profileId) {
    log(
      locale === "en"
        ? `🎯 Scoring newly scraped jobs against CV #${input.profileId}...`
        : `🎯 Chấm điểm job vừa cào với CV #${input.profileId}...`
    );
    matched = await runMatchForConfig(input.profileId, config.id, userId, locale);
    log(
      locale === "en"
        ? `✓ Scoring done: ${matched.enriched}/${matched.candidates} jobs`
        : `✓ Chấm điểm xong: ${matched.enriched}/${matched.candidates} job`
    );
    if (matched.failedBatches > 0) {
      log(
        locale === "en"
          ? `⚠ ${matched.failedBatches} scoring batch(es) failed — some jobs were not scored, run match again to retry`
          : `⚠ ${matched.failedBatches} lô chấm điểm bị lỗi — một số job chưa được chấm, chạy match lại để thử lại`
      );
    }
  }

  return {
    configId: config.id,
    fetched: normalizedJobs.length,
    inserted,
    skipped,
    failed,
    matched,
  };
}
