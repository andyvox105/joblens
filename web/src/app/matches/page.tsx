"use client";

import { useEffect, useState } from "react";
import { useI18n } from "../locale-provider";
import { formatMessage } from "@/lib/i18n/shared";
import { safeExternalUrl } from "@/lib/validation";

type ProfileRow = {
  id: number;
  sourceFilename: string;
  skills: { name: string }[];
};

type MatchRow = {
  id: number;
  jobId: number;
  fitScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  reason: string;
  applyTips: string;
  title: string;
  company: string | null;
  salary: string | null;
  url: string;
  keywords: string | null;
};

function scoreTone(score: number) {
  if (score >= 80) return "text-moss";
  if (score >= 50) return "text-ochre";
  return "text-stone";
}

// Signature element: thước tick lấp theo % thay cho pill điểm số
function MatchDial({ score }: { score: number }) {
  const ticks = 10;
  const filled = Math.round((score / 100) * ticks);
  return (
    <span className={`match-dial ${scoreTone(score)}`}>
      {Array.from({ length: ticks }).map((_, i) => (
        <span
          key={i}
          className={i < filled ? "filled" : ""}
          style={{ height: `${40 + i * 6}%` }}
        />
      ))}
    </span>
  );
}

export default function MatchesPage() {
  const { dict } = useI18n();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [results, setResults] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [openKeywords, setOpenKeywords] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [minScore, setMinScore] = useState(0);

  useEffect(() => {
    fetch("/api/profiles")
      .then((r) => r.json())
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        setProfiles(rows);
        if (rows.length > 0) setProfileId(rows[0].id);
      });
  }, []);

  useEffect(() => {
    if (!profileId) return;
    setLoading(true);
    fetch(`/api/match?profileId=${profileId}`)
      .then((r) => r.json())
      .then((rows) => setResults(Array.isArray(rows) ? rows : []))
      .finally(() => setLoading(false));
  }, [profileId]);

  async function handleRunMatch() {
    if (!profileId) return;
    setMatching(true);
    setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.matches.matchErrorFallback);
      const rows = await fetch(`/api/match?profileId=${profileId}`).then((r) =>
        r.json()
      );
      setResults(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setMatching(false);
    }
  }

  function toggleKeyword(kw: string) {
    setOpenKeywords((prev) => {
      const next = new Set(prev);
      if (next.has(kw)) next.delete(kw);
      else next.add(kw);
      return next;
    });
  }

  const q = searchQuery.trim().toLowerCase();
  const filteredResults = results.filter((r) => {
    if (r.fitScore < minScore) return false;
    if (!q) return true;
    const haystack = [
      r.title,
      r.company ?? "",
      ...(r.matchedSkills ?? []),
      ...(r.missingSkills ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  // Nhóm kết quả theo keyword của config đã cào
  const groups = new Map<string, MatchRow[]>();
  for (const r of filteredResults) {
    const kw = r.keywords || dict.matches.defaultGroupName;
    if (!groups.has(kw)) groups.set(kw, []);
    groups.get(kw)!.push(r);
  }
  // Sort nhóm theo fit score cao nhất trong nhóm
  const sortedGroups = [...groups.entries()].sort(
    (a, b) => b[1][0].fitScore - a[1][0].fitScore
  );

  return (
    <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-8">
      <div className="space-y-2">
        <p className="font-data text-xs uppercase tracking-widest text-ink-soft">
          {dict.matches.eyebrow}
        </p>
        <h1 className="font-display text-3xl">{dict.matches.heading}</h1>
        <p className="text-ink-soft">{dict.matches.subcopy}</p>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-b border-rule py-6">
        <select
          value={profileId ?? ""}
          onChange={(e) => setProfileId(Number(e.target.value))}
          className="bg-transparent py-1 font-data text-sm outline-none"
        >
          {profiles.length === 0 && <option value="">{dict.matches.noProfile}</option>}
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              #{p.id} — {p.sourceFilename || dict.matches.unnamedProfile} (
              {formatMessage(dict.matches.skillsCount, { count: p.skills?.length ?? 0 })})
            </option>
          ))}
        </select>
        <button
          onClick={handleRunMatch}
          disabled={!profileId || matching}
          className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
        >
          {matching ? dict.matches.running : dict.matches.runButton}
        </button>
        {loading && (
          <span className="font-data text-xs text-ink-soft">{dict.matches.loading}</span>
        )}
      </div>

      {error && (
        <p className="border-l-2 border-danger pl-3 text-sm text-danger">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={dict.matches.searchPlaceholder}
            className="min-w-[220px] flex-1 border-b border-rule bg-transparent py-1.5 font-data text-sm outline-none focus:border-ink"
          />
          <select
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="bg-transparent py-1.5 font-data text-xs uppercase tracking-wide outline-none"
          >
            <option value={0}>{dict.matches.scoreFilterAll}</option>
            <option value={80}>{dict.matches.scoreFilterStrong}</option>
            <option value={50}>{dict.matches.scoreFilterPartial}</option>
          </select>
        </div>
      )}

      {!loading && results.length === 0 && (
        <p className="text-sm text-ink-soft">{dict.matches.empty}</p>
      )}

      {!loading && results.length > 0 && filteredResults.length === 0 && (
        <p className="text-sm text-ink-soft">{dict.matches.noFilteredResults}</p>
      )}

      <section>
        {sortedGroups.map(([kw, rows], gi) => {
          const open = openKeywords.has(kw);
          return (
            <div key={kw} className="border-b border-rule">
              <button
                onClick={() => toggleKeyword(kw)}
                className="flex w-full items-center gap-4 py-5 text-left hover:bg-paper-raised"
              >
                <span className="font-data text-xs text-ink-soft w-6 shrink-0">
                  {String(gi + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl">
                    {open ? "▲" : "▼"} {kw}
                  </p>
                  <p className="font-data text-xs text-ink-soft">
                    {formatMessage(dict.matches.jobsMatchedCount, { count: rows.length })}
                  </p>
                </div>
                <div className={`shrink-0 flex items-center gap-3 ${scoreTone(rows[0].fitScore)}`}>
                  <MatchDial score={rows[0].fitScore} />
                  <span className="font-data text-lg">{rows[0].fitScore}</span>
                </div>
              </button>

              {open && (
                <div className="space-y-0 pb-6 pl-10">
                  {rows.map((r, ri) => (
                    <div
                      key={r.id}
                      className="border-t border-rule py-4 first:border-t-0"
                    >
                      <div className="flex items-start gap-4">
                        <span className="font-data text-xs text-ink-soft w-6 shrink-0 pt-1">
                          {String(ri + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-lg">{r.title}</p>
                          <p className="font-data text-xs text-ink-soft">
                            {r.company || "—"}
                            {r.salary ? ` · ${r.salary}` : ""}
                          </p>
                        </div>
                        <div className={`shrink-0 flex items-center gap-3 ${scoreTone(r.fitScore)}`}>
                          <MatchDial score={r.fitScore} />
                          <span className="font-data text-lg">{r.fitScore}</span>
                        </div>
                      </div>

                      <div className="mt-3 ml-10 flex flex-wrap gap-x-4 gap-y-1 font-data text-xs">
                        {r.matchedSkills?.map((s) => (
                          <span key={`m-${s}`} className="text-moss">
                            + {s}
                          </span>
                        ))}
                        {r.missingSkills?.map((s) => (
                          <span key={`x-${s}`} className="text-danger">
                            − {s}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 ml-10 flex items-center gap-6 font-data text-xs uppercase tracking-wide">
                        <button
                          onClick={() =>
                            setExpanded(expanded === r.id ? null : r.id)
                          }
                          className="text-accent hover:underline"
                        >
                          {expanded === r.id
                            ? dict.matches.hideDetail
                            : dict.matches.showDetail}
                        </button>
                        <a
                          href={safeExternalUrl(r.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent hover:underline"
                        >
                          {dict.matches.apply}
                        </a>
                      </div>

                      {expanded === r.id && (
                        <div className="mt-3 ml-10 space-y-2 border-l-2 border-rule bg-paper-raised p-3 text-sm">
                          <p>
                            <span className="font-data text-xs uppercase text-ink-soft">
                              {dict.matches.reasonLabel}
                            </span>
                            <br />
                            {r.reason}
                          </p>
                          <p>
                            <span className="font-data text-xs uppercase text-ink-soft">
                              {dict.matches.applyTipsLabel}
                            </span>
                            <br />
                            {r.applyTips}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}
