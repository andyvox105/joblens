import { getDb } from "@/lib/db";
import { jobs } from "@/lib/db/schema";
import { desc, eq, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { parsePositiveInt } from "@/lib/validation";

// GET /api/jobs?configId=6 → danh sách job đã cào của một config
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const configId = parsePositiveInt(url.searchParams.get("configId"));
  if (!configId) {
    return Response.json({ error: "configId is required" }, { status: 400 });
  }

  const rows = await getDb()
    .select({
      id: jobs.id,
      title: jobs.title,
      company: jobs.company,
      salary: jobs.salary,
      url: jobs.url,
      postedDate: jobs.postedDate,
      scrapedAt: jobs.scrapedAt,
    })
    .from(jobs)
    .where(and(eq(jobs.configId, configId), eq(jobs.userId, user.id)))
    .orderBy(desc(jobs.scrapedAt));

  return Response.json(rows);
}
