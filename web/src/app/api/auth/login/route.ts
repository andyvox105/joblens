import { z } from "zod";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { verifyPassword, createSession, SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const LOGIN_RATE = { limit: 10, windowMs: 15 * 60 * 1000 }; // 10 lần / 15 phút / IP+username

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid username or password" }, { status: 400 });
  }

  const { username, password } = parsed.data;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = checkRateLimit(`login:${ip}:${username.toLowerCase()}`, LOGIN_RATE);
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many login attempts, try again later" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const db = getDb();

  const [user] = await db.select().from(users).where(eq(users.username, username));
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return Response.json({ error: "Invalid username or password" }, { status: 401 });
  }

  const { token, expiresAt } = await createSession(user.id);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE_OPTS, expires: expiresAt });

  return Response.json({ id: user.id, username: user.username });
}
