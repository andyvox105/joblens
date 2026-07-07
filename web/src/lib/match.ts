import { generateJson } from "@/lib/llm";
import { sql, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { jobs, profiles, matchResults } from "@/lib/db/schema";
import { profileEmbeddingText, generateEmbedding } from "@/lib/embedding";
import type { Locale } from "@/lib/i18n/shared";

const PER_CONFIG_TOP_N = 10; // top-N riêng cho mỗi config/keyword, đảm bảo keyword nào cũng có đại diện
const BATCH_SIZE = 10; // job mỗi lần gọi LLM, tránh vượt context/quota

const enrichItemSchema = z.object({
  job_id: z.number(),
  fit_score: z.number().min(0).max(100),
  matched_skills: z.array(z.string()).default([]),
  missing_skills: z.array(z.string()).default([]),
  reason: z.string().default(""),
  apply_tips: z.string().default(""),
});
const enrichResponseSchema = z.array(enrichItemSchema);

type CandidateJob = {
  id: number;
  title: string;
  company: string | null;
  description: string | null;
  salary: string | null;
  url: string;
  similarity: number;
};

// Trả về embedding của profile, generate + lưu lại nếu chưa có
async function resolveProfileEmbedding(profileId: number): Promise<number[]> {
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  if (!profile) throw new Error(`Profile ${profileId} not found`);

  let embedding = profile.embedding;
  if (!embedding) {
    embedding = await generateEmbedding(profileEmbeddingText(profile));
    await db.update(profiles).set({ embedding }).where(eq(profiles.id, profileId));
  }
  return embedding;
}

// Tầng 1: pgvector cosine top-N
export async function retrieveCandidates(profileId: number): Promise<CandidateJob[]> {
  const db = getDb();
  const embedding = await resolveProfileEmbedding(profileId);

  const vec = `[${embedding.join(",")}]`;
  // Top-N riêng theo từng config_id (keyword) để mỗi keyword đều có đại diện,
  // thay vì top-N chung toàn kho (dễ bị một keyword có nhiều job lấn át).
  const rows = await db.execute(sql`
    SELECT id, title, company, description, salary, url, similarity
    FROM (
      SELECT id, title, company, description, salary, url,
             1 - (embedding <=> ${vec}::vector) AS similarity,
             ROW_NUMBER() OVER (
               PARTITION BY config_id
               ORDER BY embedding <=> ${vec}::vector
             ) AS rn
      FROM jobs
      WHERE embedding IS NOT NULL
    ) ranked
    WHERE rn <= ${PER_CONFIG_TOP_N}
    ORDER BY similarity DESC
  `);
  return rows.rows as unknown as CandidateJob[];
}

// Lấy toàn bộ job (không giới hạn) thuộc một config cụ thể — dùng khi cào job
// đã được gắn sẵn với một CV, nên chấm điểm hết thay vì chỉ lấy top-N.
export async function retrieveCandidatesForConfig(
  profileId: number,
  configId: number
): Promise<CandidateJob[]> {
  const db = getDb();
  const embedding = await resolveProfileEmbedding(profileId);

  const vec = `[${embedding.join(",")}]`;
  const rows = await db.execute(sql`
    SELECT id, title, company, description, salary, url,
           1 - (embedding <=> ${vec}::vector) AS similarity
    FROM jobs
    WHERE embedding IS NOT NULL AND config_id = ${configId}
    ORDER BY embedding <=> ${vec}::vector
  `);
  return rows.rows as unknown as CandidateJob[];
}

// Tầng 2: LLM re-rank + enrich
export async function enrichCandidates(
  profileId: number,
  candidates: CandidateJob[],
  userId: number,
  locale: Locale
) {
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  if (!profile) throw new Error(`Profile ${profileId} not found`);

  const profileSummary = JSON.stringify({
    skills: profile.skills,
    experience: profile.experience,
    education: profile.education,
    languages: profile.languages,
    desiredSalary: profile.desiredSalary,
  });

  const languageName = locale === "en" ? "English" : "Vietnamese";
  const allResults: z.infer<typeof enrichResponseSchema> = [];

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    const jobsPayload = batch.map((j) => ({
      job_id: j.id,
      title: j.title,
      company: j.company,
      salary: j.salary,
      description: (j.description || "").substring(0, 3000),
    }));

    const prompt = `You are a career-matching assistant. Given a candidate profile and a list of jobs, score how well the candidate fits EACH job.

Candidate profile (JSON):
${profileSummary}

Jobs (JSON array):
${JSON.stringify(jobsPayload)}

Return ONLY a JSON array, one item per job, exact shape:
[{
  "job_id": <same id as input>,
  "fit_score": <0-100, integer. 80+ = strong fit, 50-79 = partial fit, <50 = weak fit>,
  "matched_skills": ["skills the candidate has that the job needs"],
  "missing_skills": ["skills the job needs that the candidate lacks"],
  "reason": "<2-3 sentences: why this fit score, in ${languageName}>",
  "apply_tips": "<1-2 sentences: what to emphasize when applying, in ${languageName}>"
}]

Score strictly based on skills overlap, seniority match, and domain relevance. Do not skip any job.`;

    const maxAttempts = 2; // fallback model đã nằm trong generateJson
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const raw = await generateJson(prompt);
        const parsed = enrichResponseSchema.parse(JSON.parse(raw));
        allResults.push(...parsed);
        break;
      } catch (err) {
        if (attempt === maxAttempts) {
          console.error(
            `Enrich batch ${i / BATCH_SIZE + 1} failed: ${(err as Error).message}`
          );
        } else {
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    }
  }

  // Lưu kết quả (upsert theo profile+job)
  const validJobIds = new Set(candidates.map((c) => c.id));
  const toSave = allResults.filter((r) => validJobIds.has(r.job_id));

  for (const r of toSave) {
    await db
      .insert(matchResults)
      .values({
        userId,
        profileId,
        jobId: r.job_id,
        fitScore: Math.round(r.fit_score),
        matchedSkills: r.matched_skills,
        missingSkills: r.missing_skills,
        reason: r.reason,
        applyTips: r.apply_tips,
      })
      .onConflictDoUpdate({
        target: [matchResults.profileId, matchResults.jobId],
        set: {
          fitScore: Math.round(r.fit_score),
          matchedSkills: r.matched_skills,
          missingSkills: r.missing_skills,
          reason: r.reason,
          applyTips: r.apply_tips,
          createdAt: sql`now()`,
        },
      });
  }

  return toSave.length;
}

export async function runMatch(profileId: number, userId: number, locale: Locale) {
  const candidates = await retrieveCandidates(profileId);
  if (candidates.length === 0) {
    return { candidates: 0, enriched: 0 };
  }
  const enriched = await enrichCandidates(profileId, candidates, userId, locale);
  return { candidates: candidates.length, enriched };
}

// Chấm điểm toàn bộ job vừa cào được của một config với một CV cụ thể
export async function runMatchForConfig(
  profileId: number,
  configId: number,
  userId: number,
  locale: Locale
) {
  const candidates = await retrieveCandidatesForConfig(profileId, configId);
  if (candidates.length === 0) {
    return { candidates: 0, enriched: 0 };
  }
  const enriched = await enrichCandidates(profileId, candidates, userId, locale);
  return { candidates: candidates.length, enriched };
}
