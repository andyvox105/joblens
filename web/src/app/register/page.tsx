"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useI18n } from "../locale-provider";

export default function RegisterPage() {
  const router = useRouter();
  const { dict } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(dict.register.passwordMismatch);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || dict.register.errorFallback);
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm w-full px-6 py-12 space-y-6">
      <h1 className="font-display text-2xl">{dict.register.heading}</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-ink-soft mb-1">{dict.register.usernameLabel}</label>
          <input
            className="w-full border border-rule px-3 py-2"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3}
            required
          />
        </div>
        <div>
          <label className="block text-sm text-ink-soft mb-1">{dict.register.passwordLabel}</label>
          <input
            type="password"
            className="w-full border border-rule px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </div>
        <div>
          <label className="block text-sm text-ink-soft mb-1">{dict.register.confirmPasswordLabel}</label>
          <input
            type="password"
            className="w-full border border-rule px-3 py-2"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={6}
            required
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-accent text-white py-2 disabled:opacity-50"
        >
          {loading ? dict.register.submitting : dict.register.submit}
        </button>
      </form>
      <p className="text-sm text-ink-soft">
        {dict.register.haveAccount}{" "}
        <Link href="/login" className="underline">
          {dict.register.loginLink}
        </Link>
      </p>
    </main>
  );
}
