"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";
import { IconLock, IconMail } from "@/components/icons";

export default function LoginForm({ locale, d }: { locale: "ar" | "fr"; d: Dictionary }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    if (!body.ok) {
      setError(body.error === "INVALID_CREDENTIALS" ? d.auth.errorInvalidCredentials : d.common.errorGeneric);
      setBusy(false);
      return;
    }
    router.push(`/${locale}/dashboard`);
    router.refresh();
  }

  return (
    <form className="stack gap-16" onSubmit={onSubmit}>
      <div className="field">
        <label className="label" htmlFor="email">{d.common.email}</label>
        <div className="input-icon">
          <IconMail />
          <input
            id="email" className="input" type="email" required autoComplete="email"
            placeholder={d.auth.emailPlaceholder}
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor="password">{d.common.password}</label>
        <div className="input-icon">
          <IconLock />
          <input
            id="password" className="input" type="password" required autoComplete="current-password"
            value={password} onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <button className="btn btn-primary btn-block btn-arrow" type="submit" disabled={busy}>
        {busy ? d.common.loading : d.auth.loginCta}
      </button>

      <div className="stack gap-8 text-center">
        <Link href={`/${locale}/forgot-password`} style={{ color: "var(--primary)", fontSize: 13 }}>
          {d.auth.forgotPassword}
        </Link>
        <span className="meta">
          {d.auth.noAccount}{" "}
          <Link href={`/${locale}/signup`} style={{ color: "var(--primary)", fontWeight: 600 }}>
            {d.nav.signup}
          </Link>
        </span>
      </div>
    </form>
  );
}
