"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDZD, formatMonth, t } from "@/lib/i18n";
import type { Payment } from "@/lib/services/payments";
import type { Student } from "@/lib/services/students";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { IconPlus, IconTrash, IconWallet } from "@/components/icons";

export default function PaymentsClient({
  d, locale, rows, students, totals,
}: {
  d: Dictionary;
  locale: Locale;
  rows: Payment[];
  students: Student[];
  totals: { paid: number; pending: number; overdue: number };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const thisMonth = new Date().toISOString().slice(0, 7);
  const [form, setForm] = useState({ student_id: "", month: thisMonth, amount: "", status: "pending" });

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, amount: Number(form.amount || 0) }),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) {
      setError(body.error === "PAYMENT_DUPLICATE" ? d.payments.duplicate : d.common.errorGeneric);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function toggle(row: Payment) {
    await fetch(`/api/payments/${row.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: row.status === "paid" ? "pending" : "paid" }),
    });
    router.refresh();
  }

  async function remove(row: Payment) {
    if (!confirm(d.common.confirmDelete)) return;
    await fetch(`/api/payments/${row.id}`, { method: "DELETE" });
    router.refresh();
  }

  async function generate() {
    const res = await fetch("/api/payments/generate", { method: "POST" });
    const body = await res.json();
    if (body.ok) {
      setFlash(t(d.payments.generated, { count: body.data.count }));
      setTimeout(() => setFlash(null), 4000);
      router.refresh();
    }
  }

  const statusBadge = (status: Payment["status"]) => {
    const map = {
      paid: ["badge-success", d.payments.statusPaid],
      pending: ["badge-warning", d.payments.statusPending],
      overdue: ["badge-danger", d.payments.statusOverdue],
    } as const;
    const [cls, text] = map[status];
    return <span className={`badge ${cls}`}>{text}</span>;
  };

  return (
    <div className="stack gap-20">
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.payments.title}</span>
          <span className="meta">{d.payments.subtitle}</span>
        </div>
        <div className="row gap-8">
          <button className="btn btn-outline" onClick={generate} title={d.payments.generateHint}>
            {d.payments.generateMonth}
          </button>
          <button className="btn btn-primary row gap-8" onClick={() => setOpen(true)}>
            <IconPlus style={{ width: 16, height: 16 }} />
            {d.payments.addCta}
          </button>
        </div>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}

      <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
        <article className="card kpi">
          <span className="kpi-label">{d.payments.totalPaid}</span>
          <div className="kpi-value" style={{ color: "var(--success)" }}>{formatDZD(totals.paid, locale)}</div>
        </article>
        <article className="card kpi">
          <span className="kpi-label">{d.payments.totalPending}</span>
          <div className="kpi-value" style={{ color: "#b45309" }}>{formatDZD(totals.pending, locale)}</div>
        </article>
        <article className="card kpi">
          <span className="kpi-label">{d.payments.totalOverdue}</span>
          <div className="kpi-value" style={{ color: "var(--danger)" }}>{formatDZD(totals.overdue, locale)}</div>
        </article>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<IconWallet />} title={d.payments.empty} />
      ) : (
        <div className="table-wrap table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{d.common.student}</th>
                <th>{d.payments.month}</th>
                <th>{d.common.amount}</th>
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
                        {(row.student_name ?? "?").charAt(0)}
                      </span>
                      <span className="strong">{row.student_name}</span>
                    </div>
                  </td>
                  <td className="meta">{formatMonth(row.month, locale)}</td>
                  <td className="strong">{formatDZD(row.amount, locale)}</td>
                  <td>{statusBadge(row.status)}</td>
                  <td>
                    <div className="table-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => toggle(row)}>
                        {row.status === "paid" ? d.payments.markPending : d.payments.markPaid}
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => setReceipt(row)}>
                        {d.payments.receipt}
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
        <Modal title={d.payments.addTitle} onClose={() => setOpen(false)} closeLabel={d.common.close}>
          <form className="stack gap-16" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="student">{d.common.student}</label>
              <select id="student" className="select" required value={form.student_id}
                      onChange={(e) => {
                        set("student_id", e.target.value);
                        const student = students.find((s) => s.id === e.target.value);
                        if (student && !form.amount) set("amount", String(student.agreed_price * 4));
                      }}>
                <option value="">—</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="month">{d.payments.month}</label>
                <input id="month" className="input" type="month" required value={form.month}
                       onChange={(e) => set("month", e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="amount">{d.common.amount}</label>
                <input id="amount" className="input" type="number" min={0} step={100} required
                       value={form.amount} onChange={(e) => set("amount", e.target.value)} />
              </div>
            </div>

            <div className="field">
              <span className="label">{d.common.status}</span>
              <div className="segmented">
                <button type="button" aria-selected={form.status === "pending"} onClick={() => set("status", "pending")}>
                  {d.payments.statusPending}
                </button>
                <button type="button" aria-selected={form.status === "paid"} onClick={() => set("status", "paid")}>
                  {d.payments.statusPaid}
                </button>
              </div>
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

      {receipt && (
        <Modal title={d.payments.receiptTitle} onClose={() => setReceipt(null)} closeLabel={d.common.close}>
          <div className="stack gap-16">
            <div className="panel stack gap-12" style={{ padding: 20 }}>
              <div className="row between">
                <span className="meta">{d.payments.receiptNumber}</span>
                <span className="strong" style={{ direction: "ltr" }}>{receipt.id.slice(0, 8).toUpperCase()}</span>
              </div>
              <div className="row between">
                <span className="meta">{d.common.student}</span>
                <span className="strong">{receipt.student_name}</span>
              </div>
              <div className="row between">
                <span className="meta">{d.payments.month}</span>
                <span className="strong">{formatMonth(receipt.month, locale)}</span>
              </div>
              <div className="row between">
                <span className="meta">{d.common.status}</span>
                {statusBadge(receipt.status)}
              </div>
              <div className="row between" style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                <span className="strong">{d.common.amount}</span>
                <span className="price-value" style={{ fontSize: 22 }}>{formatDZD(receipt.amount, locale)}</span>
              </div>
            </div>
            <div className="row gap-8 no-print">
              <button className="btn btn-primary grow" onClick={() => window.print()}>
                {d.payments.receiptPrint}
              </button>
              <button className="btn btn-outline" onClick={() => setReceipt(null)}>{d.common.close}</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
