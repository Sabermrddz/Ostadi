import Link from "next/link";
import { getDictionary, defaultLocale } from "@/lib/i18n";

export default function NotFound() {
  const d = getDictionary(defaultLocale);
  return (
    <main className="section dotgrid" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <div className="container-narrow card card-pad stack gap-12 text-center" style={{ maxWidth: 460 }}>
        <span className="display" style={{ fontSize: 48 }}>404</span>
        <span className="strong">{d.errors.notFound}</span>
        <span className="meta">{d.errors.notFoundBody}</span>
        <Link className="btn btn-primary" href={`/${defaultLocale}`}>{d.errors.backHome}</Link>
      </div>
    </main>
  );
}
