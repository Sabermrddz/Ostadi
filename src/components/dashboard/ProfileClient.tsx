"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { TeacherProfile } from "@/lib/services/teachers";
import type { RefItem, Wilaya } from "@/lib/services/reference";
import { IconDoc, IconPhone, IconUpload, IconVideo } from "@/components/icons";

export default function ProfileClient({
  d, locale, profile, subjects, levels, wilayas, canPublish, planLabel,
}: {
  d: Dictionary;
  locale: Locale;
  profile: TeacherProfile;
  subjects: RefItem[];
  levels: (RefItem & { stage: string })[];
  wilayas: Wilaya[];
  canPublish: boolean;
  planLabel: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    full_name: profile.full_name,
    bio: profile.bio ?? "",
    subjects: profile.subjects ?? [],
    levels: profile.levels ?? [],
    wilaya: profile.wilaya ?? "",
    price_per_session: profile.price_per_session ? String(profile.price_per_session) : "",
    lesson_mode: profile.lesson_mode,
    profile_video_url: profile.profile_video_url ?? "",
    phone: profile.phone ?? "",
    is_public: profile.is_public,
  });
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const label = (item: { name_ar: string; name_fr: string }) =>
    locale === "fr" ? item.name_fr : item.name_ar;
  const set = (k: keyof typeof form, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (k: "subjects" | "levels", v: string) =>
    setForm((f) => ({
      ...f,
      [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v],
    }));

  const verified = profile.verification_status === "verified";
  const statusBadge =
    profile.verification_status === "verified"
      ? <span className="badge badge-success">{d.profile.statusVerified}</span>
      : profile.verification_status === "rejected"
        ? <span className="badge badge-danger">{d.profile.statusRejected}</span>
        : <span className="badge badge-warning">{d.profile.statusPending}</span>;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        price_per_session: form.price_per_session === "" ? null : Number(form.price_per_session),
      }),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) {
      setError(
        body.error === "PLAN_LIMIT_PUBLIC_PROFILE" ? d.errors.planLimitPublic : d.common.errorGeneric,
      );
      return;
    }
    setFlash(d.common.successSaved);
    setTimeout(() => setFlash(null), 3500);
    router.refresh();
  }

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    const data = new FormData();
    data.append("document", file);
    const res = await fetch("/api/profile/document", { method: "POST", body: data });
    const body = await res.json();
    setUploading(false);
    if (!body.ok) {
      const map: Record<string, string> = {
        FILE_TOO_LARGE: d.profile.uploadHint,
        FILE_TYPE_NOT_ALLOWED: d.profile.uploadHint,
      };
      setError(map[body.error] ?? d.common.errorGeneric);
      return;
    }
    setFlash(d.profile.uploaded);
    setTimeout(() => setFlash(null), 3500);
    router.refresh();
  }

  return (
    <form className="stack gap-20" onSubmit={save}>
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.profile.title}</span>
          <span className="meta">{d.profile.subtitle}</span>
        </div>
        <div className="row gap-8">
          {statusBadge}
          <span className={`badge ${profile.is_public ? "badge-primary" : "badge-muted"}`}>
            {profile.is_public ? d.profile.published : d.profile.unpublished}
          </span>
          {profile.is_public && verified && (
            <Link className="btn btn-outline btn-sm" href={`/${locale}/teachers/${profile.id}`} target="_blank">
              {d.profile.previewCta}
            </Link>
          )}
        </div>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <article className="card">
        <div className="card-header"><span className="strong">{d.profile.basics}</span></div>
        <div className="card-body stack gap-16">
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="full_name">{d.auth.fullName}</label>
              <input id="full_name" className="input" required minLength={3}
                     value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="wilaya">{d.common.wilaya}</label>
              <select id="wilaya" className="select" value={form.wilaya}
                      onChange={(e) => set("wilaya", e.target.value)}>
                <option value="">—</option>
                {wilayas.map((w) => <option key={w.code} value={w.name_ar}>{label(w)}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="phone">{d.profile.contactPhone}</label>
              <div className="input-icon">
                <IconPhone />
                <input id="phone" className="input" placeholder="0551234567" style={{ direction: "ltr" }}
                       value={form.phone} onChange={(e) => set("phone", e.target.value)} />
              </div>
              <span className="hint">{d.profile.contactPhoneHint}</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="video">{d.profile.videoUrl}</label>
              <div className="input-icon">
                <IconVideo />
                <input id="video" className="input" type="url" placeholder="https://youtube.com/…"
                       style={{ direction: "ltr" }}
                       value={form.profile_video_url} onChange={(e) => set("profile_video_url", e.target.value)} />
              </div>
              <span className="hint">{d.profile.videoUrlHint}</span>
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="bio">{d.profile.bio}</label>
            <textarea id="bio" className="textarea" placeholder={d.profile.bioPlaceholder}
                      value={form.bio} onChange={(e) => set("bio", e.target.value)} />
          </div>
        </div>
      </article>

      <article className="card">
        <div className="card-header"><span className="strong">{d.profile.teaching}</span></div>
        <div className="card-body stack gap-20">
          <div className="field">
            <span className="label">{d.auth.subjectsLabel}</span>
            <div className="chips">
              {subjects.map((s) => (
                <button type="button" key={s.slug} className="chip"
                        aria-pressed={form.subjects.includes(s.slug)}
                        onClick={() => toggle("subjects", s.slug)}>
                  {label(s)}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">{d.auth.levelsLabel}</span>
            <div className="chips">
              {levels.map((l) => (
                <button type="button" key={l.slug} className="chip"
                        aria-pressed={form.levels.includes(l.slug)}
                        onClick={() => toggle("levels", l.slug)}>
                  {label(l)}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="price">{d.auth.priceLabel}</label>
              <input id="price" className="input" type="number" min={0} step={100}
                     value={form.price_per_session} onChange={(e) => set("price_per_session", e.target.value)} />
            </div>
            <div className="field">
              <span className="label">{d.auth.lessonModeLabel}</span>
              <div className="segmented">
                {(["in_person", "online", "both"] as const).map((m) => (
                  <button key={m} type="button" aria-selected={form.lesson_mode === m}
                          onClick={() => set("lesson_mode", m)}>
                    {m === "in_person" ? d.sessions.modeInPerson : m === "online" ? d.sessions.modeOnline : d.teacherProfile.modeBoth}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>

      <article className="card">
        <div className="card-header">
          <span className="strong">{d.profile.verification}</span>
          {statusBadge}
        </div>
        <div className="card-body stack gap-16">
          <p className="hint">{d.profile.verificationHint}</p>

          {profile.verification_document_url ? (
            <div className="panel row between wrap gap-12" style={{ padding: 16 }}>
              <div className="row gap-12">
                <span className="icon-circle"><IconDoc /></span>
                <div className="stack gap-4">
                  <span className="strong" style={{ fontSize: 13.5 }}>{d.profile.uploaded}</span>
                  <span className="tiny" style={{ direction: "ltr" }}>{profile.verification_document_url}</span>
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                {d.profile.replaceDocument}
              </button>
            </div>
          ) : (
            <div className="dropzone stack gap-8" onClick={() => fileRef.current?.click()}
                 style={{ alignItems: "center" }}>
              <span className="icon-circle"><IconUpload /></span>
              <span className="strong">{uploading ? d.common.loading : d.profile.uploadCta}</span>
              <span className="hint">{d.profile.uploadHint}</span>
            </div>
          )}

          <input ref={fileRef} type="file" hidden accept="application/pdf,image/png,image/jpeg,image/webp"
                 onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />

          {profile.verification_note && (
            <div className="alert alert-warning">{profile.verification_note}</div>
          )}
        </div>
      </article>

      <article className="card">
        <div className="card-header"><span className="strong">{d.profile.publish}</span></div>
        <div className="card-body stack gap-12">
          <label className="checkbox">
            <input type="checkbox" checked={form.is_public} disabled={!canPublish || !verified}
                   onChange={(e) => set("is_public", e.target.checked)} />
            <span>
              <span className="strong">{d.profile.publish}</span>
              <br />
              <span className="hint">{d.profile.publishHint}</span>
            </span>
          </label>
          {!verified && <div className="alert alert-warning">{d.profile.publishBlockedVerification}</div>}
          {verified && !canPublish && (
            <div className="alert alert-info row between wrap gap-8">
              <span>{d.profile.publishBlockedPlan} ({planLabel})</span>
              <Link className="btn btn-outline btn-sm" href={`/${locale}/dashboard/subscription`}>
                {d.dashboard.quotaUpgrade}
              </Link>
            </div>
          )}
        </div>
      </article>

      <div className="row gap-8">
        <button className="btn btn-primary" disabled={busy}>
          {busy ? d.common.saving : d.common.save}
        </button>
      </div>
    </form>
  );
}
