import { z } from "zod";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashPassword, createSession, SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS } from "@/lib/auth";

const registerSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(6).max(200),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid username or password", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { username, password } = parsed.data;
  const db = getDb();
  const passwordHash = await hashPassword(password);

  try {
    const [user] = await db.insert(users).values({ username, passwordHash }).returning();
    const { token, expiresAt } = await createSession(user.id);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE_OPTS, expires: expiresAt });

    return Response.json({ id: user.id, username: user.username }, { status: 201 });
  } catch {
    return Response.json({ error: "Username already taken" }, { status: 409 });
  }
}
