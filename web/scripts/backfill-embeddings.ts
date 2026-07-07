import { config } from "dotenv";
config({ path: ".env.local" });

import { getDb } from "@/lib/db";
import { jobs, profiles } from "@/lib/db/schema";
import {
  generateEmbedding,
  jobEmbeddingText,
  profileEmbeddingText,
} from "@/lib/embedding";
import { isNull, eq } from "drizzle-orm";

async function main() {
  const db = getDb();

  const pendingJobs = await db
    .select({
      id: jobs.id,
      title: jobs.title,
      company: jobs.company,
      description: jobs.description,
    })
    .from(jobs)
    .where(isNull(jobs.embedding));
  console.log(`Jobs missing embedding: ${pendingJobs.length}`);

  let done = 0;
  for (const job of pendingJobs) {
    try {
      const embedding = await generateEmbedding(jobEmbeddingText(job));
      await db.update(jobs).set({ embedding }).where(eq(jobs.id, job.id));
      done++;
      console.log(`  [${done}/${pendingJobs.length}] ✓ job#${job.id} ${job.title}`);
    } catch (err) {
      console.error(`  ✗ job#${job.id}: ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 400)); // rate limit free tier
  }

  const pendingProfiles = await db
    .select()
    .from(profiles)
    .where(isNull(profiles.embedding));
  console.log(`Profiles missing embedding: ${pendingProfiles.length}`);

  for (const p of pendingProfiles) {
    try {
      const embedding = await generateEmbedding(profileEmbeddingText(p));
      await db.update(profiles).set({ embedding }).where(eq(profiles.id, p.id));
      console.log(`  ✓ profile#${p.id} ${p.sourceFilename}`);
    } catch (err) {
      console.error(`  ✗ profile#${p.id}: ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  console.log("Done.");
  process.exit(0);
}

main();
