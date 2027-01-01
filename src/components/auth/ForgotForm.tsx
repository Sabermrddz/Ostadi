"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";
import { IconMail } from "@/components/icons";

export default function ForgotForm({ locale, d }: { locale: "ar" | "fr"; d: Dictionary }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const res = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const body = await res.json();
    setBusy(false);
    setSent(true);
    if (body.ok && body.data?.devToken) setDevToken(body.data.devToken);
  }

  if (sent) {
    return (
      <div className="stack gap-16">
        <div className="alert alert-success">{d.auth.forgotSent}</div>
        {devToken && (
          <div className="alert alert-info stack gap-8">
            <span className="strong">{d.auth.devTokenNotice}</span>
            <Link href={`/${locale}/reset-password?token=${devToken}`} style={{ wordBreak: "break-all", color: "var(--primary)" }}>
              /{locale}/reset-password?token={devToken}
            </Link>
          </div>
        )}
        <Link className="btn btn-outline btn-block" href={`/${locale}/login`}>{d.nav.login}</Link>
      </div>
    );
  }

  return (
    <form className="stack gap-16" onSubmit={onSubmit}>
      <div className="field">
        <label className="label" htmlFor="email">{d.common.email}</label>
        <div className="input-icon">
          <IconMail />
          <input id="email" className="input" type="email" required
                 placeholder={d.auth.emailPlaceholder}
                 value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>
      <button className="btn btn-primary btn-block btn-arrow" disabled={busy}>
        {busy ? d.common.loading : d.auth.forgotCta}
      </button>
      <Link href={`/${locale}/login`} className="meta text-center" style={{ color: "var(--primary)" }}>
        {d.nav.login}
      </Link>
    </form>
  );
}
