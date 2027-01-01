"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { IconGlobe, IconLogout } from "@/components/icons";

export default function Topbar({
  title, name, plan, planLabel, locale, switchLabel, logoutLabel,
}: {
  title: string;
  name: string;
  plan: "free" | "basic" | "pro";
  planLabel: string;
  locale: "ar" | "fr";
  switchLabel: string;
  logoutLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const other = locale === "ar" ? "fr" : "ar";
  const swapped = pathname.replace(/^\/(ar|fr)/, `/${other}`);
  const initial = name?.charAt(0) ?? "?";
  const badge = plan === "pro" ? "badge-violet" : plan === "basic" ? "badge-primary" : "badge-muted";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(`/${locale}`);
    router.refresh();
  }

  return (
    <header className="topbar">
      <h1 className="page-title" style={{ fontSize: 19 }}>{title}</h1>
      <div className="row gap-12">
        <Link className="btn btn-ghost btn-sm row gap-4" href={swapped}>
          <IconGlobe style={{ width: 15, height: 15 }} />
          {switchLabel}
        </Link>
        <span className={`badge ${badge}`}>{planLabel}</span>
        <span className="avatar avatar-c0" style={{ width: 32, height: 32, fontSize: 13 }}>{initial}</span>
        <button className="btn btn-ghost btn-sm row gap-4" onClick={logout}>
          <IconLogout style={{ width: 15, height: 15 }} />
          {logoutLabel}
        </button>
      </div>
    </header>
  );
}
