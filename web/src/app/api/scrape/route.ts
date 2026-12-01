import { z } from "zod";
import { scrapeAndStore } from "@/lib/scrape";
import { getDb } from "@/lib/db";
import { jobConfigs, jobs, profiles } from "@/lib/db/schema";
import { desc, eq, and, count } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";

// Cào + chấm điểm toàn bộ job vừa cào có thể mất nhiều phút (Apify + embedding + LLM enrich).
// 300s là trần của Vercel Hobby plan — scrape dài hơn sẽ bị cắt giữa chừng.
export const maxDuration = 300;

const scrapeSchema = z.object({
  keywords: z.string().trim().min(1),
  location: z.string().trim().min(1),
  profileId: z.coerce.number().int().positive(),
  level: z.string().optional(),
  jobType: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

// POST /api/scrape { keywords, location, profileId, level?, jobType?, limit? }
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = scrapeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "keywords, location and profileId are required" },
      { status: 400 }
    );
  }
  const { keywords, location, profileId, level, jobType, limit } = parsed.data;

  const [profile] = await getDb()
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, user.id)));
  if (!profile) {
    return Response.json({ error: "Profile not found" }, { status: 404 });
  }

  const locale = await getLocale();
  const wantsStream = request.headers.get("accept")?.includes("text/event-stream");

  if (!wantsStream) {
    try {
      const summary = await scrapeAndStore(
        { keywords, location, profileId, level, jobType, limit },
        user.id,
        locale
      );
      return Response.json(summary);
    } catch (err) {
      return Response.json({ error: (err as Error).message }, { status: 500 });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const summary = await scrapeAndStore(
          { keywords, location, profileId, level, jobType, limit },
          user.id,
          locale,
          (msg) => send("log", msg)
        );
        send("done", summary);
      } catch (err) {
        send("error", { error: (err as Error).message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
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
