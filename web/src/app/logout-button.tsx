"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "./locale-provider";

export default function LogoutButton() {
  const router = useRouter();
  const { dict } = useI18n();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      className="hover:text-accent hover:underline underline-offset-4"
    >
      {dict.nav.logout}
    </button>
  );
}
