import { generateJson, parseJsonResponse } from "@/lib/llm";
import { profileSchema, type Profile } from "./schema";

const PROMPT = `You are a CV/resume parser. Extract structured data from the CV text below.

Return ONLY a JSON object with this exact shape (no markdown, no explanation):
{
  "skills": [{ "name": "React", "years": 3 }],       // years: number or null if unknown
  "experience": [{ "title": "", "company": "", "start": "YYYY-MM", "end": "YYYY-MM or empty if current", "highlights": ["..."] }],
  "education": [{ "school": "", "degree": "", "field": "", "year": "" }],
  "languages": ["Vietnamese", "English"],
  "desiredSalary": ""                                 // empty if not stated
}

Rules:
- Extract ALL technical and soft skills mentioned. Estimate years from work history when possible, else null.
- Keep highlights as short bullet strings taken from the CV.
- Dates as strings; use "" when unknown.
- Do not invent information that is not in the CV.

CV text:
`;

export async function parseCv(cvText: string): Promise<Profile> {
  const maxAttempts = 2; // fallback model đã nằm trong generateJson
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const raw = await generateJson(PROMPT + cvText.substring(0, 30000));
      const json = parseJsonResponse(raw);
      return profileSchema.parse(json);
    } catch (err) {
      lastError = err as Error;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  }

  throw new Error(`CV parse failed: ${lastError?.message}`);
}
