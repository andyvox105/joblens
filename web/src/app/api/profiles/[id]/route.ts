import { getDb } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { profileSchema } from "@/lib/cv/schema";
import { eq, and } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const [row] = await getDb()
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, Number(id)), eq(profiles.userId, user.id)));
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(row);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid profile data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [row] = await getDb()
    .update(profiles)
    .set({
      skills: parsed.data.skills,
      experience: parsed.data.experience,
      education: parsed.data.education,
      languages: parsed.data.languages,
      desiredSalary: parsed.data.desiredSalary,
    })
    .where(and(eq(profiles.id, Number(id)), eq(profiles.userId, user.id)))
    .returning();

  if (!row) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(row);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const result = await getDb()
    .delete(profiles)
    .where(and(eq(profiles.id, Number(id)), eq(profiles.userId, user.id)))
    .returning({ id: profiles.id });

  if (result.length === 0) return Response.json({ error: "Not found" }, { status: 404 });
  return new Response(null, { status: 204 });
}
