"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDZD, formatDate, t } from "@/lib/i18n";
import { PLAN_PRICES_DZD } from "@/lib/payments/gateway";
import { IconCheck, IconCrown, IconX } from "@/components/icons";

type Plan = "free" | "basic" | "pro";

export default function SubscriptionClient({
  d, locale, plan, status, startsAt, endsAt, limits, history,
}: {
  d: Dictionary;
  locale: Locale;
  plan: Plan;
  status: "active" | "expired" | "cancelled";
  startsAt: string;
  endsAt: string | null;
  limits: { max_students: number | null; public_profile: boolean; online_booking: boolean; max_offers: number };
  history: { id: string; from_plan: Plan | null; to_plan: Plan; reason: string | null; provider: string; created_at: string }[];
}) {
  const router = useRouter();
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState<Plan | null>(null);

  async function requestUpgrade(target: "basic" | "pro") {
    setBusy(target);
    const res = await fetch("/api/subscription/upgrade", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan: target }),
    });
    const body = await res.json();
    setBusy(null);
    if (body.ok) {
      // With a real gateway the response carries a redirectUrl; today it is null.
      if (body.data?.redirectUrl) {
        window.location.href = body.data.redirectUrl;
        return;
      }
      setFlash(d.subscription.upgradeRequested);
      router.refresh();
    }
  }

  const statusText =
    status === "active" ? d.subscription.statusActive
      : status === "expired" ? d.subscription.statusExpired
      : d.subscription.statusCancelled;

  const rows: { label: string; value: React.ReactNode }[] = [
    {
      label: d.subscription.maxStudents,
      value: limits.max_students === null ? d.subscription.unlimited : limits.max_students,
    },
    {
      label: d.subscription.publicProfile,
      value: limits.public_profile
        ? <IconCheck style={{ width: 16, height: 16, color: "var(--success)" }} />
        : <IconX style={{ width: 16, height: 16, color: "var(--text-muted)" }} />,
    },
    {
      label: d.subscription.onlineBooking,
      value: limits.online_booking
        ? <IconCheck style={{ width: 16, height: 16, color: "var(--success)" }} />
        : <IconX style={{ width: 16, height: 16, color: "var(--text-muted)" }} />,
    },
    { label: d.subscription.maxOffers, value: limits.max_offers },
  ];

  return (
    <div className="stack gap-20">
      <div className="stack gap-4">
        <span className="page-title">{d.subscription.title}</span>
        <span className="meta">{d.subscription.subtitle}</span>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}

      <div className="form-grid">
        <article className="card">
          <div className="card-header">
            <span className="strong">{d.subscription.current}</span>
            <span className={`badge ${plan === "pro" ? "badge-violet" : plan === "basic" ? "badge-primary" : "badge-muted"}`}>
              {d.plans[plan]}
            </span>
          </div>
          <div className="card-body stack gap-12">
            <div className="row between">
              <span className="meta">{d.subscription.status}</span>
              <span className={`badge ${status === "active" ? "badge-success" : "badge-muted"}`}>{statusText}</span>
            </div>
            <div className="row between">
              <span className="meta">{d.subscription.startsAt}</span>
              <span className="strong">{formatDate(startsAt, locale)}</span>
            </div>
            <div className="row between">
              <span className="meta">{d.subscription.endsAt}</span>
              <span className="strong">{endsAt ? formatDate(endsAt, locale) : d.subscription.noEnd}</span>
            </div>
          </div>
        </article>

        <article className="card">
          <div className="card-header"><span className="strong">{d.subscription.limits}</span></div>
          <div className="card-body stack gap-12">
            {rows.map((row) => (
              <div className="row between" key={row.label}>
                <span className="meta">{row.label}</span>
                <span className="strong">{row.value}</span>
              </div>
            ))}
          </div>
        </article>
      </div>

      <article className="card">
        <div className="card-header">
          <span className="strong">{d.subscription.upgradeTitle}</span>
          <span className="icon-circle" style={{ width: 32, height: 32, background: "var(--accent-violet-tint)", color: "var(--accent-violet)" }}>
            <IconCrown />
          </span>
        </div>
        <div className="card-body stack gap-16">
          <p className="hint">{d.subscription.upgradeBody}</p>
          <div className="row gap-12 wrap">
            {(["basic", "pro"] as const).map((target) => (
              <button
                key={target}
                className={`btn ${target === "pro" ? "btn-primary" : "btn-outline"}`}
                disabled={plan === target || busy !== null}
                onClick={() => requestUpgrade(target)}
              >
                {busy === target
                  ? d.common.loading
                  : `${t(d.subscription.upgradeCta, { plan: d.plans[target] })} — ${formatDZD(PLAN_PRICES_DZD[target], locale)}${d.plans.perYear}`}
              </button>
            ))}
          </div>
        </div>
      </article>

      {history.length > 0 && (
        <article className="card">
          <div className="card-header"><span className="strong">{d.subscription.history}</span></div>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{d.common.date}</th>
                  <th>{d.common.from}</th>
                  <th>{d.common.to}</th>
                  <th>{d.admin.reason}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id}>
                    <td className="meta">{formatDate(row.created_at, locale, true)}</td>
                    <td>{row.from_plan ? d.plans[row.from_plan] : "—"}</td>
                    <td><span className="badge badge-primary">{d.plans[row.to_plan]}</span></td>
                    <td className="meta">{row.reason ?? row.provider}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </div>
  );
}
