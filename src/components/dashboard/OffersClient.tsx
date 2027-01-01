"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/i18n";
import type { Offer } from "@/lib/services/offers";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { IconEdit, IconPlus, IconTag, IconTrash } from "@/components/icons";

const empty = { title: "", description: "", discounted_price: "", is_active: true };

export default function OffersClient({
  d, locale, rows,
}: {
  d: Dictionary;
  locale: Locale;
  rows: Offer[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  function startCreate() {
    setEditing(null);
    setForm({ ...empty });
    setError(null);
    setOpen(true);
  }

  function startEdit(row: Offer) {
    setEditing(row);
    setForm({
      title: row.title,
      description: row.description ?? "",
      discounted_price: String(row.discounted_price),
      is_active: row.is_active,
    });
    setError(null);
    setOpen(true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(editing ? `/api/offers/${editing.id}` : "/api/offers", {
      method: editing ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, discounted_price: Number(form.discounted_price || 0) }),
    });
    const body = await res.json();
    setBusy(false);
    if (!body.ok) {
      setError(body.error === "PLAN_LIMIT_OFFERS" ? d.offers.limitReached : d.common.errorGeneric);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  async function remove(row: Offer) {
    if (!confirm(d.common.confirmDelete)) return;
    await fetch(`/api/offers/${row.id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="stack gap-20">
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.offers.title}</span>
          <span className="meta">{d.offers.subtitle}</span>
        </div>
        <button className="btn btn-primary row gap-8" onClick={startCreate}>
          <IconPlus style={{ width: 16, height: 16 }} />
          {d.offers.addCta}
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<IconTag />}
          title={d.offers.empty}
          action={<button className="btn btn-primary btn-sm" onClick={startCreate}>{d.offers.addCta}</button>}
        />
      ) : (
        <div className="feature-grid">
          {rows.map((row) => (
            <article className="card feature-card" key={row.id}>
              <div className="row between">
                <span className="icon-circle" style={{ background: "var(--warning-tint)", color: "#b45309" }}>
                  <IconTag />
                </span>
                <span className={`badge ${row.is_active ? "badge-success" : "badge-muted"}`}>
                  {row.is_active ? d.students.active : d.students.inactive}
                </span>
              </div>
              <h3>{row.title}</h3>
              <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.7 }}>{row.description}</p>
              <span className="price-value" style={{ fontSize: 22 }}>{formatDZD(row.discounted_price, locale)}</span>
              <div className="row gap-8">
                <button className="btn btn-outline btn-sm row gap-4" onClick={() => startEdit(row)}>
                  <IconEdit style={{ width: 14, height: 14 }} />
                  {d.common.edit}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => remove(row)} aria-label={d.common.delete}>
                  <IconTrash style={{ width: 14, height: 14 }} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {open && (
        <Modal
          title={editing ? d.common.edit : d.offers.addTitle}
          onClose={() => setOpen(false)}
          closeLabel={d.common.close}
        >
          <form className="stack gap-16" onSubmit={submit}>
            <div className="field">
              <label className="label" htmlFor="title">{d.offers.offerTitle}</label>
              <input id="title" className="input" required minLength={3}
                     placeholder={d.offers.offerTitlePlaceholder}
                     value={form.title} onChange={(e) => set("title", e.target.value)} />
            </div>
            <div className="field">
              <label className="label" htmlFor="description">{d.offers.description}</label>
              <textarea id="description" className="textarea" value={form.description}
                        onChange={(e) => set("description", e.target.value)} />
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="price">{d.offers.discountedPrice}</label>
                <input id="price" className="input" type="number" min={0} step={100} required
                       value={form.discounted_price} onChange={(e) => set("discounted_price", e.target.value)} />
              </div>
              <div className="field">
                <span className="label">{d.common.status}</span>
                <label className="checkbox">
                  <input type="checkbox" checked={form.is_active}
                         onChange={(e) => set("is_active", e.target.checked)} />
                  <span>{d.offers.isActive}</span>
                </label>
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
    </div>
  );
}
