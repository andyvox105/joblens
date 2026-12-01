import { getDb } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { suggestSearchQueries } from "@/lib/suggestSearch";
import { eq, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";
import { parsePositiveInt } from "@/lib/validation";

// Gợi ý từ khóa tìm kiếm qua LLM thường mất hơn 10s (timeout mặc định của Vercel).
export const maxDuration = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const profileId = parsePositiveInt(id);
  if (!profileId) return Response.json({ error: "Invalid profile ID" }, { status: 400 });

  const [row] = await getDb()
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, user.id)));
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const locale = await getLocale();
    const suggestions = await suggestSearchQueries(profileId, locale);
    await getDb()
      .update(profiles)
      .set({ suggestedSearches: suggestions })
      .where(and(eq(profiles.id, profileId), eq(profiles.userId, user.id)));
    return Response.json(suggestions);
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
