import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { generateJson, parseJsonResponse } from "@/lib/llm";
import type { Locale } from "@/lib/i18n/shared";

const suggestionSchema = z.object({
  keywords: z.string().min(1),
  location: z.string().min(1),
});
const suggestionResponseSchema = z.array(suggestionSchema).min(1).max(5);

export type SearchSuggestion = z.infer<typeof suggestionSchema>;

// Gợi ý 3-5 cặp (keywords, location) để cào job dựa trên CV đã parse,
// thay vì bắt người dùng tự nghĩ từ khóa.
export async function suggestSearchQueries(
  profileId: number,
  locale: Locale
): Promise<SearchSuggestion[]> {
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, profileId));
  if (!profile) throw new Error(`Profile ${profileId} not found`);

  const profileSummary = JSON.stringify({
    skills: profile.skills,
    experience: profile.experience,
    education: profile.education,
    desiredSalary: profile.desiredSalary,
  });

  const languageName = locale === "en" ? "English" : "Vietnamese";
  const prompt = `You are a job-search assistant. Given this candidate profile (JSON), suggest 3 to 5 search queries to find job postings this candidate would be a strong fit for on LinkedIn.

Candidate profile:
${profileSummary}

Infer likely job titles from their experience and strongest skills. Vary seniority/title phrasing across suggestions rather than repeating the same query. Location should be a city/region name suitable for a LinkedIn job search (in ${languageName}), based on the candidate's background — default to "Vietnam" if nothing indicates otherwise.

Return ONLY a JSON array, 3 to 5 items, exact shape:
[{ "keywords": "<job title or search phrase>", "location": "<city or region>" }]`;

  const raw = await generateJson(prompt);
  return suggestionResponseSchema.parse(parseJsonResponse(raw));
}
