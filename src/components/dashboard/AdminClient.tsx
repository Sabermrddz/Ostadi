"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/i18n";
import { IconCheck, IconDoc, IconFlag, IconShield, IconX } from "@/components/icons";

type Tab = "verifications" | "reports" | "plans";

export default function AdminClient({
  d, locale, verifications, reports, teachers,
}: {
  d: Dictionary;
  locale: Locale;
  verifications: any[];
  reports: any[];
  teachers: any[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("verifications");
  const [flash, setFlash] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const notify = (message: string) => {
    setFlash(message);
    setTimeout(() => setFlash(null), 3500);
    router.refresh();
  };

  async function decide(teacherId: string, decision: "verified" | "rejected") {
    await fetch("/api/admin/verifications", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ teacher_id: teacherId, decision }),
    });
    notify(d.common.successSaved);
  }

  async function decideReport(reportId: string, status: "reviewed" | "closed") {
    await fetch("/api/admin/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ report_id: reportId, status }),
    });
    notify(d.common.successSaved);
  }

  async function changePlan(teacherId: string, plan: string) {
    await fetch("/api/admin/plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ teacher_id: teacherId, plan, reason: "manual admin change", months: 12 }),
    });
    notify(d.admin.planChanged);
  }

  const pending = verifications.filter((v) => v.verification_status === "pending");
  const filteredTeachers = teachers.filter((t) =>
    query ? String(t.full_name).includes(query) : true,
  );

  const statusBadge = (status: string) =>
    status === "verified" ? <span className="badge badge-success">{d.profile.statusVerified}</span>
      : status === "rejected" ? <span className="badge badge-danger">{d.profile.statusRejected}</span>
      : <span className="badge badge-warning">{d.admin.pending}</span>;

  return (
    <div className="stack gap-20">
      <div className="row between wrap gap-12">
        <div className="stack gap-4">
          <span className="page-title">{d.admin.title}</span>
          <span className="meta">{d.admin.subtitle}</span>
        </div>
        <span className="icon-circle" style={{ background: "var(--accent-violet-tint)", color: "var(--accent-violet)" }}>
          <IconShield />
        </span>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}

      <div className="segmented" style={{ alignSelf: "flex-start" }}>
        <button aria-selected={tab === "verifications"} onClick={() => setTab("verifications")}>
          {d.admin.tabVerifications} {pending.length > 0 && `(${pending.length})`}
        </button>
        <button aria-selected={tab === "reports"} onClick={() => setTab("reports")}>
          {d.admin.tabReports} {reports.filter((r) => r.status === "open").length > 0 && `(${reports.filter((r) => r.status === "open").length})`}
        </button>
        <button aria-selected={tab === "plans"} onClick={() => setTab("plans")}>{d.admin.tabPlans}</button>
      </div>

      {tab === "verifications" && (
        <div className="table-wrap table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>{d.common.teacher}</th>
                <th>{d.common.email}</th>
                <th>{d.common.wilaya}</th>
                <th>{d.admin.document}</th>
                <th>{d.common.status}</th>
                <th style={{ textAlign: "end" }}>{d.common.actions}</th>
              </tr>
            </thead>
            <tbody>
              {verifications.length === 0 && (
                <tr><td colSpan={6} className="meta text-center">{d.admin.verificationEmpty}</td></tr>
              )}
              {verifications.slice(0, 60).map((row, i) => (
                <tr key={row.id}>
                  <td>
                    <div className="row gap-10">
                      <span className={`avatar avatar-c${i % 4}`} style={{ width: 30, height: 30, fontSize: 12 }}>
                        {row.full_name.charAt(0)}
                      </span>
                      <div className="stack">
                        <span className="strong">{row.full_name}</span>
                        <span className="tiny">{formatDate(row.created_at, locale)}</span>
                      </div>
                    </div>
                  </td>
                  <td className="meta" style={{ direction: "ltr", textAlign: "start" }}>{row.email}</td>
                  <td className="meta">{row.wilaya ?? "—"}</td>
                  <td>
                    {row.verification_document_url ? (
                      <a className="btn btn-outline btn-sm row gap-4"
                         href={`/api/admin/documents?bucket=verification-documents&path=${encodeURIComponent(row.verification_document_url)}`}
                         target="_blank" rel="noreferrer">
                        <IconDoc style={{ width: 14, height: 14 }} />
                        {d.admin.document}
                      </a>
                    ) : (
                      <span className="tiny">{d.admin.noDocument}</span>
                    )}
                  </td>
                  <td>{statusBadge(row.verification_status)}</td>
                  <td>
                    <div className="table-actions">
                      <button className="btn btn-outline btn-sm row gap-4" onClick={() => decide(row.id, "verified")}>
                        <IconCheck style={{ width: 14, height: 14, color: "var(--success)" }} />
                        {d.admin.approve}
                      </button>
                      <button className="btn btn-danger btn-sm row gap-4" onClick={() => decide(row.id, "rejected")}>
                        <IconX style={{ width: 14, height: 14 }} />
                        {d.admin.reject}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reports" && (
        <div className="stack gap-12">
          {reports.length === 0 && (
            <div className="card empty-state">
              <span className="icon-circle"><IconFlag /></span>
              <p className="strong">{d.admin.reportsEmpty}</p>
            </div>
          )}
          {reports.map((row) => (
            <article className="card card-pad stack gap-12" key={row.id}>
              <div className="row between wrap gap-12">
                <div className="stack gap-4">
                  <span className="strong">{d.admin.reportTarget}: {row.teacher_name}</span>
                  <span className="tiny">{formatDate(row.created_at, locale, true)} · {row.reporter_type}</span>
                </div>
                <span className={`badge ${row.status === "open" ? "badge-danger" : row.status === "reviewed" ? "badge-warning" : "badge-muted"}`}>
                  {row.status}
                </span>
              </div>
              <p style={{ fontSize: 13.5, lineHeight: 1.7 }}>{row.reason}</p>
              {row.reporter_contact && (
                <span className="meta" style={{ direction: "ltr", textAlign: "start" }}>{row.reporter_contact}</span>
              )}
              <div className="row gap-8">
                <button className="btn btn-outline btn-sm" onClick={() => decideReport(row.id, "reviewed")}>
                  {d.admin.markReviewed}
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => decideReport(row.id, "closed")}>
                  {d.admin.markClosed}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "plans" && (
        <div className="stack gap-16">
          <input className="input" placeholder={d.admin.searchTeacher} value={query}
                 onChange={(e) => setQuery(e.target.value)} style={{ maxWidth: 340 }} />
          <div className="table-wrap table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{d.common.teacher}</th>
                  <th>{d.common.wilaya}</th>
                  <th>{d.dashboard.navStudents}</th>
                  <th>{d.common.status}</th>
                  <th>{d.subscription.current}</th>
                  <th style={{ textAlign: "end" }}>{d.admin.changePlan}</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeachers.slice(0, 60).map((row, i) => (
                  <tr key={row.id}>
                    <td>
                      <div className="row gap-10">
                        <span className={`avatar avatar-c${i % 4}`} style={{ width: 30, height: 30, fontSize: 12 }}>
                          {row.full_name.charAt(0)}
                        </span>
                        <span className="strong">{row.full_name}</span>
                      </div>
                    </td>
                    <td className="meta">{row.wilaya ?? "—"}</td>
                    <td className="meta">{row.students}</td>
                    <td>{statusBadge(row.verification_status)}</td>
                    <td>
                      <span className={`badge ${row.plan === "pro" ? "badge-violet" : row.plan === "basic" ? "badge-primary" : "badge-muted"}`}>
                        {d.plans[row.plan as "free" | "basic" | "pro"]}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {(["free", "basic", "pro"] as const).map((plan) => (
                          <button key={plan} className="btn btn-outline btn-sm"
                                  disabled={row.plan === plan}
                                  onClick={() => changePlan(row.id, plan)}>
                            {d.plans[plan]}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
