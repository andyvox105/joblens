"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "./locale-provider";

export default function UserMenu({ username }: { username: string }) {
  const { dict } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center gap-1 hover:text-accent"
      >
        {username}
        <span className={`transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 min-w-40 border border-ink bg-paper py-1 normal-case tracking-normal">
          <button
            onClick={() => {
              setOpen(false);
              setChangingPassword(true);
            }}
            className="block w-full px-4 py-2 text-left text-sm hover:bg-paper-raised hover:text-accent"
          >
            {dict.nav.changePassword}
          </button>
          <button
            onClick={handleLogout}
            className="block w-full px-4 py-2 text-left text-sm text-danger hover:bg-paper-raised"
          >
            {dict.nav.logout}
          </button>
        </div>
      )}

      {changingPassword && (
        <ChangePasswordModal onClose={() => setChangingPassword(false)} />
      )}
    </div>
  );
}

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { dict } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError(dict.changePassword.passwordMismatch);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || dict.changePassword.errorFallback);
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-ink/40 px-4 normal-case tracking-normal">
      <div className="w-full max-w-sm border border-ink bg-paper p-6">
        <h2 className="font-display text-xl mb-4">{dict.changePassword.heading}</h2>

        {success ? (
          <div className="space-y-4">
            <p className="border-l-2 border-moss pl-3 text-sm text-moss">
              {dict.changePassword.success}
            </p>
            <button
              onClick={onClose}
              className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper"
            >
              {dict.changePassword.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
                {dict.changePassword.currentPasswordLabel}
              </span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="border border-rule bg-transparent px-2 py-1.5 outline-none focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
                {dict.changePassword.newPasswordLabel}
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="border border-rule bg-transparent px-2 py-1.5 outline-none focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-data text-xs uppercase tracking-wide text-ink-soft">
                {dict.changePassword.confirmPasswordLabel}
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="border border-rule bg-transparent px-2 py-1.5 outline-none focus:border-accent"
              />
            </label>

            {error && (
              <p className="border-l-2 border-danger pl-3 text-sm text-danger">{error}</p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="border border-ink px-6 py-2 font-data text-xs uppercase tracking-wide transition-colors hover:bg-ink hover:text-paper disabled:opacity-50"
              >
                {submitting ? dict.changePassword.submitting : dict.changePassword.submit}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="border border-rule px-6 py-2 font-data text-xs uppercase tracking-wide text-ink-soft hover:border-ink hover:text-ink"
              >
                {dict.changePassword.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
