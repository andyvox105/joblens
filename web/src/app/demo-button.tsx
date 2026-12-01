"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "./locale-provider";

export function DemoButton({
  redirectTo = "/matches",
  className = "",
}: {
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const { dict } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDemo() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || dict.demo.errorFallback);
      }
      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <button
        type="button"
        onClick={handleDemo}
        disabled={loading}
        className={
          className ||
          "border border-ink px-5 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
        }
      >
        {loading ? dict.demo.loading : dict.demo.cta}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
