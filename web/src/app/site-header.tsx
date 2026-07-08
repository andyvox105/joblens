"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "./locale-provider";
import LanguageToggle from "./language-toggle";
import UserMenu from "./user-menu";

export default function SiteHeader({ user }: { user: { username: string } | null }) {
  const { dict } = useI18n();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const NAV = [
    { href: "/scrape", label: dict.nav.scrape },
    { href: "/cv", label: dict.nav.cv },
    { href: "/matches", label: dict.nav.matches },
  ];

  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
        <Link href="/" className="font-display text-2xl tracking-tight">
          {dict.nav.brand}
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-x-8 font-data text-xs uppercase tracking-wide text-ink-soft sm:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`pb-1 transition-colors hover:text-accent ${
                pathname === item.href
                  ? "border-b-2 border-accent text-ink"
                  : "border-b-2 border-transparent"
              }`}
            >
              {item.label}
            </Link>
          ))}

          <div className="ml-2 flex items-center gap-x-6 border-l border-rule pl-6">
            <LanguageToggle />
            {user ? (
              <UserMenu username={user.username} />
            ) : (
              <div className="flex items-center gap-x-6">
                <Link href="/login" className="hover:text-accent hover:underline underline-offset-4">
                  {dict.nav.login}
                </Link>
                <Link href="/register" className="hover:text-accent hover:underline underline-offset-4">
                  {dict.nav.register}
                </Link>
              </div>
            )}
          </div>
        </nav>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? dict.nav.menuClose : dict.nav.menuOpen}
          className="flex h-8 w-8 flex-col items-center justify-center gap-1.5 sm:hidden"
        >
          <span
            className={`h-px w-6 bg-ink transition-transform ${menuOpen ? "translate-y-[7px] rotate-45" : ""}`}
          />
          <span className={`h-px w-6 bg-ink transition-opacity ${menuOpen ? "opacity-0" : ""}`} />
          <span
            className={`h-px w-6 bg-ink transition-transform ${menuOpen ? "-translate-y-[7px] -rotate-45" : ""}`}
          />
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <div className="border-t border-rule px-6 py-4 font-data text-sm uppercase tracking-wide sm:hidden">
          <nav className="flex flex-col gap-4">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={pathname === item.href ? "text-accent" : "text-ink-soft"}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 flex items-center justify-between border-t border-rule pt-4 normal-case tracking-normal">
            <LanguageToggle />
            {user ? (
              <UserMenu username={user.username} />
            ) : (
              <div className="flex items-center gap-x-6 font-data text-xs uppercase tracking-wide">
                <Link href="/login" onClick={() => setMenuOpen(false)} className="hover:text-accent">
                  {dict.nav.login}
                </Link>
                <Link href="/register" onClick={() => setMenuOpen(false)} className="hover:text-accent">
                  {dict.nav.register}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
