import { cookies } from "next/headers";
import { createSession, SESSION_COOKIE_NAME, SESSION_COOKIE_OPTS } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { ensureDemoUserAndData } from "@/lib/demo-seed";
import { getLocale } from "@/lib/i18n/server";

const DEMO_RATE = { limit: 20, windowMs: 60 * 1000 }; // 20 requests / minute / IP

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = checkRateLimit(`demo:${ip}`, DEMO_RATE);
  if (!rate.allowed) {
    return Response.json(
      { error: "Too many requests, try again later" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const locale = await getLocale();
    const demoUser = await ensureDemoUserAndData(locale);
    const { token, expiresAt } = await createSession(demoUser.id);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE_OPTS, expires: expiresAt });

    return Response.json({ id: demoUser.id, username: demoUser.username });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
}
