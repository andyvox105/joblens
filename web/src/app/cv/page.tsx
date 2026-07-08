"use client";

import { useEffect, useState } from "react";
import { useI18n } from "../locale-provider";
import { formatMessage } from "@/lib/i18n/shared";

type Skill = { name: string; years: number | null };
type Experience = {
  title: string;
  company: string;
  start: string;
  end: string;
  highlights: string[];
};
type Education = { school: string; degree: string; field: string; year: string };

type Suggestion = { keywords: string; location: string };

type ProfileRow = {
  id: number;
  sourceFilename: string;
  skills: Skill[];
  experience: Experience[];
  education: Education[];
  languages: string[];
  desiredSalary: string;
  suggestedSearches: Suggestion[];
  createdAt: string;
};

export default function CvPage() {
  const { dict } = useI18n();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<ProfileRow | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [runningSuggestions, setRunningSuggestions] = useState(false);
  const [runSummary, setRunSummary] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/profiles");
    const rows = await res.json();
    if (!res.ok) {
      setError(rows.error || dict.cv.listErrorFallback);
      setProfiles([]);
      return;
    }
    setProfiles(rows);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/profiles", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.cv.uploadErrorFallback);
      await refresh();
      openEditor(data);
      form.reset();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function openEditor(p: ProfileRow) {
    setSelected(p);
    setDraft(
      JSON.stringify(
        {
          skills: p.skills,
          experience: p.experience,
          education: p.education,
          languages: p.languages,
          desiredSalary: p.desiredSalary,
        },
        null,
        2
      )
    );
    const savedSuggestions = p.suggestedSearches || [];
    setSuggestions(savedSuggestions);
    setChecked(new Set(savedSuggestions.map((_, i) => i)));
    setRunSummary(null);
  }

  async function handleSuggest() {
    if (!selected) return;
    setSuggesting(true);
    setError("");
    try {
      const res = await fetch(`/api/profiles/${selected.id}/suggest-search`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.cv.suggestErrorFallback);
      setSuggestions(data);
      setChecked(new Set((data as Suggestion[]).map((_, i) => i)));
      // Suggestions are now persisted server-side; keep the profile list in sync
      // so re-opening this card (even after a reload) shows the saved keywords.
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSuggesting(false);
    }
  }

  function toggleChecked(i: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  async function handleRunSuggestions() {
    if (!selected) return;
    const toRun = suggestions.filter((_, i) => checked.has(i));
    if (toRun.length === 0) return;

    setRunningSuggestions(true);
    setError("");
    setRunSummary(null);
    try {
      let inserted = 0;
      let matched = 0;
      for (const s of toRun) {
        const res = await fetch("/api/scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            keywords: s.keywords,
            location: s.location,
            profileId: selected.id,
            limit: 5,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || dict.cv.runSuggestionsErrorFallback);
        inserted += data.inserted || 0;
        matched += data.matched?.enriched || 0;
      }
      setRunSummary(
        formatMessage(dict.cv.runSummaryTemplate, {
          count: toRun.length,
          inserted,
          matched,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunningSuggestions(false);
    }
  }

  async function handleSave() {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      const body = JSON.parse(draft);
      const res = await fetch(`/api/profiles/${selected.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.cv.saveErrorFallback);
      await refresh();
      setSelected(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    await fetch(`/api/profiles/${id}`, { method: "DELETE" });
    if (selected?.id === id) setSelected(null);
    await refresh();
  }

  return (
    <main className="mx-auto max-w-4xl w-full px-6 py-12 space-y-10">
      <div className="space-y-2">
        <p className="font-data text-xs uppercase tracking-widest text-ink-soft">
          {dict.cv.eyebrow}
        </p>
        <h1 className="font-display text-3xl">{dict.cv.heading}</h1>
        <p className="text-ink-soft">{dict.cv.subcopy}</p>
      </div>

      <form
        onSubmit={handleUpload}
        className="flex flex-wrap items-center gap-4 border-t border-b border-rule py-6"
      >
        <input
          type="file"
          name="file"
          accept=".pdf,.docx,.doc,.txt,.md"
          className="font-data text-sm file:mr-4 file:border file:border-ink file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:uppercase file:tracking-wide"
        />
        <button
          type="submit"
          disabled={uploading}
          className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
        >
          {uploading ? dict.cv.uploading : dict.cv.submit}
        </button>
      </form>

      {error && (
        <p className="border-l-2 border-danger pl-3 text-sm text-danger">
          {error}
        </p>
      )}

      <section>
        {profiles.length === 0 && (
          <p className="text-sm text-ink-soft">{dict.cv.empty}</p>
        )}
        {profiles.map((p, idx) => (
          <div
            key={p.id}
            onClick={() => openEditor(p)}
            className="flex cursor-pointer items-center justify-between gap-4 border-b border-rule py-4 transition-colors hover:bg-paper-raised"
          >
            <div className="flex items-baseline gap-4 min-w-0">
              <span className="font-data text-xs text-ink-soft w-6 shrink-0">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg truncate">
                  {p.sourceFilename || formatMessage(dict.cv.unnamedProfile, { id: p.id })}
                </p>
                <p className="font-data text-xs text-ink-soft">
                  {formatMessage(dict.cv.summaryTemplate, {
                    skills: p.skills.length,
                    experience: p.experience.length,
                    languages: p.languages.join(", ") || dict.cv.unknownLanguages,
                  })}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-4 font-data text-xs uppercase tracking-wide">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(p.id);
                }}
                className="border border-danger/40 px-3 py-1.5 mr-0.5 text-danger transition-colors hover:border-danger hover:bg-danger hover:text-paper"
              >
                {dict.cv.deleteAction}
              </button>
            </div>
          </div>
        ))}
      </section>

      {selected && (
        <section className="space-y-4 border-t border-rule pt-8">
          <div className="space-y-1">
            <h2 className="font-display text-xl">{dict.cv.suggestHeading}</h2>
            <p className="text-sm text-ink-soft">{dict.cv.suggestSubcopy}</p>
          </div>

          <button
            onClick={handleSuggest}
            disabled={suggesting}
            className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
          >
            {suggesting ? dict.cv.suggesting : dict.cv.suggestButton}
          </button>

          {suggestions.length === 0 && !suggesting && (
            <p className="text-sm text-ink-soft">{dict.cv.suggestEmpty}</p>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-2">
              {suggestions.map((s, i) => (
                <label
                  key={i}
                  className="flex items-center gap-3 border-b border-rule py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked.has(i)}
                    onChange={() => toggleChecked(i)}
                  />
                  <span>
                    {s.keywords} — {s.location}
                  </span>
                </label>
              ))}
              <button
                onClick={handleRunSuggestions}
                disabled={runningSuggestions || checked.size === 0}
                className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
              >
                {runningSuggestions ? dict.cv.runningSuggestions : dict.cv.runSelected}
              </button>
              {runSummary && (
                <p className="border-l-2 border-moss pl-3 text-sm text-moss">{runSummary}</p>
              )}
            </div>
          )}
        </section>
      )}

      {selected && (
        <section className="space-y-3 border-t border-rule pt-8">
          <h2 className="font-display text-xl">
            {formatMessage(dict.cv.editorHeading, { filename: selected.sourceFilename })}
          </h2>
          <p className="text-sm text-ink-soft">{dict.cv.editorSubcopy}</p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={24}
            className="w-full border border-rule bg-paper-raised p-3 font-data text-xs outline-none focus:border-accent"
          />
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
            >
              {saving ? dict.cv.saving : dict.cv.save}
            </button>
            <button
              onClick={() => setSelected(null)}
              className="border border-rule px-6 py-2 font-data text-xs uppercase tracking-wide text-ink-soft hover:border-ink hover:text-ink"
            >
              {dict.cv.cancel}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
