import { formatDate, type Dictionary, type Locale } from "@/lib/i18n";
import type { LegalSection } from "@/lib/legal";
import { LAST_UPDATED } from "@/lib/legal";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function LegalPage({
  locale, d, title, sections, signedIn,
}: {
  locale: Locale;
  d: Dictionary;
  title: string;
  sections: LegalSection[];
  signedIn: boolean;
}) {
  return (
    <>
      <Navbar
        locale={locale} siteName={d.meta.siteName} signedIn={signedIn}
        labels={{
          features: d.nav.features, pricing: d.nav.pricing, findTeacher: d.nav.findTeacher,
          faq: d.nav.faq, login: d.nav.login, signup: d.nav.signup,
          dashboard: d.nav.dashboard, switchLang: d.common.languageSwitch,
        }}
      />
      <section className="section-tight dotgrid">
        <div className="container-narrow stack gap-8">
          <h1 className="display" style={{ fontSize: "clamp(24px, 3vw, 32px)" }}>{title}</h1>
          <span className="meta">{d.legal.lastUpdated}: {formatDate(LAST_UPDATED, locale)}</span>
        </div>
      </section>
      <section className="section-tight">
        <div className="container-narrow">
          <article className="card card-pad prose">
            {sections.map((section) => (
              <div key={section.heading}>
                <h2>{section.heading}</h2>
                {section.paragraphs.map((p) => <p key={p}>{p}</p>)}
                {section.bullets && (
                  <ul>{section.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
                )}
              </div>
            ))}
          </article>
        </div>
      </section>
      <Footer locale={locale} d={d} />
    </>
  );
}
