"use client";

import { useEffect, useState } from "react";
import { useI18n } from "../locale-provider";
import { formatMessage } from "@/lib/i18n/shared";

type ConfigRow = {
  id: number;
  keywords: string;
  location: string;
  level: string;
  jobType: string;
  maxResults: number;
  createdAt: string;
  jobCount: number;
};

type JobRow = {
  id: number;
  title: string;
  company: string | null;
  salary: string | null;
  url: string;
  postedDate: string | null;
  scrapedAt: string;
};

type Summary = {
  configId: number;
  fetched: number;
  inserted: number;
  skipped: number;
  failed: number;
  matched: { candidates: number; enriched: number; failedBatches: number } | null;
};

type ProfileRow = {
  id: number;
  sourceFilename: string;
};

const LEVEL_KEYS = [
  ["", "all"],
  ["internship", "internship"],
  ["entry", "entry"],
  ["associate", "associate"],
  ["mid-senior", "mid-senior"],
  ["director", "director"],
  ["executive", "executive"],
] as const;

const JOB_TYPE_KEYS = [
  ["", "all"],
  ["full-time", "full-time"],
  ["part-time", "part-time"],
  ["contract", "contract"],
  ["temporary", "temporary"],
  ["internship", "internship"],
  ["other", "other"],
] as const;

export default function ScrapePage() {
  const { dict, locale } = useI18n();
  const LEVELS = LEVEL_KEYS.map(([v, k]) => [v, dict.scrape.levels[k]] as const);
  const JOB_TYPES = JOB_TYPE_KEYS.map(([v, k]) => [v, dict.scrape.jobTypes[k]] as const);

  const [configs, setConfigs] = useState<ConfigRow[]>([]);
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [openConfig, setOpenConfig] = useState<number | null>(null);
  const [configJobs, setConfigJobs] = useState<Record<number, JobRow[]>>({});
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);

  async function toggleConfig(id: number) {
    if (openConfig === id) {
      setOpenConfig(null);
      return;
    }
    setOpenConfig(id);
    if (!configJobs[id]) {
      setLoadingJobs(true);
      try {
        const rows = await fetch(`/api/jobs?configId=${id}`).then((r) => r.json());
        if (Array.isArray(rows)) {
          setConfigJobs((prev) => ({ ...prev, [id]: rows }));
        }
      } finally {
        setLoadingJobs(false);
      }
    }
  }

  async function refresh() {
    const res = await fetch("/api/scrape");
    const rows = await res.json();
    if (!res.ok) {
      setError(rows.error || dict.scrape.historyErrorFallback);
      return;
    }
    setConfigs(rows);
  }

  useEffect(() => {
    refresh();
    fetch("/api/profiles")
      .then((r) => r.json())
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        setProfiles(rows);
        if (rows.length > 0) setProfileId(rows[0].id);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profileId) return;
    const fd = new FormData(e.currentTarget);
    const body = {
      keywords: fd.get("keywords"),
      location: fd.get("location"),
      profileId,
      level: fd.get("level") || undefined,
      jobType: fd.get("jobType") || undefined,
      limit: Number(fd.get("limit")) || 15,
    };

    setRunning(true);
    setLogs([]);
    setError("");
    setSummary(null);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok || !res.body || !res.headers.get("content-type")?.includes("text/event-stream")) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || dict.scrape.scrapeErrorFallback);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          let event = "message";
          let dataStr = "";
          for (const line of frame.split("\n")) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
          }
          if (!dataStr) continue;
          const payload = JSON.parse(dataStr);
          if (event === "log") {
            setLogs((prev) => [...prev, String(payload)]);
          } else if (event === "done") {
            setSummary(payload as Summary);
            await refresh();
          } else if (event === "error") {
            throw new Error(payload.error || dict.scrape.scrapeErrorFallback);
          }
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-10">
      <div className="space-y-2">
        <p className="font-data text-xs uppercase tracking-widest text-ink-soft">
          {dict.scrape.eyebrow}
        </p>
        <h1 className="font-display text-3xl">{dict.scrape.heading}</h1>
        <p className="text-ink-soft">{dict.scrape.subcopy}</p>
      </div>

      <form onSubmit={handleSubmit} className="border-t border-rule">
        <div className="grid grid-cols-1 sm:grid-cols-2">
          <label className="flex flex-col gap-1 border-b border-rule px-0 py-4 pr-6 text-sm sm:border-r">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.keywordsLabel}
            </span>
            <input
              name="keywords"
              required
              placeholder={dict.scrape.keywordsPlaceholder}
              className="bg-transparent py-1 font-display text-lg outline-none placeholder:text-ink-soft/50"
            />
          </label>
          <label className="flex flex-col gap-1 border-b border-rule px-0 py-4 sm:pl-6 text-sm">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.locationLabel}
            </span>
            <input
              name="location"
              required
              placeholder={dict.scrape.locationPlaceholder}
              className="bg-transparent py-1 font-display text-lg outline-none placeholder:text-ink-soft/50"
            />
          </label>
          <label className="flex flex-col gap-1 border-b border-rule px-0 py-4 pr-6 text-sm sm:border-r">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.levelLabel}
            </span>
            <select name="level" className="bg-transparent py-1 outline-none">
              {LEVELS.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 border-b border-rule px-0 py-4 sm:pl-6 text-sm">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.jobTypeLabel}
            </span>
            <select name="jobType" className="bg-transparent py-1 outline-none">
              {JOB_TYPES.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 border-b border-rule px-0 py-4 pr-6 text-sm sm:border-r sm:border-b-0">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.limitLabel}
            </span>
            <input
              name="limit"
              type="number"
              defaultValue={15}
              min={1}
              max={200}
              className="bg-transparent py-1 font-data outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 px-0 py-4 sm:pl-6 text-sm">
            <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
              {dict.scrape.profileLabel}
            </span>
            <select
              value={profileId ?? ""}
              onChange={(e) => setProfileId(Number(e.target.value) || null)}
              required
              className="bg-transparent py-1 outline-none"
            >
              {profiles.length === 0 && <option value="">{dict.scrape.noProfile}</option>}
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} — {p.sourceFilename || dict.scrape.unnamedProfile}
                </option>
              ))}
            </select>
          </label>
        </div>

        {profiles.length === 0 && (
          <p className="border-t border-rule py-3 text-sm text-ochre">
            {dict.scrape.noProfileWarning}
          </p>
        )}

        <div className="flex items-center justify-start border-t border-rule py-4">
          <button
            type="submit"
            disabled={running || !profileId}
            className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
          >
            {running ? dict.scrape.submitting : dict.scrape.submit}
          </button>
        </div>
      </form>

      {error && (
        <p className="border-l-2 border-danger pl-3 text-sm text-danger">
          {error}
        </p>
      )}

      {running && logs.length > 0 && (
        <div className="border-l-2 border-rule bg-paper-raised p-4 font-data text-xs text-ink-soft space-y-1 max-h-56 overflow-y-auto">
          {logs.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}
      {summary && (
        <div className="space-y-1 border-l-2 border-moss pl-3 text-sm text-moss">
          <p>
            {formatMessage(dict.scrape.summaryTemplate, {
              fetched: summary.fetched,
              inserted: summary.inserted,
              skipped: summary.skipped,
              failed: summary.failed,
            })}{" "}
            <span className="font-data text-ink-soft">
              {formatMessage(dict.scrape.summaryConfigLabel, { configId: summary.configId })}
            </span>
          </p>
          {summary.matched && (
            <p>
              {formatMessage(dict.scrape.summaryMatched, {
                enriched: summary.matched.enriched,
                candidates: summary.matched.candidates,
              })}
            </p>
          )}
          {summary.matched && summary.matched.failedBatches > 0 && (
            <p className="text-danger">
              {formatMessage(dict.scrape.summaryMatchFailed, {
                failedBatches: summary.matched.failedBatches,
              })}
            </p>
          )}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-xl border-t border-rule pt-6">
          {dict.scrape.historyHeading}
        </h2>
        {configs.length === 0 && (
          <p className="text-sm text-ink-soft">{dict.scrape.historyEmpty}</p>
        )}
        <div>
          {configs.map((c, idx) => (
            <div key={c.id} className="border-b border-rule">
              <button
                onClick={() => toggleConfig(c.id)}
                className="flex w-full items-baseline gap-4 py-4 text-left hover:bg-paper-raised"
              >
                <span className="font-data text-xs text-ink-soft w-6 shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg">
                    {c.keywords} — {c.location}
                  </p>
                  <p className="font-data text-xs text-ink-soft">
                    {[c.level, c.jobType].filter(Boolean).join(" · ") ||
                      dict.scrape.noFilter}{" "}
                    · {formatMessage(dict.scrape.maxLabel, { max: c.maxResults })} ·{" "}
                    {new Date(c.createdAt).toLocaleString(locale === "en" ? "en-US" : "vi-VN")}
                  </p>
                </div>
                <span className="shrink-0 font-data text-sm text-ink-soft">
                  {openConfig === c.id ? "▲" : "▼"} {c.jobCount} job
                </span>
              </button>

              {openConfig === c.id && (
                <div className="space-y-2 bg-paper-raised px-4 py-4 pl-10">
                  {loadingJobs && !configJobs[c.id] && (
                    <p className="text-sm text-ink-soft">{dict.scrape.loadingJobs}</p>
                  )}
                  {configJobs[c.id]?.length === 0 && (
                    <p className="text-sm text-ink-soft">
                      {dict.scrape.noJobsForConfig}
                    </p>
                  )}
                  {configJobs[c.id]?.map((j) => (
                    <div
                      key={j.id}
                      className="flex items-center justify-between gap-4 border-b border-rule py-2 text-sm last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate">{j.title}</p>
                        <p className="truncate font-data text-xs text-ink-soft">
                          {j.company || "—"}
                          {j.salary ? ` · ${j.salary}` : ""}
                          {j.postedDate
                            ? ` · ${formatMessage(dict.scrape.postedOn, {
                                date: new Date(j.postedDate).toLocaleDateString(
                                  locale === "en" ? "en-US" : "vi-VN"
                                ),
                              })}`
                            : ""}
                        </p>
                      </div>
                      <a
                        href={j.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 font-data text-xs text-accent hover:underline"
                      >
                        {dict.scrape.viewJob}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
