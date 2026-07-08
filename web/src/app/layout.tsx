import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { getSessionUser } from "@/lib/auth";
import { getLocale, getDictionary } from "@/lib/i18n/server";
import { LocaleProvider } from "./locale-provider";
import SiteHeader from "./site-header";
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

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <LocaleProvider initialLocale={locale}>
          <SiteHeader user={user ? { username: user.username } : null} />
          <div className="flex-1">{children}</div>
          <footer className="border-t border-rule">
            <p className="mx-auto max-w-6xl px-6 py-4 font-data text-[11px] text-ink-soft sm:px-10">
              {dict.footer.tagline}
            </p>
          </footer>
        </LocaleProvider>
      </body>
    </html>
  );
}
