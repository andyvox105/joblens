import { z } from "zod";
import { eq, and, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { users, sessions } from "@/lib/db/schema";
import { getSessionUser, hashPassword, verifyPassword, SESSION_COOKIE_NAME } from "@/lib/auth";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(200),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid password input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;
  const db = getDb();

  const [row] = await db.select().from(users).where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(currentPassword, row.passwordHash))) {
    return Response.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));

  // Revoke every other session for this account so a leaked/stolen session
  // token stops working the moment the password is changed — the main
  // reason to change a password is a suspected compromise.
  const cookieStore = await cookies();
  const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? "";
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, user.id), ne(sessions.token, currentToken)));

  return Response.json({ ok: true });
}
