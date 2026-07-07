import { scrapeAndStore } from "@/lib/scrape";
import { getDb } from "@/lib/db";
import { jobConfigs, jobs, profiles } from "@/lib/db/schema";
import { desc, eq, and, count } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";

// Cào + chấm điểm toàn bộ job vừa cào có thể mất nhiều phút (Apify + embedding + LLM enrich).
// 300s là trần của Vercel Hobby plan — scrape dài hơn sẽ bị cắt giữa chừng.
export const maxDuration = 300;

// POST /api/scrape { keywords, location, profileId, level?, jobType?, limit? }
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const keywords = String(body.keywords || "").trim();
  const location = String(body.location || "").trim();
  const profileId = Number(body.profileId);
  if (!keywords || !location || !profileId) {
    return Response.json(
      { error: "keywords, location and profileId are required" },
      { status: 400 }
    );
  }

  const [profile] = await getDb()
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, user.id)));
  if (!profile) {
    return Response.json({ error: "Profile not found" }, { status: 404 });
  }

  try {
    const locale = await getLocale();
    const summary = await scrapeAndStore(
      {
        keywords,
        location,
        profileId,
        level: body.level || undefined,
        jobType: body.jobType || undefined,
        limit: body.limit ? Number(body.limit) : undefined,
      },
      user.id,
      locale
    );
    return Response.json(summary);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}

// GET /api/scrape → lịch sử config kèm số job đã cào
export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const rows = await db
    .select({
      id: jobConfigs.id,
      keywords: jobConfigs.keywords,
      location: jobConfigs.location,
      level: jobConfigs.level,
      jobType: jobConfigs.jobType,
      maxResults: jobConfigs.maxResults,
      createdAt: jobConfigs.createdAt,
      jobCount: count(jobs.id),
    })
    .from(jobConfigs)
    .leftJoin(jobs, eq(jobs.configId, jobConfigs.id))
    .where(eq(jobConfigs.userId, user.id))
    .groupBy(jobConfigs.id)
    .orderBy(desc(jobConfigs.createdAt));

  return Response.json(rows);
}
