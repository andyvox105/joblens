const MODEL = "gemini-embedding-001";
const DIMENSIONS = 768;
const EMBED_BATCH_SIZE = 100; // trần của batchEmbedContents

function requireApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");
  return apiKey;
}

const RETRIABLE_HTTP_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_EMBED_ATTEMPTS = 3;

async function callEmbeddingApi(endpoint: string, body: unknown): Promise<unknown> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_EMBED_ATTEMPTS; attempt++) {
    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:${endpoint}`,
        {
          method: "POST",
          headers: {
            "X-goog-api-key": requireApiKey(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );
    } catch (err) {
      lastError = err as Error;
      if (attempt === MAX_EMBED_ATTEMPTS) throw lastError;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }

    if (res.ok) {
      return res.json();
    }

    const text = await res.text();
    let message = text.slice(0, 300);
    try {
      message = (JSON.parse(text) as { error?: { message?: string } }).error?.message || message;
    } catch {
      // giữ nguyên body thô nếu không phải JSON (vd trang lỗi HTML)
    }
    lastError = new Error(`Embedding failed (HTTP ${res.status}): ${message}`);

    if (!RETRIABLE_HTTP_STATUSES.has(res.status) || attempt === MAX_EMBED_ATTEMPTS) {
      throw lastError;
    }

    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }

  throw lastError ?? new Error("Embedding failed");
}

function assertDimensions(values: number[]): number[] {
  if (values.length !== DIMENSIONS) {
    throw new Error(`Unexpected embedding dimension: ${values.length}`);
  }
  return values;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const data = (await callEmbeddingApi("embedContent", {
    content: { parts: [{ text: text.substring(0, 8000) }] },
    outputDimensionality: DIMENSIONS,
  })) as { embedding: { values: number[] } };

  return assertDimensions(data.embedding.values);
}

// Embed nhiều text trong một request (tự chia theo trần 100 của API) —
// nhanh hơn nhiều so với gọi tuần tự từng job khi cào.
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    const data = (await callEmbeddingApi("batchEmbedContents", {
      requests: batch.map((text) => ({
        model: `models/${MODEL}`,
        content: { parts: [{ text: text.substring(0, 8000) }] },
        outputDimensionality: DIMENSIONS,
      })),
    })) as { embeddings: { values: number[] }[] };

    if (data.embeddings.length !== batch.length) {
      throw new Error(
        `Batch embedding count mismatch: got ${data.embeddings.length}, expected ${batch.length}`
      );
    }
    results.push(...data.embeddings.map((e) => assertDimensions(e.values)));
  }
  return results;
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
