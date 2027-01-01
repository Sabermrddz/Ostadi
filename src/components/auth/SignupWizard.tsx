"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";
import { IconLock, IconMail, IconMapPin, IconPhone, IconUser } from "@/components/icons";
import type { RefItem, Wilaya } from "@/lib/services/reference";

interface Props {
  locale: "ar" | "fr";
  d: Dictionary;
  subjects: RefItem[];
  levels: (RefItem & { stage: string })[];
  wilayas: Wilaya[];
  step: number;
  setStep: (step: number) => void;
}

const label = (item: { name_ar: string; name_fr: string }, locale: string) =>
  locale === "fr" ? item.name_fr : item.name_ar;

export default function SignupWizard({ locale, d, subjects, levels, wilayas, step, setStep }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    wilaya: "",
    subjects: [] as string[],
    levels: [] as string[],
    price_per_session: "",
    lesson_mode: "in_person",
    password: "",
    confirm_password: "",
  });

  const set = (key: keyof typeof form, value: unknown) => setForm((f) => ({ ...f, [key]: value }));
  const toggle = (key: "subjects" | "levels", value: string) =>
    setForm((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));

  const errorText = (field: string) => {
    const code = errors[field];
    if (!code) return null;
    const map: Record<string, string> = {
      required: d.errors.required,
      invalidEmail: d.errors.invalidEmail,
      invalidPhone: d.errors.invalidPhone,
      tooShort: d.errors.tooShort,
      tooLong: d.errors.tooLong,
      errorPasswordMismatch: d.auth.errorPasswordMismatch,
    };
    return <span className="error-text">{map[code] ?? d.common.errorGeneric}</span>;
  };

  function validateStep(current: number) {
    const next: Record<string, string> = {};
    if (current === 1) {
      if (form.full_name.trim().length < 3) next.full_name = "tooShort";
      if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = "invalidEmail";
      if (form.phone && !/^0(5|6|7)[0-9]{8}$/.test(form.phone)) next.phone = "invalidPhone";
    }
    if (current === 3) {
      if (form.password.length < 8) next.password = "tooShort";
      if (form.password !== form.confirm_password) next.confirm_password = "errorPasswordMismatch";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!validateStep(3)) return;
    setBusy(true);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        price_per_session: form.price_per_session === "" ? null : Number(form.price_per_session),
      }),
    });
    const body = await res.json();
    if (!body.ok) {
      setBusy(false);
      if (body.error === "EMAIL_TAKEN") {
        setStep(1);
        setErrors({ email: "EMAIL_TAKEN" });
        return;
      }
      setErrors(body.fields ?? { _: "generic" });
      return;
    }
    router.push(`/${locale}/dashboard/profile`);
    router.refresh();
  }

  return (
    <form className="stack gap-20" onSubmit={submit}>
      {step === 1 && (
        <div className="stack gap-16">
          <div className="field">
            <label className="label" htmlFor="full_name">{d.auth.fullName}</label>
            <div className="input-icon">
              <IconUser />
              <input
                id="full_name" className={`input${errors.full_name ? " input-error" : ""}`}
                placeholder={d.auth.fullNamePlaceholder}
                value={form.full_name} onChange={(e) => set("full_name", e.target.value)}
              />
            </div>
            {errorText("full_name")}
          </div>

          <div className="field">
            <label className="label" htmlFor="email">{d.common.email}</label>
            <div className="input-icon">
              <IconMail />
              <input
                id="email" type="email" className={`input${errors.email ? " input-error" : ""}`}
                placeholder={d.auth.emailPlaceholder}
                value={form.email} onChange={(e) => set("email", e.target.value)}
              />
            </div>
            {errors.email === "EMAIL_TAKEN" ? (
              <span className="error-text">{d.auth.errorEmailTaken}</span>
            ) : (
              errorText("email")
            )}
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="phone">{d.common.phone}</label>
              <div className="input-icon">
                <IconPhone />
                <input
                  id="phone" className={`input${errors.phone ? " input-error" : ""}`}
                  placeholder={d.auth.phonePlaceholder}
                  value={form.phone} onChange={(e) => set("phone", e.target.value)}
                />
              </div>
              {errorText("phone")}
            </div>

            <div className="field">
              <label className="label" htmlFor="wilaya">{d.auth.wilayaLabel}</label>
              <div className="input-icon">
                <IconMapPin />
                <select
                  id="wilaya" className="input" value={form.wilaya}
                  onChange={(e) => set("wilaya", e.target.value)}
                >
                  <option value="">{d.search.anyWilaya}</option>
                  {wilayas.map((w) => (
                    <option key={w.code} value={w.name_ar}>{label(w, locale)}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack gap-20">
          <div className="field">
            <span className="label">{d.auth.subjectsLabel}</span>
            <div className="chips">
              {subjects.map((s) => (
                <button
                  type="button" key={s.slug} className="chip"
                  aria-pressed={form.subjects.includes(s.slug)}
                  onClick={() => toggle("subjects", s.slug)}
                >
                  {label(s, locale)}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">{d.auth.levelsLabel}</span>
            <div className="chips">
              {levels.map((l) => (
                <button
                  type="button" key={l.slug} className="chip"
                  aria-pressed={form.levels.includes(l.slug)}
                  onClick={() => toggle("levels", l.slug)}
                >
                  {label(l, locale)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="price">{d.auth.priceLabel}</label>
              <input
                id="price" className="input" type="number" min={0} step={100} placeholder="1200"
                value={form.price_per_session} onChange={(e) => set("price_per_session", e.target.value)}
              />
            </div>
            <div className="field">
              <span className="label">{d.auth.lessonModeLabel}</span>
              <div className="segmented" role="tablist">
                {(["in_person", "online", "both"] as const).map((m) => (
                  <button
                    key={m} type="button" role="tab"
                    aria-selected={form.lesson_mode === m}
                    onClick={() => set("lesson_mode", m)}
                  >
                    {m === "in_person" ? d.sessions.modeInPerson : m === "online" ? d.sessions.modeOnline : d.teacherProfile.modeBoth}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="stack gap-16">
          <div className="field">
            <label className="label" htmlFor="password">{d.common.password}</label>
            <div className="input-icon">
              <IconLock />
              <input
                id="password" type="password" className={`input${errors.password ? " input-error" : ""}`}
                value={form.password} onChange={(e) => set("password", e.target.value)}
              />
            </div>
            <span className="hint">{d.auth.passwordHint}</span>
            {errorText("password")}
          </div>

          <div className="field">
            <label className="label" htmlFor="confirm">{d.auth.confirmPassword}</label>
            <div className="input-icon">
              <IconLock />
              <input
                id="confirm" type="password" className={`input${errors.confirm_password ? " input-error" : ""}`}
                value={form.confirm_password} onChange={(e) => set("confirm_password", e.target.value)}
              />
            </div>
            {errorText("confirm_password")}
          </div>

          <p className="hint">{d.auth.termsAgree}</p>
        </div>
      )}

      <div className="row gap-12">
        {step > 1 && (
          <button type="button" className="btn btn-outline" onClick={() => setStep(step - 1)}>
            {d.auth.backCta}
          </button>
        )}
        {step < 3 ? (
          <button
            type="button" className="btn btn-primary btn-block btn-arrow"
            onClick={() => validateStep(step) && setStep(step + 1)}
          >
            {d.auth.continueCta}
          </button>
        ) : (
          <button className="btn btn-primary btn-block btn-arrow" type="submit" disabled={busy}>
            {busy ? d.common.loading : d.auth.signupCta}
          </button>
        )}
      </div>

      <span className="meta text-center">
        {d.auth.hasAccount}{" "}
        <Link href={`/${locale}/login`} style={{ color: "var(--primary)", fontWeight: 600 }}>
          {d.nav.login}
        </Link>
      </span>
    </form>
  );
}
