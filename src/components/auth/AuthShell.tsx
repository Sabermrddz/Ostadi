import Link from "next/link";
import type { ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";

interface Props {
  locale: "ar" | "fr";
  d: Dictionary;
  title: string;
  subtitle: string;
  panelTitle: string;
  panelBody?: string;
  steps?: { label: string; state: "done" | "active" | "todo" }[];
  children: ReactNode;
}

/** Split-screen auth layout: white form card + solid primary panel with dot grid. */
export default function AuthShell({
  locale, d, title, subtitle, panelTitle, panelBody, steps, children,
}: Props) {
  return (
    <div className="auth-split">
      <div className="auth-side">
        <div className="auth-card stack gap-24">
          <Link href={`/${locale}`} className="brand">
            <span className="brand-mark">أ</span>
            <span>{d.meta.siteName}</span>
          </Link>

          <div className="card card-pad stack gap-20">
            <div className="stack gap-6">
              <h1 className="page-title" style={{ fontSize: 22 }}>{title}</h1>
              <p className="meta">{subtitle}</p>
            </div>
            {children}
          </div>

          <Link href={`/${locale}`} className="meta text-center">← {d.errors.backHome}</Link>
        </div>
      </div>

      <aside className="auth-panel dotgrid-on-primary">
        <div className="brand" style={{ color: "#fff" }}>
          <span className="brand-mark" style={{ background: "rgba(255,255,255,.18)" }}>أ</span>
          <span>{d.meta.siteName}</span>
        </div>
        <div className="stack gap-12">
          <h2>{panelTitle}</h2>
          {panelBody && <p style={{ opacity: 0.85, lineHeight: 1.7, maxWidth: 340 }}>{panelBody}</p>}
        </div>
        {steps && (
          <div className="steps">
            {steps.map((s, i) => (
              <div key={s.label} className={`step${s.state === "active" ? " step-active" : s.state === "done" ? " step-done" : ""}`}>
                <span className="step-dot">{s.state === "done" ? "✓" : i + 1}</span>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
