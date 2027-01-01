"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/i18n";
import type { SessionRow } from "@/lib/services/sessions";
import type { Student } from "@/lib/services/students";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { IconCalendar, IconCheck, IconPlus, IconTrash, IconVideo, IconX } from "@/components/icons";

const emptyForm = {
  student_id: "",
  scheduled_at: "",
  duration_min: "60",
  mode: "in_person" as "in_person" | "online",
};

export default function SessionsClient({
  d, locale, rows, students, filter, origin,
}: {
  d: Dictionary;
  locale: Locale;
  rows: SessionRow[];
  students: Student[];
  filter: string;
  origin: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const statusBadge = (status: SessionRow["status"]) => {
    const map = {
      scheduled: ["badge-primary", d.sessions.statusScheduled],
      completed: ["badge-success", d.sessions.statusCompleted],
      cancelled: ["badge-muted", d.sessions.statusCancelled],
      no_show: ["badge-danger", d.sessions.statusNoShow],
    } as const;
    const [cls, text] = map[status];
    return <span className={`badge ${cls}`}>{text}</span>;
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.scheduled_at) return setError(d.errors.required);
    setBusy(true);
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...form,
        student_id: form.student_id || "",
        duration_min: Number(form.duration_min),
        scheduled_at: new Date(form.scheduled_at).toISOString(),
      }),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) return setError(d.common.errorGeneric);
    setOpen(false);
    setForm({ ...emptyForm });
    router.refresh();
  }

  async function patch(id: string, payload: Record<string, unknown>) {
    await fetch(`/api/sessions/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    router.refresh();
  }

  async function attendance(id: string, status: "present" | "absent") {
    await fetch("/api/sessions/attendance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session_id: id, status }),
    });
    if (status === "absent") {
      setFlash(d.sessions.absenceQueued);
      setTimeout(() => setFlash(null), 5000);
    }
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm(d.common.confirmDelete)) return;
    await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const filters = [
    { key: "all", label: d.sessions.filterAll },
    { key: "today", label: d.sessions.filterToday },
    { key: "upcoming", label: d.sessions.filterUpcoming },
    { key: "past", label: d.sessions.filterPast },
  ];

  return (
    <div className="stack gap-20">
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.sessions.title}</span>
          <span className="meta">{d.sessions.subtitle}</span>
        </div>
        <button className="btn btn-primary row gap-8" onClick={() => setOpen(true)}>
          <IconPlus style={{ width: 16, height: 16 }} />
          {d.sessions.addCta}
        </button>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}

      <div className="segmented" style={{ alignSelf: "flex-start" }}>
        {filters.map((f) => (
          <a key={f.key} href={`?filter=${f.key}`} className={filter === f.key ? "active" : ""}>
            {f.label}
          </a>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconCalendar />}
          title={d.sessions.empty}
          action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>{d.sessions.addCta}</button>}
        />
      ) : (
        <div className="table-wrap table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{d.common.student}</th>
                <th>{d.sessions.when}</th>
                <th>{d.sessions.mode}</th>
                <th>{d.common.status}</th>
                <th>{d.sessions.attendance}</th>
                <th style={{ textAlign: "end" }}>{d.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.id}>
                  <td>
                    <div className="row gap-10">
                      <span className={`avatar avatar-c${i % 4}`} style={{ width: 30, height: 30, fontSize: 12 }}>
                        {(row.student_name ?? row.guest_name ?? "?").charAt(0)}
                      </span>
                      <div className="stack">
                        <span className="strong">{row.student_name ?? row.guest_name}</span>
                        {row.is_trial && <span className="tiny">{d.sessions.guestLabel}</span>}
                      </div>
                    </div>
                  </td>
                  <td className="meta">{formatDate(row.scheduled_at, locale, true)}</td>
                  <td>
                    {row.mode === "online" ? (
                      row.video_link ? (
                        <a className="badge badge-primary row gap-4" href={row.video_link} target="_blank" rel="noreferrer">
                          <IconVideo style={{ width: 12, height: 12 }} />
                          {d.sessions.videoLink}
                        </a>
                      ) : (
                        <span className="badge badge-primary">{d.sessions.modeOnline}</span>
                      )
                    ) : (
                      <span className="badge badge-muted">{d.sessions.modeInPerson}</span>
                    )}
                  </td>
                  <td>{statusBadge(row.status)}</td>
                  <td>
                    {row.attendance_status ? (
                      <span className={`badge ${row.attendance_status === "present" ? "badge-success" : "badge-danger"}`}>
                        {row.attendance_status === "present" ? d.sessions.present : d.sessions.absent}
                      </span>
                    ) : (
                      <div className="row gap-4">
                        <button className="btn btn-outline btn-sm" onClick={() => attendance(row.id, "present")}>
                          <IconCheck style={{ width: 14, height: 14, color: "var(--success)" }} />
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => attendance(row.id, "absent")}>
                          <IconX style={{ width: 14, height: 14, color: "var(--danger)" }} />
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="table-actions">
                      {row.status === "scheduled" && (
                        <>
                          <button className="btn btn-outline btn-sm" onClick={() => patch(row.id, { status: "completed" })}>
                            {d.sessions.markCompleted}
                          </button>
                          <button className="btn btn-outline btn-sm" onClick={() => patch(row.id, { status: "cancelled" })}>
                            {d.sessions.markCancelled}
                          </button>
                        </>
                      )}
                      {row.status === "completed" && !row.has_review && (
                        <button
                          className="btn btn-outline btn-sm"
                          title={d.sessions.reviewLinkHint}
                          onClick={() => {
                            navigator.clipboard?.writeText(
                              `${origin}/${locale}/review/${row.id}?token=${row.review_token}`,
                            );
                            setFlash(d.sessions.copied);
                            setTimeout(() => setFlash(null), 2500);
                          }}
                        >
                          {d.sessions.reviewLink}
                        </button>
                      )}
                      <button className="btn btn-danger btn-sm" onClick={() => remove(row.id)} aria-label={d.common.delete}>
                        <IconTrash style={{ width: 15, height: 15 }} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <Modal title={d.sessions.addTitle} onClose={() => setOpen(false)} closeLabel={d.common.close}>
          <form className="stack gap-16" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="student">{d.common.student}</label>
              <select id="student" className="select" value={form.student_id}
                      onChange={(e) => set("student_id", e.target.value)} required>
                <option value="">—</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="when">{d.sessions.when}</label>
                <input id="when" className="input" type="datetime-local" required
                       value={form.scheduled_at} onChange={(e) => set("scheduled_at", e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="duration">{d.sessions.duration}</label>
                <input id="duration" className="input" type="number" min={15} max={480} step={15}
                       value={form.duration_min} onChange={(e) => set("duration_min", e.target.value)} />
              </div>
            </div>

            <div className="field">
              <span className="label">{d.sessions.mode}</span>
              <div className="segmented">
                <button type="button" aria-selected={form.mode === "in_person"} onClick={() => set("mode", "in_person")}>
                  {d.sessions.modeInPerson}
                </button>
                <button type="button" aria-selected={form.mode === "online"} onClick={() => set("mode", "online")}>
                  {d.sessions.modeOnline}
                </button>
              </div>
              {form.mode === "online" && <span className="hint">{d.sessions.videoLinkAuto}</span>}
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <div className="row gap-8">
              <button className="btn btn-primary grow" disabled={busy}>
                {busy ? d.common.saving : d.common.save}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>
                {d.common.cancel}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
