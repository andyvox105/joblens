import { getDb } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { extractText } from "@/lib/cv/extract";
import { parseCv } from "@/lib/cv/parse";
import { desc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";

// Trích xuất text + gọi LLM để parse CV thường mất hơn 10s (timeout mặc định của Vercel).
export const maxDuration = 60;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await getDb()
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .orderBy(desc(profiles.id));
  return Response.json(rows);
}

const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return Response.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (file.size > MAX_CV_BYTES) {
    return Response.json(
      { error: "File too large (max 10 MB)" },
      { status: 413 }
    );
  }

  let text: string;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    text = await extractText(buffer, file.name);
  } catch (err) {
    return Response.json(
      { error: `Text extraction failed: ${(err as Error).message}` },
      { status: 422 }
    );
  }

  if (text.trim().length < 50) {
    return Response.json(
      { error: "Extracted text is too short — is this a valid CV?" },
      { status: 422 }
    );
  }

  let parsed;
  try {
    parsed = await parseCv(text);
  } catch (err) {
    return Response.json(
      { error: (err as Error).message },
      { status: 502 }
    );
  }

  const [row] = await getDb()
    .insert(profiles)
    .values({
      userId: user.id,
      sourceFilename: file.name,
      skills: parsed.skills,
      experience: parsed.experience,
      education: parsed.education,
      languages: parsed.languages,
      desiredSalary: parsed.desiredSalary,
    })
    .returning();

  return Response.json(row, { status: 201 });
}
