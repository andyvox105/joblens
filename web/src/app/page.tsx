import Link from "next/link";
import { getDb } from "@/lib/db";
import { jobs, profiles, matchResults } from "@/lib/db/schema";
import { count, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { DemoButton } from "./demo-button";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  const dict = getDictionary(await getLocale());

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-6">
        <h1 className="font-display text-4xl leading-tight">{dict.home.headline}</h1>
        <p className="max-w-2xl text-ink-soft">{dict.home.subcopyLoggedOut}</p>
        <div className="flex flex-wrap items-center gap-5 font-data text-sm uppercase tracking-wide">
          <DemoButton />
          <Link href="/login" className="underline underline-offset-4 hover:text-accent">
            {dict.home.loginCta}
          </Link>
          <Link href="/register" className="underline underline-offset-4 hover:text-accent">
            {dict.home.registerCta}
          </Link>
        </div>
      </main>
    );
  }

  const db = getDb();
  const [[jobCount], [profileCount], [matchCount]] = await Promise.all([
    db.select({ n: count() }).from(jobs).where(eq(jobs.userId, user.id)),
    db.select({ n: count() }).from(profiles).where(eq(profiles.userId, user.id)),
    db.select({ n: count() }).from(matchResults).where(eq(matchResults.userId, user.id)),
  ]);

  const entries = [
    { numeral: "I", href: "/scrape", ...dict.home.entries[0], stat: jobCount.n },
    { numeral: "II", href: "/cv", ...dict.home.entries[1], stat: profileCount.n },
    { numeral: "III", href: "/matches", ...dict.home.entries[2], stat: matchCount.n },
  ];

  return (
    <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-10">
      <div className="space-y-3">
        <p className="font-data text-xs uppercase tracking-widest text-ink-soft">
          {dict.home.eyebrow}
        </p>
        <h1 className="font-display text-4xl leading-tight">{dict.home.headline}</h1>
        <p className="max-w-2xl text-ink-soft">{dict.home.subcopyLoggedIn}</p>
      </div>

      <div className="border-t border-rule">
        {entries.map((e) => (
          <Link
            key={e.href}
            href={e.href}
            className="group flex items-baseline gap-6 border-b border-rule py-6 transition-colors hover:bg-paper-raised"
          >
            <span className="font-display text-3xl text-ink-soft w-10 shrink-0">
              {e.numeral}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl group-hover:text-accent">
                {e.title}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{e.desc}</p>
            </div>
            <div className="shrink-0 text-right font-data">
              <p className="text-2xl">{e.stat}</p>
              <p className="text-[11px] uppercase tracking-wide text-ink-soft">
                {e.unit}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
