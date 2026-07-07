import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { getSessionUser } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { LocaleProvider } from "./locale-provider";
import LanguageToggle from "./language-toggle";
import LogoutButton from "./logout-button";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT", "WONK"],
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export async function generateMetadata(): Promise<Metadata> {
  const dict = getDictionary(await getLocale());
  return { title: dict.meta.title, description: dict.meta.description };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();
  const locale = await getLocale();
  const dict = getDictionary(locale);

  const NAV = [
    { href: "/scrape", label: dict.nav.scrape },
    { href: "/cv", label: dict.nav.cv },
    { href: "/matches", label: dict.nav.matches },
  ];

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <LocaleProvider initialLocale={locale}>
          <header className="border-b border-rule">
            <div className="mx-auto flex max-w-4xl flex-col gap-3 px-6 py-6 sm:flex-row sm:items-end sm:justify-between">
              <Link href="/" className="font-display text-2xl tracking-tight">
                {dict.nav.brand}
              </Link>
              <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 font-data text-xs uppercase tracking-wide text-ink-soft">
                {NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="hover:text-accent hover:underline underline-offset-4"
                  >
                    {item.label}
                  </Link>
                ))}
                <LanguageToggle />
                {user ? (
                  <>
                    <span>{user.username}</span>
                    <LogoutButton />
                  </>
                ) : (
                  <>
                    <Link href="/login" className="hover:text-accent hover:underline underline-offset-4">
                      {dict.nav.login}
                    </Link>
                    <Link href="/register" className="hover:text-accent hover:underline underline-offset-4">
                      {dict.nav.register}
                    </Link>
                  </>
                )}
              </nav>
            </div>
          </header>
          <div className="flex-1">{children}</div>
          <footer className="border-t border-rule">
            <p className="mx-auto max-w-4xl px-6 py-4 font-data text-[11px] text-ink-soft">
              {dict.footer.tagline}
            </p>
          </footer>
        </LocaleProvider>
      </body>
    </html>
  );
}
