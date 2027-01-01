import Link from "next/link";
import { requireTeacher } from "@/lib/auth";
import { formatDZD, formatDate, formatMonth, getDictionary, t, type Locale } from "@/lib/i18n";
import { getDashboardStats, getRevenueSeries } from "@/lib/services/stats";
import { listPendingBookings, listTodaySessions } from "@/lib/services/sessions";
import { countStudents } from "@/lib/services/students";
import Topbar from "@/components/dashboard/Topbar";
import {
  IconCalendar, IconClock, IconUsers, IconVideo, IconWallet, IconTrend,
} from "@/components/icons";

export default async function DashboardOverview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();
  const base = `/${locale}/dashboard`;

  const [stats, series, today, bookings, studentCount] = await Promise.all([
    getDashboardStats(user.userId, user.teacherId),
    getRevenueSeries(user.userId, user.teacherId, 6),
    listTodaySessions(user.userId, user.teacherId),
    listPendingBookings(user.userId, user.teacherId),
    countStudents(user.userId, user.teacherId),
  ]);

  const planLabel = d.plans[user.plan];
  const maxRevenue = Math.max(...series.map((s) => Math.max(s.paid, s.expected)), 1);
  const width = 640;
  const height = 170;
  const stepX = series.length > 1 ? width / (series.length - 1) : width;
  const point = (value: number, i: number) =>
    `${i * stepX},${height - (value / maxRevenue) * (height - 24) - 8}`;
  const linePath = series.map((s, i) => point(s.paid, i)).join(" L ");
  const areaPath = `M ${linePath} L ${width},${height} L 0,${height} Z`;

  const verificationBanner =
    user.verificationStatus === "verified"
      ? null
      : user.verificationStatus === "rejected"
        ? { tone: "alert-danger", text: d.dashboard.verifyBannerRejected }
        : { tone: "alert-warning", text: d.dashboard.verifyBannerPending };

  return (
    <>
      <Topbar
        title={d.dashboard.title}
        name={user.teacherName ?? ""}
        plan={user.plan}
        planLabel={planLabel}
        locale={locale}
        switchLabel={d.common.languageSwitch}
        logoutLabel={d.nav.logout}
      />

      <div className="app-content">
        <div className="row between wrap gap-12">
          <div className="stack gap-4">
            <span className="page-title">{t(d.dashboard.welcome, { name: user.teacherName ?? "" })}</span>
            <span className="meta">{formatDate(new Date(), locale)}</span>
          </div>
          <Link className="btn btn-primary btn-sm" href={`${base}/sessions`}>{d.sessions.addCta}</Link>
        </div>

        {verificationBanner && (
          <div className={`alert ${verificationBanner.tone} row between wrap`}>
            <span>{verificationBanner.text}</span>
            <Link className="btn btn-outline btn-sm" href={`${base}/profile`}>
              {d.dashboard.verifyBannerCta}
            </Link>
          </div>
        )}

        {/* ------------------------------------------------------- KPIs -- */}
        <div className="kpi-grid">
          <article className="card kpi">
            <div className="row between">
              <span className="kpi-label">{d.dashboard.kpiActiveStudents}</span>
              <span className="icon-circle" style={{ width: 32, height: 32 }}><IconUsers /></span>
            </div>
            <div className="kpi-value">{stats.active_students}</div>
            <span className="tiny">{t(d.dashboard.kpiOf, { total: stats.total_students })}</span>
          </article>

          <article className="card kpi">
            <div className="row between">
              <span className="kpi-label">{d.dashboard.kpiMonthRevenue}</span>
              <span className="icon-circle" style={{ width: 32, height: 32, background: "var(--success-tint)", color: "var(--success)" }}>
                <IconWallet />
              </span>
            </div>
            <div className="kpi-value" style={{ color: "var(--success)" }}>
              {formatDZD(stats.month_revenue, locale)}
            </div>
            <span className="tiny">
              {t(d.dashboard.kpiExpected, { amount: formatDZD(stats.month_expected, locale) })}
            </span>
          </article>

          <article className="card kpi">
            <div className="row between">
              <span className="kpi-label">{d.dashboard.kpiOverdue}</span>
              <span className="icon-circle" style={{ width: 32, height: 32, background: "var(--danger-tint)", color: "var(--danger)" }}>
                <IconClock />
              </span>
            </div>
            <div className="kpi-value" style={{ color: stats.overdue_count ? "var(--danger)" : undefined }}>
              {stats.overdue_count}
            </div>
            <span className="tiny">
              {t(d.dashboard.kpiOverdueAmount, { amount: formatDZD(stats.overdue_amount, locale) })}
            </span>
          </article>

          <article className="card kpi">
            <div className="row between">
              <span className="kpi-label">{d.dashboard.kpiTodaySessions}</span>
              <span className="icon-circle" style={{ width: 32, height: 32 }}><IconCalendar /></span>
            </div>
            <div className="kpi-value">{stats.today_sessions}</div>
            <span className="tiny">{t(d.dashboard.kpiPendingBookings, { count: stats.pending_bookings })}</span>
          </article>
        </div>

        {/* ------------------------------------------------------ chart -- */}
        <article className="card">
          <div className="card-header">
            <span className="strong">{d.dashboard.chartTitle}</span>
            <span className="badge badge-success row gap-4">
              <IconTrend style={{ width: 12, height: 12 }} />
              {d.dashboard.chartPaid}
            </span>
          </div>
          <div className="card-body">
            <div className="chart-wrap">
              <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((g) => (
                  <line key={g} x1="0" x2={width} y1={height * g} y2={height * g}
                        stroke="#E4E9F1" strokeWidth="1" />
                ))}
                <path d={areaPath} fill="url(#revFill)" />
                <path d={`M ${linePath}`} fill="none" stroke="#2563EB" strokeWidth="2.4"
                      strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                {series.map((s, i) => {
                  const [x, y] = point(s.paid, i).split(",");
                  return <circle key={s.month} cx={x} cy={y} r="3.5" fill="#fff" stroke="#2563EB" strokeWidth="2" />;
                })}
              </svg>
              <div className="row between" style={{ marginTop: 10 }}>
                {series.map((s) => (
                  <div className="stack gap-4 text-center" key={s.month} style={{ flex: 1 }}>
                    <span className="tiny">{formatMonth(s.month, locale)}</span>
                    <span className="meta">{formatDZD(s.paid, locale)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>

        <div className="form-grid">
          {/* ------------------------------------------ today's sessions -- */}
          <article className="card">
            <div className="card-header">
              <span className="strong">{d.dashboard.todayTitle}</span>
              <Link className="btn btn-ghost btn-sm" href={`${base}/sessions`}>{d.sessions.title}</Link>
            </div>
            <div className="card-body stack gap-12">
              {today.length === 0 ? (
                <p className="meta">{d.dashboard.todayEmpty}</p>
              ) : (
                today.map((session, i) => (
                  <div className="row between gap-12" key={session.id}>
                    <div className="row gap-12">
                      <span className={`avatar avatar-c${i % 4}`} style={{ width: 32, height: 32, fontSize: 13 }}>
                        {(session.student_name ?? session.guest_name ?? "?").charAt(0)}
                      </span>
                      <div className="stack">
                        <span className="strong" style={{ fontSize: 13.5 }}>
                          {session.student_name ?? session.guest_name}
                        </span>
                        <span className="tiny">{formatDate(session.scheduled_at, locale, true)}</span>
                      </div>
                    </div>
                    {session.mode === "online" && session.video_link ? (
                      <a className="btn btn-outline btn-sm row gap-4" href={session.video_link} target="_blank" rel="noreferrer">
                        <IconVideo style={{ width: 14, height: 14 }} />
                        {d.sessions.modeOnline}
                      </a>
                    ) : (
                      <span className="badge badge-muted">{d.sessions.modeInPerson}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </article>

          {/* ---------------------------------------- incoming bookings -- */}
          <article className="card">
            <div className="card-header">
              <span className="strong">{d.dashboard.bookingsTitle}</span>
              {bookings.length > 0 && <span className="badge badge-warning">{bookings.length}</span>}
            </div>
            <div className="card-body stack gap-12">
              {bookings.length === 0 ? (
                <p className="meta">{d.dashboard.bookingsEmpty}</p>
              ) : (
                bookings.map((booking) => (
                  <div className="panel stack gap-6" style={{ padding: 14 }} key={booking.id}>
                    <div className="row between">
                      <span className="strong" style={{ fontSize: 13.5 }}>{booking.guest_name}</span>
                      <span className="badge badge-warning">{d.sessions.trialBadge}</span>
                    </div>
                    <span className="tiny">{formatDate(booking.scheduled_at, locale, true)}</span>
                    <span className="meta" style={{ direction: "ltr", textAlign: "start" }}>{booking.guest_phone}</span>
                    {booking.guest_note && <span className="tiny">{booking.guest_note}</span>}
                  </div>
                ))
              )}
            </div>
          </article>
        </div>

        {/* ------------------------------------------------------ quota -- */}
        <article className="card card-pad row between wrap gap-16">
          <div className="stack gap-6">
            <span className="strong">{t(d.dashboard.quotaTitle, { plan: planLabel })}</span>
            <span className="meta">
              {user.limits.max_students === null
                ? d.dashboard.quotaUnlimited
                : t(d.dashboard.quotaStudents, { used: studentCount, limit: user.limits.max_students })}
            </span>
          </div>
          <div className="row gap-12">
            {user.limits.max_students !== null && (
              <div style={{ width: 160, height: 8, background: "var(--surface)", borderRadius: 99, overflow: "hidden" }}>
                <div style={{
                  width: `${Math.min(100, (studentCount / user.limits.max_students) * 100)}%`,
                  height: "100%",
                  background: studentCount >= user.limits.max_students ? "var(--danger)" : "var(--primary)",
                }} />
              </div>
            )}
            <Link className="btn btn-outline btn-sm" href={`${base}/subscription`}>
              {d.dashboard.quotaUpgrade}
            </Link>
          </div>
        </article>
      </div>
    </>
  );
}
