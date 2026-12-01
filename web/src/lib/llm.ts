import { GoogleGenerativeAI } from "@google/generative-ai";

// Thứ tự fallback khi model bị quá tải (503) hoặc hết quota (429)
const MODEL_CHAIN = [
  "gemini-flash-latest",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-lite-latest",
];

const RETRIABLE_PATTERN = /\b(429|500|502|503|504)\b|overloaded|fetch failed|ECONNRESET|ETIMEDOUT/i;

/**
 * Strip optional markdown code fences (```json ... ```) before parsing JSON.
 */
export function parseJsonResponse<T = unknown>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i);
  const payload = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(payload) as T;
}

// Gọi Gemini yêu cầu trả JSON; thử lần lượt các model trong chain,
// mỗi model retry tối đa 2 lần trước khi chuyển model kế tiếp.
export async function generateJson(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not set");
  const genAI = new GoogleGenerativeAI(apiKey);

  let lastError: Error | null = null;

  for (const modelName of MODEL_CHAIN) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: { responseMimeType: "application/json" },
    });

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await model.generateContent(prompt);
        return result.response.text();
      } catch (err) {
        lastError = err as Error;
        if (!RETRIABLE_PATTERN.test(lastError.message)) throw lastError;
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
      }
    }
    // model này quá tải → thử model kế tiếp
  }

  throw new Error(`All Gemini models unavailable: ${lastError?.message}`);
}
