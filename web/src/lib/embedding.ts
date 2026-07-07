const MODEL = "gemini-embedding-001";
const DIMENSIONS = 768;

export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent`,
    {
      method: "POST",
      headers: {
        "X-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: { parts: [{ text: text.substring(0, 8000) }] },
        outputDimensionality: DIMENSIONS,
      }),
    }
  );

  const data = await res.json();
  if (data.error) {
    throw new Error(`Embedding failed: ${data.error.message}`);
  }

  const values: number[] = data.embedding.values;
  if (values.length !== DIMENSIONS) {
    throw new Error(`Unexpected embedding dimension: ${values.length}`);
  }
  return values;
}

// Text đại diện cho một job — dùng chung ở scraper và backfill
export function jobEmbeddingText(job: {
  title: string;
  company?: string | null;
  description?: string | null;
}): string {
  return `${job.title}\n${job.company || ""}\n${job.description || ""}`;
}

// Text đại diện cho một profile — dùng chung ở CV parse và matching
export function profileEmbeddingText(profile: {
  skills: unknown;
  experience: unknown;
  desiredSalary?: string | null;
}): string {
  const skills = (profile.skills as { name: string; years: number | null }[]) || [];
  const experience =
    (profile.experience as { title: string; company: string; highlights: string[] }[]) || [];
  const skillText = skills
    .map((s) => (s.years ? `${s.name} (${s.years} years)` : s.name))
    .join(", ");
  const expText = experience
    .map((e) => `${e.title} at ${e.company}: ${(e.highlights || []).join("; ")}`)
    .join("\n");
  return `Skills: ${skillText}\nExperience:\n${expText}`;
}
