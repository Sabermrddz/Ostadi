"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import { IconFlag, IconX } from "@/components/icons";

export default function ReportDialog({ d, teacherId }: { d: Dictionary; teacherId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 10) return setError(d.errors.tooShort);
    setState("busy");
    const res = await fetch("/api/public/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        target_teacher_id: teacherId,
        reason,
        reporter_contact: contact,
        reporter_type: "visitor",
      }),
    });
    const body = await res.json();
    setState(body.ok ? "done" : "idle");
    if (!body.ok) setError(d.common.errorGeneric);
  }

  return (
    <>
      <button className="btn btn-ghost btn-sm row gap-4" onClick={() => setOpen(true)}>
        <IconFlag style={{ width: 15, height: 15 }} />
        {d.teacherProfile.reportCta}
      </button>

      {open && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="stack gap-4">
                <span className="strong">{d.teacherProfile.reportTitle}</span>
                <span className="meta">{d.teacherProfile.reportSubtitle}</span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label={d.common.close}>
                <IconX style={{ width: 16, height: 16 }} />
              </button>
            </div>

            <div className="card-body">
              {state === "done" ? (
                <div className="alert alert-success">{d.teacherProfile.reportSuccess}</div>
              ) : (
                <form className="stack gap-14" onSubmit={submit}>
                  <div className="field">
                    <label className="label" htmlFor="reason">{d.teacherProfile.reportReason}</label>
                    <textarea id="reason" className="textarea" required
                              placeholder={d.teacherProfile.reportReasonPlaceholder}
                              value={reason} onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="contact">{d.teacherProfile.reportContact}</label>
                    <input id="contact" className="input" value={contact}
                           onChange={(e) => setContact(e.target.value)} />
                  </div>
                  {error && <div className="alert alert-danger">{error}</div>}
                  <div className="row gap-8">
                    <button className="btn btn-primary grow" disabled={state === "busy"}>
                      {state === "busy" ? d.common.loading : d.teacherProfile.reportSubmit}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>
                      {d.common.cancel}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
