"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useI18n } from "../locale-provider";
import { DemoButton } from "../demo-button";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { dict } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || dict.login.errorFallback);
        return;
      }
      router.push(searchParams.get("next") || "/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm w-full px-6 py-12 space-y-6">
      <h1 className="font-display text-2xl">{dict.login.heading}</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-ink-soft mb-1">{dict.login.usernameLabel}</label>
          <input
            className="w-full border border-rule px-3 py-2"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm text-ink-soft mb-1">{dict.login.passwordLabel}</label>
          <input
            type="password"
            className="w-full border border-rule px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-accent text-white py-2 disabled:opacity-50"
        >
          {loading ? dict.login.submitting : dict.login.submit}
        </button>
      </form>
      <div className="border-t border-rule pt-4">
        <DemoButton
          redirectTo={searchParams.get("next") || "/matches"}
          className="w-full border border-ink px-4 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
        />
      </div>
      <p className="text-sm text-ink-soft">
        {dict.login.noAccount}{" "}
        <Link href="/register" className="underline">
          {dict.login.registerLink}
        </Link>
      </p>
    </main>
  );
}
