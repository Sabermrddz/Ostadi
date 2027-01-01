"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";
import { IconLock } from "@/components/icons";

export default function ResetForm({ locale, d, token }: { locale: "ar" | "fr"; d: Dictionary; token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError(d.errors.tooShort);
    if (password !== confirm) return setError(d.auth.errorPasswordMismatch);
    setBusy(true);
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password, confirm_password: confirm }),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) return setError(d.auth.errorInvalidToken);
    setDone(true);
  }

  if (done) {
    return (
      <div className="stack gap-16">
        <div className="alert alert-success">{d.auth.resetDone}</div>
        <Link className="btn btn-primary btn-block" href={`/${locale}/login`}>{d.auth.loginCta}</Link>
      </div>
    );
  }

  return (
    <form className="stack gap-16" onSubmit={onSubmit}>
      <div className="field">
        <label className="label" htmlFor="pw">{d.common.password}</label>
        <div className="input-icon">
          <IconLock />
          <input id="pw" className="input" type="password" value={password}
                 onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <span className="hint">{d.auth.passwordHint}</span>
      </div>
      <div className="field">
        <label className="label" htmlFor="pw2">{d.auth.confirmPassword}</label>
        <div className="input-icon">
          <IconLock />
          <input id="pw2" className="input" type="password" value={confirm}
                 onChange={(e) => setConfirm(e.target.value)} required />
        </div>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? d.common.loading : d.auth.resetCta}
      </button>
    </form>
  );
}
