"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/i18n";
import type { Student } from "@/lib/services/students";
import type { RefItem } from "@/lib/services/reference";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { IconEdit, IconPlus, IconTrash, IconUsers } from "@/components/icons";

type Row = Student & { sessions_count: number; paid_this_month: number };

const empty = {
  full_name: "", level: "", subject: "", guardian_name: "", guardian_phone: "",
  agreed_price: "", notes: "", is_active: true,
};

export default function StudentsClient({
  d, locale, rows, subjects, levels, quotaReached,
}: {
  d: Dictionary;
  locale: Locale;
  rows: Row[];
  subjects: RefItem[];
  levels: (RefItem & { stage: string })[];
  quotaReached: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const label = (item: { name_ar: string; name_fr: string } | undefined) =>
    item ? (locale === "fr" ? item.name_fr : item.name_ar) : "";

  const set = (key: keyof typeof form, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  function startCreate() {
    setEditing(null);
    setForm({ ...empty });
    setError(null);
    setOpen(true);
  }

  function startEdit(row: Row) {
    setEditing(row);
    setForm({
      full_name: row.full_name,
      level: row.level ?? "",
      subject: row.subject ?? "",
      guardian_name: row.guardian_name ?? "",
      guardian_phone: row.guardian_phone ?? "",
      agreed_price: String(row.agreed_price ?? ""),
      notes: row.notes ?? "",
      is_active: row.is_active,
    });
    setError(null);
    setOpen(true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.guardian_phone && !/^0(5|6|7)[0-9]{8}$/.test(form.guardian_phone)) {
      return setError(d.errors.invalidPhone);
    }
    setBusy(true);
    const payload = { ...form, agreed_price: Number(form.agreed_price || 0) };
    const res = await fetch(editing ? `/api/students/${editing.id}` : "/api/students", {
      method: editing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) {
      setError(body.error === "PLAN_LIMIT_STUDENTS" ? d.errors.planLimitStudents : d.common.errorGeneric);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function remove(row: Row) {
    if (!confirm(`${d.common.confirmDelete}\n${d.students.deleteWarning}`)) return;
    await fetch(`/api/students/${row.id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="stack gap-20">
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.students.title}</span>
          <span className="meta">{d.students.subtitle}</span>
        </div>
        <button className="btn btn-primary row gap-8" onClick={startCreate} disabled={quotaReached}>
          <IconPlus style={{ width: 16, height: 16 }} />
          {d.students.addCta}
        </button>
      </div>

      {quotaReached && <div className="alert alert-warning">{d.students.quotaReached}</div>}

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconUsers />}
          title={d.students.empty}
          action={<button className="btn btn-primary btn-sm" onClick={startCreate}>{d.students.addCta}</button>}
        />
      ) : (
        <div className="table-wrap table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{d.common.name}</th>
                <th>{d.common.level}</th>
                <th>{d.common.subject}</th>
                <th>{d.students.guardianPhone}</th>
                <th>{d.students.agreedPrice}</th>
                <th>{d.students.sessionsCount}</th>
                <th>{d.common.status}</th>
                <th style={{ textAlign: "end" }}>{d.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.id}>
                  <td>
                    <div className="row gap-10">
                      <span className={`avatar avatar-c${i % 4}`} style={{ width: 30, height: 30, fontSize: 12 }}>
                        {row.full_name.charAt(0)}
                      </span>
                      <span className="strong">{row.full_name}</span>
                    </div>
                  </td>
                  <td className="meta">{label(levels.find((l) => l.slug === row.level)) || row.level || "—"}</td>
                  <td className="meta">{label(subjects.find((s) => s.slug === row.subject)) || row.subject || "—"}</td>
                  <td className="meta" style={{ direction: "ltr", textAlign: "start" }}>{row.guardian_phone ?? "—"}</td>
                  <td>{formatDZD(row.agreed_price, locale)}</td>
                  <td className="meta">{row.sessions_count}</td>
                  <td>
                    <span className={`badge ${row.is_active ? "badge-success" : "badge-muted"}`}>
                      {row.is_active ? d.students.active : d.students.inactive}
                    </span>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(row)} aria-label={d.common.edit}>
                        <IconEdit style={{ width: 15, height: 15 }} />
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(row)} aria-label={d.common.delete}>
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
        <Modal
          title={editing ? d.students.editTitle : d.students.addTitle}
          onClose={() => setOpen(false)}
          closeLabel={d.common.close}
        >
          <form className="stack gap-16" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="full_name">{d.common.name}</label>
              <input id="full_name" className="input" required minLength={2}
                     value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="level">{d.common.level}</label>
                <select id="level" className="select" value={form.level} onChange={(e) => set("level", e.target.value)}>
                  <option value="">—</option>
                  {levels.map((l) => <option key={l.slug} value={l.slug}>{label(l)}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="subject">{d.common.subject}</label>
                <select id="subject" className="select" value={form.subject} onChange={(e) => set("subject", e.target.value)}>
                  <option value="">—</option>
                  {subjects.map((s) => <option key={s.slug} value={s.slug}>{label(s)}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="guardian_name">{d.students.guardianName}</label>
                <input id="guardian_name" className="input" value={form.guardian_name}
                       onChange={(e) => set("guardian_name", e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="guardian_phone">{d.students.guardianPhone}</label>
                <input id="guardian_phone" className="input" placeholder="0551234567" style={{ direction: "ltr" }}
                       value={form.guardian_phone} onChange={(e) => set("guardian_phone", e.target.value)} />
                <span className="hint">{d.students.guardianPhoneHint}</span>
              </div>
              <div className="field">
                <label className="label" htmlFor="agreed_price">{d.students.agreedPrice}</label>
                <input id="agreed_price" className="input" type="number" min={0} step={100}
                       value={form.agreed_price} onChange={(e) => set("agreed_price", e.target.value)} />
              </div>
              <div className="field">
                <span className="label">{d.common.status}</span>
                <label className="checkbox">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} />
                  <span>{d.students.active}</span>
                </label>
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="notes">{d.common.notes}</label>
              <textarea id="notes" className="textarea" value={form.notes}
                        onChange={(e) => set("notes", e.target.value)} />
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
