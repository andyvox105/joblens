import { z } from "zod";
import { runMatch } from "@/lib/match";
import { getDb } from "@/lib/db";
import { matchResults, jobs, jobConfigs, profiles } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";
import { parsePositiveInt } from "@/lib/validation";

// Chấm điểm match qua embedding + LLM cho nhiều job thường mất hơn 10s (timeout mặc định của Vercel).
export const maxDuration = 60;

// POST /api/match  { profileId: 1 } → chạy matching, trả summary
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ profileId: z.coerce.number().int().positive() }).safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "profileId is required" }, { status: 400 });
  }
  const { profileId } = parsed.data;

  const [profile] = await getDb()
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, user.id)));
  if (!profile) {
    return Response.json({ error: "Profile not found" }, { status: 404 });
  }

  try {
    const locale = await getLocale();
    const result = await runMatch(profileId, user.id, locale);
    return Response.json(result);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// GET /api/match?profileId=1 → kết quả đã enrich, sort theo fit score
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const profileId = parsePositiveInt(url.searchParams.get("profileId"));
  if (!profileId) {
    return Response.json({ error: "profileId is required" }, { status: 400 });
  }

  const rows = await getDb()
    .select({
      id: matchResults.id,
      jobId: matchResults.jobId,
      fitScore: matchResults.fitScore,
      matchedSkills: matchResults.matchedSkills,
      missingSkills: matchResults.missingSkills,
      reason: matchResults.reason,
      applyTips: matchResults.applyTips,
      title: jobs.title,
      company: jobs.company,
      salary: jobs.salary,
      url: jobs.url,
      keywords: jobConfigs.keywords,
    })
    .from(matchResults)
    .innerJoin(jobs, eq(matchResults.jobId, jobs.id))
    .leftJoin(jobConfigs, eq(jobs.configId, jobConfigs.id))
    .where(and(eq(matchResults.profileId, profileId), eq(matchResults.userId, user.id)))
    .orderBy(desc(matchResults.fitScore));

  return Response.json(rows);
}
