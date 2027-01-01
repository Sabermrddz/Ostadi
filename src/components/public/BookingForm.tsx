"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";

export default function BookingForm({
  d, teacherId, available, lessonMode,
}: {
  d: Dictionary;
  teacherId: string;
  available: boolean;
  lessonMode: "in_person" | "online" | "both";
}) {
  const [form, setForm] = useState({
    guest_name: "",
    guest_phone: "",
    scheduled_at: "",
    mode: lessonMode === "online" ? "online" : "in_person",
    guest_note: "",
  });
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  if (!available) {
    return <div className="alert alert-warning">{d.teacherProfile.bookUnavailable}</div>;
  }

  if (state === "done") {
    return <div className="alert alert-success">{d.teacherProfile.bookSuccess}</div>;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^0(5|6|7)[0-9]{8}$/.test(form.guest_phone)) return setError(d.errors.invalidPhone);
    if (new Date(form.scheduled_at).getTime() <= Date.now()) return setError(d.errors.futureDate);

    setState("busy");
    const res = await fetch("/api/public/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        teacher_id: teacherId,
        ...form,
        scheduled_at: new Date(form.scheduled_at).toISOString(),
      }),
    });
    const body = await res.json();
    if (!body.ok) {
      setState("idle");
      setError(body.error === "BOOKING_UNAVAILABLE" ? d.teacherProfile.bookUnavailable : d.common.errorGeneric);
      return;
    }
    setState("done");
  }

  return (
    <form className="stack gap-14" onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="guest_name">{d.teacherProfile.bookName}</label>
        <input id="guest_name" className="input" required minLength={3}
               value={form.guest_name} onChange={(e) => set("guest_name", e.target.value)} />
      </div>

      <div className="field">
        <label className="label" htmlFor="guest_phone">{d.teacherProfile.bookPhone}</label>
        <input id="guest_phone" className="input" required placeholder="0551234567"
               value={form.guest_phone} onChange={(e) => set("guest_phone", e.target.value)} />
        <span className="hint">{d.teacherProfile.bookPhoneHint}</span>
      </div>

      <div className="field">
        <label className="label" htmlFor="when">{d.teacherProfile.bookWhen}</label>
        <input id="when" className="input" type="datetime-local" required
               value={form.scheduled_at} onChange={(e) => set("scheduled_at", e.target.value)} />
      </div>

      {lessonMode === "both" && (
        <div className="field">
          <span className="label">{d.teacherProfile.bookMode}</span>
          <div className="segmented">
            <button type="button" aria-selected={form.mode === "in_person"} onClick={() => set("mode", "in_person")}>
              {d.sessions.modeInPerson}
            </button>
            <button type="button" aria-selected={form.mode === "online"} onClick={() => set("mode", "online")}>
              {d.sessions.modeOnline}
            </button>
          </div>
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="note">{d.teacherProfile.bookNote}</label>
        <textarea id="note" className="textarea" style={{ minHeight: 76 }}
                  value={form.guest_note} onChange={(e) => set("guest_note", e.target.value)} />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <button className="btn btn-primary btn-block btn-arrow" disabled={state === "busy"}>
        {state === "busy" ? d.common.loading : d.teacherProfile.bookCta}
      </button>
      <p className="tiny" style={{ lineHeight: 1.6 }}>{d.teacherProfile.safetyNote}</p>
    </form>
  );
}
