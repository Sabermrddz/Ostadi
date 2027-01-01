import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, t, type Locale } from "@/lib/i18n";
import { getMarketplaceStats } from "@/lib/services/search";
import { PLAN_PRICES_DZD } from "@/lib/payments/gateway";
import Navbar from "@/components/marketing/Navbar";
import Footer from "@/components/marketing/Footer";
import CookieBanner from "@/components/marketing/CookieBanner";
import Faq from "@/components/marketing/Faq";
import {
  IconCalendar, IconCheck, IconGrid, IconShield, IconStar, IconTrend,
  IconUsers, IconVideo, IconWallet, IconX,
} from "@/components/icons";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const [user, stats] = await Promise.all([getCurrentUser(), getMarketplaceStats()]);
  const base = `/${locale}`;

  const features = [
    { icon: <IconGrid />, title: d.home.f1Title, body: d.home.f1Body },
    { icon: <IconUsers />, title: d.home.f2Title, body: d.home.f2Body },
    { icon: <IconCalendar />, title: d.home.f3Title, body: d.home.f3Body },
    { icon: <IconWallet />, title: d.home.f4Title, body: d.home.f4Body },
    { icon: <IconVideo />, title: d.home.f5Title, body: d.home.f5Body, pro: true },
    { icon: <IconTrend />, title: d.home.f6Title, body: d.home.f6Body, pro: true },
  ];

  const plans = [
    {
      key: "free" as const,
      name: d.plans.free,
      desc: d.plans.freeDesc,
      price: PLAN_PRICES_DZD.free,
      cta: d.home.pricingCtaFree,
      features: [
        { label: d.plans.featStudents5, ok: true },
        { label: d.plans.featBasicManagement, ok: true },
        { label: t(d.plans.featOffersLimit, { count: 1 }), ok: true },
        { label: d.plans.featPublicProfile, ok: false },
        { label: d.plans.featOnlineBooking, ok: false },
      ],
    },
    {
      key: "basic" as const,
      name: d.plans.basic,
      desc: d.plans.basicDesc,
      price: PLAN_PRICES_DZD.basic,
      cta: d.home.pricingCta,
      featured: true,
      features: [
        { label: d.plans.featStudentsUnlimited, ok: true },
        { label: d.plans.featBasicManagement, ok: true },
        { label: d.plans.featReminders, ok: true },
        { label: d.plans.featPublicProfile, ok: true },
        { label: d.plans.featOnlineBooking, ok: false },
      ],
    },
    {
      key: "pro" as const,
      name: d.plans.pro,
      desc: d.plans.proDesc,
      price: PLAN_PRICES_DZD.pro,
      cta: d.home.pricingCta,
      features: [
        { label: d.plans.featStudentsUnlimited, ok: true },
        { label: d.plans.featReminders, ok: true },
        { label: d.plans.featPublicProfile, ok: true },
        { label: d.plans.featOnlineBooking, ok: true },
        { label: d.plans.featPrioritySupport, ok: true },
      ],
    },
  ];

  const testimonials = [
    { quote: d.testimonials.t1, name: d.testimonials.t1Name, role: d.testimonials.t1Role },
    { quote: d.testimonials.t2, name: d.testimonials.t2Name, role: d.testimonials.t2Role },
    { quote: d.testimonials.t3, name: d.testimonials.t3Name, role: d.testimonials.t3Role },
  ];

  const faqItems = [
    { q: d.faq.q1, a: d.faq.a1 },
    { q: d.faq.q2, a: d.faq.a2 },
    { q: d.faq.q3, a: d.faq.a3 },
    { q: d.faq.q4, a: d.faq.a4 },
    { q: d.faq.q5, a: d.faq.a5 },
    { q: d.faq.q6, a: d.faq.a6 },
  ];

  return (
    <>
      <Navbar
        locale={locale}
        siteName={d.meta.siteName}
        signedIn={Boolean(user)}
        labels={{
          features: d.nav.features,
          pricing: d.nav.pricing,
          findTeacher: d.nav.findTeacher,
          faq: d.nav.faq,
          login: d.nav.login,
          signup: d.nav.signup,
          dashboard: d.nav.dashboard,
          switchLang: d.common.languageSwitch,
        }}
      />

      {/* ---------------------------------------------------------- hero -- */}
      <section className="hero dotgrid">
        <div className="container">
          <div className="hero-grid">
            <div className="stack gap-24">
              <span className="eyebrow">{d.home.heroEyebrow}</span>
              <h1 className="display">
                {d.home.heroTitle} <span className="highlight">{d.home.heroHighlight}</span>
              </h1>
              <p className="lead" style={{ maxWidth: 520 }}>{d.home.heroSubtitle}</p>
              <div className="row gap-12 wrap">
                <Link className="btn btn-primary btn-lg btn-arrow" href={`${base}/signup`}>
                  {d.home.heroCtaPrimary}
                </Link>
                <Link className="btn btn-outline btn-lg" href={`${base}/teachers`}>
                  {d.home.heroCtaSecondary}
                </Link>
              </div>
              <div className="proof-pills">
                <span className="proof-pill" style={{ background: "var(--primary-tint)", color: "var(--primary)" }}>
                  {stats.teachers}+ {d.home.pillTeachers}
                </span>
                <span className="proof-pill" style={{ background: "var(--success-tint)", color: "var(--success)" }}>
                  {stats.wilayas} {d.home.pillWilayas}
                </span>
                <span className="proof-pill" style={{ background: "var(--warning-tint)", color: "#b45309" }}>
                  {d.home.pillFree}
                </span>
              </div>
            </div>

            {/* dashboard preview, built from the same design tokens */}
            <div className="card card-lg" style={{ padding: 18, boxShadow: "var(--shadow-raised)" }}>
              <div className="row between" style={{ marginBottom: 14 }}>
                <span className="strong">{d.dashboard.title}</span>
                <span className="badge badge-success">{d.plans.pro}</span>
              </div>
              <div className="stack gap-12">
                <div className="row gap-12">
                  <div className="card grow" style={{ padding: 14 }}>
                    <div className="kpi-label">{d.dashboard.kpiActiveStudents}</div>
                    <div className="kpi-value" style={{ fontSize: 21 }}>18</div>
                  </div>
                  <div className="card grow" style={{ padding: 14 }}>
                    <div className="kpi-label">{d.dashboard.kpiMonthRevenue}</div>
                    <div className="kpi-value" style={{ fontSize: 21, color: "var(--success)" }}>54 000 {d.common.dinar}</div>
                  </div>
                </div>
                <div className="card" style={{ padding: 14 }}>
                  <div className="kpi-label" style={{ marginBottom: 10 }}>{d.dashboard.chartTitle}</div>
                  <svg viewBox="0 0 300 80" className="chart-svg" style={{ height: 80 }}>
                    <defs>
                      <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d="M0 62 L50 54 L100 58 L150 38 L200 30 L250 20 L300 12 L300 80 L0 80 Z" fill="url(#heroFill)" />
                    <path d="M0 62 L50 54 L100 58 L150 38 L200 30 L250 20 L300 12" fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="row between" style={{ padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 12 }}>
                  <div className="row gap-8">
                    <span className="avatar avatar-c2" style={{ width: 30, height: 30, fontSize: 12 }}>ن</span>
                    <span style={{ fontSize: 13 }}>{d.common.student}</span>
                  </div>
                  <span className="badge badge-success">{d.payments.statusPaid}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ features -- */}
      <section className="section" id="features">
        <div className="container stack gap-32">
          <div className="stack gap-12 text-center" style={{ alignItems: "center" }}>
            <span className="eyebrow">{d.home.featuresEyebrow}</span>
            <h2 className="display" style={{ fontSize: "clamp(24px, 3vw, 32px)" }}>{d.home.featuresTitle}</h2>
            <p className="lead" style={{ maxWidth: 560 }}>{d.home.featuresSubtitle}</p>
          </div>

          <div className="feature-grid">
            {features.map((f) => (
              <article className="card feature-card" key={f.title}>
                {f.pro && <span className="badge badge-violet feature-tag">{d.plans.pro}</span>}
                <span className="icon-circle">{f.icon}</span>
                <h3>{f.title}</h3>
                <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.7 }}>{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- steps -- */}
      <section className="section-tight" style={{ background: "var(--surface)" }}>
        <div className="container stack gap-32">
          <div className="stack gap-12" style={{ alignItems: "center", textAlign: "center" }}>
            <span className="eyebrow">{d.home.howEyebrow}</span>
            <h2 className="section-header" style={{ fontSize: 26 }}>{d.home.howTitle}</h2>
          </div>
          <div className="feature-grid">
            {[
              { n: 1, title: d.home.how1Title, body: d.home.how1Body },
              { n: 2, title: d.home.how2Title, body: d.home.how2Body },
              { n: 3, title: d.home.how3Title, body: d.home.how3Body },
            ].map((s) => (
              <article className="card feature-card" key={s.n}>
                <span className="icon-circle" style={{ fontWeight: 700 }}>{s.n}</span>
                <h3>{s.title}</h3>
                <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.7 }}>{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- trust -- */}
      <section className="section">
        <div className="container">
          <div className="card card-lg" style={{ padding: 34 }}>
            <div className="hero-grid" style={{ gap: 34 }}>
              <div className="stack gap-16">
                <span className="eyebrow">{d.home.trustEyebrow}</span>
                <h2 className="section-header" style={{ fontSize: 24 }}>{d.home.trustTitle}</h2>
                <span className="icon-circle" style={{ background: "var(--success-tint)", color: "var(--success)" }}>
                  <IconShield />
                </span>
              </div>
              <ul className="stack gap-12">
                {[d.home.trust1, d.home.trust2, d.home.trust3, d.home.trust4].map((line) => (
                  <li className="row gap-12" key={line} style={{ alignItems: "flex-start" }}>
                    <span className="check"><IconCheck /></span>
                    <span style={{ fontSize: 14, lineHeight: 1.7 }}>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- pricing -- */}
      <section className="section" id="pricing" style={{ background: "var(--surface)" }}>
        <div className="container stack gap-32">
          <div className="stack gap-12 text-center" style={{ alignItems: "center" }}>
            <span className="eyebrow">{d.home.pricingEyebrow}</span>
            <h2 className="display" style={{ fontSize: "clamp(24px, 3vw, 32px)" }}>{d.home.pricingTitle}</h2>
            <p className="lead">{d.home.pricingSubtitle}</p>
          </div>

          <div className="pricing-grid">
            {plans.map((p) => (
              <article
                className={`card card-lg price-card${p.featured ? " price-card-featured" : ""}`}
                key={p.key}
              >
                {p.featured && <span className="badge badge-primary price-ribbon">{d.home.pricingPopular}</span>}
                <div className="stack gap-8">
                  <div className="row between">
                    <h3 className="section-header">{p.name}</h3>
                    {p.key === "pro" && <span className="badge badge-violet">{d.plans.pro}</span>}
                  </div>
                  <p className="meta">{p.desc}</p>
                </div>
                <div className="row gap-8" style={{ alignItems: "baseline" }}>
                  <span className="price-value">{p.price.toLocaleString(locale === "ar" ? "ar-DZ" : "fr-DZ")}</span>
                  <span className="meta">{d.common.dinar} {d.plans.perYear}</span>
                </div>
                <ul className="price-list">
                  {p.features.map((f) => (
                    <li key={f.label}>
                      {f.ok ? <span className="check"><IconCheck /></span> : <span className="dash"><IconX style={{ width: 13, height: 13 }} /></span>}
                      <span style={{ color: f.ok ? "var(--text-primary)" : "var(--text-muted)" }}>{f.label}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  className={`btn btn-block ${p.featured ? "btn-primary" : "btn-outline"}`}
                  href={`${base}/signup?plan=${p.key}`}
                >
                  {p.cta}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------- testimonials -- */}
      <section className="section">
        <div className="container stack gap-32">
          <div className="stack gap-12" style={{ alignItems: "center", textAlign: "center" }}>
            <span className="eyebrow">{d.home.testimonialsEyebrow}</span>
            <h2 className="section-header" style={{ fontSize: 26 }}>{d.home.testimonialsTitle}</h2>
          </div>
          <div className="testimonial-row">
            {testimonials.map((tm, i) => (
              <article className="card card-pad stack gap-12" key={tm.name}>
                <span className="stars" aria-label="5/5">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <IconStar key={s} style={{ width: 14, height: 14, display: "inline" }} />
                  ))}
                </span>
                <p style={{ fontSize: 14.5, lineHeight: 1.7 }}>“{tm.quote}”</p>
                <div className="row gap-12">
                  <span className={`avatar avatar-c${i % 4}`}>{tm.name.charAt(0)}</span>
                  <div className="stack">
                    <span className="strong" style={{ fontSize: 13.5 }}>{tm.name}</span>
                    <span className="meta">{tm.role}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ faq - */}
      <section className="section-tight" id="faq">
        <div className="container-narrow stack gap-24">
          <div className="stack gap-12" style={{ alignItems: "center", textAlign: "center" }}>
            <span className="eyebrow">{d.home.faqEyebrow}</span>
            <h2 className="section-header" style={{ fontSize: 26 }}>{d.home.faqTitle}</h2>
          </div>
          <Faq items={faqItems} />
        </div>
      </section>

      {/* ------------------------------------------------------------ cta - */}
      <section className="section-tight">
        <div className="container">
          <div className="card card-lg dotgrid" style={{ padding: 44, textAlign: "center" }}>
            <div className="stack gap-16" style={{ alignItems: "center" }}>
              <h2 className="display" style={{ fontSize: "clamp(22px, 3vw, 30px)" }}>{d.home.ctaTitle}</h2>
              <p className="lead" style={{ maxWidth: 480 }}>{d.home.ctaBody}</p>
              <Link className="btn btn-primary btn-lg btn-arrow" href={`${base}/signup`}>
                {d.home.heroCtaPrimary}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer locale={locale} d={d} />
      <CookieBanner text={d.home.cookieText} accept={d.home.cookieAccept} />
    </>
  );
}
