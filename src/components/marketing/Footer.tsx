import Link from "next/link";
import type { Dictionary } from "@/lib/i18n";

export default function Footer({ locale, d }: { locale: "ar" | "fr"; d: Dictionary }) {
  const base = `/${locale}`;
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="stack gap-12">
            <div className="brand" style={{ color: "#fff" }}>
              <span className="brand-mark">أ</span>
              <span>{d.meta.siteName}</span>
            </div>
            <p style={{ fontSize: 13.5, lineHeight: 1.75, maxWidth: 300 }}>{d.home.footerTagline}</p>
          </div>

          <div>
            <h4>{d.home.footerProduct}</h4>
            <ul className="stack gap-8">
              <li><Link href={`${base}#features`}>{d.nav.features}</Link></li>
              <li><Link href={`${base}#pricing`}>{d.nav.pricing}</Link></li>
              <li><Link href={`${base}/teachers`}>{d.nav.findTeacher}</Link></li>
              <li><Link href={`${base}#faq`}>{d.nav.faq}</Link></li>
            </ul>
          </div>

          <div>
            <h4>{d.home.footerCompany}</h4>
            <ul className="stack gap-8">
              <li><Link href={`${base}/privacy`}>{d.legal.privacyTitle}</Link></li>
              <li><Link href={`${base}/terms`}>{d.legal.termsTitle}</Link></li>
              <li><Link href={`${base}/signup`}>{d.nav.signup}</Link></li>
              <li><Link href={`${base}/login`}>{d.nav.login}</Link></li>
            </ul>
          </div>

          <div className="stack gap-12">
            <h4>{d.home.newsletterTitle}</h4>
            <form className="row gap-8" action={`${base}#`}>
              <input
                className="input"
                type="email"
                placeholder={d.home.newsletterPlaceholder}
                aria-label={d.home.newsletterPlaceholder}
                style={{ background: "rgba(255,255,255,.08)", borderColor: "rgba(255,255,255,.18)", color: "#fff" }}
              />
              <button className="btn btn-primary" type="submit">{d.home.newsletterCta}</button>
            </form>
            <p style={{ fontSize: 12.5, color: "#94a3b8" }}>{d.home.footerContact}: contact@ostadi.dz</p>
          </div>
        </div>

        <div className="footer-bottom row between wrap gap-12">
          <span>© {new Date().getFullYear()} {d.meta.siteName}. {d.home.footerRights}</span>
          <span>Alger · Sétif · Oran · Constantine — DZD</span>
        </div>
      </div>
    </footer>
  );
}
