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
    { href: "/guide", label: dict.nav.guide },
  ];

  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-display text-2xl tracking-tight">{dict.nav.brand}</span>
          <span className="hidden font-data text-[10px] uppercase tracking-widest text-ink-soft sm:inline">
            {dict.nav.brandTagline}
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-x-1 font-data text-xs uppercase tracking-wide sm:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                pathname === item.href
                  ? "bg-accent text-paper"
                  : "text-ink-soft hover:bg-paper-raised hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}

          <div className="ml-3 flex items-center gap-x-6 border-l border-rule pl-6">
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
                aria-current={pathname === item.href ? "page" : undefined}
                className={
                  pathname === item.href
                    ? "font-semibold text-accent"
                    : "text-ink-soft"
                }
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
