import Link from "next/link";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getSessionForReview } from "@/lib/services/sessions";
import ReviewForm from "@/components/public/ReviewForm";

/**
 * One-time review link handed to the guardian after a session.
 * Three independent guards: the token must match, the session must be
 * completed, and a unique index allows exactly one review per session.
 */
export default async function ReviewPage({
  params, searchParams,
}: {
  params: Promise<{ locale: string; sessionId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale: raw, sessionId } = await params;
  const { token } = await searchParams;
  const locale = raw as Locale;
  const d = getDictionary(locale);

  const session = token ? await getSessionForReview(sessionId, token).catch(() => null) : null;

  let body: React.ReactNode;
  if (!session) body = <div className="alert alert-danger">{d.review.invalid}</div>;
  else if (session.already) body = <div className="alert alert-warning">{d.review.alreadyReviewed}</div>;
  else if (session.status !== "completed") body = <div className="alert alert-warning">{d.review.notCompleted}</div>;
  else body = <ReviewForm d={d} sessionId={sessionId} token={token!} teacherName={session.teacher_name} />;

  return (
    <main className="section dotgrid" style={{ minHeight: "100vh" }}>
      <div className="container-narrow stack gap-24" style={{ maxWidth: 560 }}>
        <Link href={`/${locale}`} className="brand" style={{ justifyContent: "center" }}>
          <span className="brand-mark">أ</span>
          <span>{d.meta.siteName}</span>
        </Link>
        <div className="card card-pad stack gap-16">
          <div className="stack gap-4">
            <h1 className="page-title" style={{ fontSize: 21 }}>{d.review.title}</h1>
            <span className="meta">{d.review.subtitle}</span>
          </div>
          {body}
        </div>
      </div>
    </main>
  );
}
