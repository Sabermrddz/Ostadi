import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDZD, formatDate, getDictionary, t, type Locale } from "@/lib/i18n";
import { getPublicTeacher } from "@/lib/services/search";
import { getReferenceData, refLabel } from "@/lib/services/reference";
import Navbar from "@/components/marketing/Navbar";
import Footer from "@/components/marketing/Footer";
import BookingForm from "@/components/public/BookingForm";
import ReportDialog from "@/components/public/ReportDialog";
import Avatar from "@/components/ui/Avatar";
import { IconMapPin, IconShield, IconStar, IconTag, IconVideo } from "@/components/icons";

export default async function TeacherProfilePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const base = `/${locale}`;

  const [user, ref, teacher] = await Promise.all([
    getCurrentUser(),
    getReferenceData(),
    getPublicTeacher(id).catch(() => null),
  ]);

  if (!teacher) {
    return (
      <>
        <Navbar
          locale={locale} siteName={d.meta.siteName} signedIn={Boolean(user)}
          labels={{
            features: d.nav.features, pricing: d.nav.pricing, findTeacher: d.nav.findTeacher,
            faq: d.nav.faq, login: d.nav.login, signup: d.nav.signup,
            dashboard: d.nav.dashboard, switchLang: d.common.languageSwitch,
          }}
        />
        <section className="section">
          <div className="container-narrow card empty-state">
            <p className="strong">{d.teacherProfile.notFound}</p>
            <p className="meta">{d.teacherProfile.notFoundHint}</p>
            <Link className="btn btn-outline btn-sm" href={`${base}/teachers`} style={{ marginTop: 16 }}>
              {d.nav.findTeacher}
            </Link>
          </div>
        </section>
        <Footer locale={locale} d={d} />
      </>
    );
  }

  const subjectLabel = (slug: string) => refLabel(ref.subjects.find((s) => s.slug === slug), locale) || slug;
  const levelLabel = (slug: string) => refLabel(ref.levels.find((l) => l.slug === slug), locale) || slug;
  const modeLabel =
    teacher.lesson_mode === "both"
      ? d.teacherProfile.modeBoth
      : teacher.lesson_mode === "online"
        ? d.sessions.modeOnline
        : d.sessions.modeInPerson;

  return (
    <>
      <Navbar
        locale={locale} siteName={d.meta.siteName} signedIn={Boolean(user)}
        labels={{
          features: d.nav.features, pricing: d.nav.pricing, findTeacher: d.nav.findTeacher,
          faq: d.nav.faq, login: d.nav.login, signup: d.nav.signup,
          dashboard: d.nav.dashboard, switchLang: d.common.languageSwitch,
        }}
      />

      <section className="section-tight dotgrid">
        <div className="container">
          <div className="card card-pad">
            <div className="row between wrap gap-16">
              <div className="row gap-16">
                <Avatar name={teacher.full_name} src={teacher.avatar_url} colorIndex={0} style={{ width: 68, height: 68, fontSize: 24 }} />
                <div className="stack gap-8">
                  <div className="row gap-8 wrap">
                    <h1 className="page-title">{teacher.full_name}</h1>
                    <span className="badge badge-success row gap-4">
                      <IconShield style={{ width: 12, height: 12 }} />
                      {d.search.verifiedBadge}
                    </span>
                  </div>
                  <div className="row gap-12 wrap meta">
                    <span className="row gap-4"><IconMapPin style={{ width: 14, height: 14 }} />{teacher.wilaya}</span>
                    <span className="row gap-4"><IconVideo style={{ width: 14, height: 14 }} />{modeLabel}</span>
                    {Number(teacher.reviews_count) > 0 && (
                      <span className="row gap-4">
                        <IconStar style={{ width: 14, height: 14, color: "var(--warning)" }} />
                        {Number(teacher.avg_rating).toFixed(1)} ·{" "}
                        {t(d.search.reviewsCount, { count: teacher.reviews_count })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="stack gap-4" style={{ alignItems: "flex-end" }}>
                <span className="tiny">{d.teacherProfile.priceLabel}</span>
                <span className="price-value" style={{ fontSize: 26 }}>
                  {teacher.price_per_session ? formatDZD(teacher.price_per_session, locale) : "—"}
                </span>
                <ReportDialog d={d} teacherId={teacher.id} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="profile-grid">
            <div className="stack gap-20">
              <article className="card">
                <div className="card-header"><span className="strong">{d.teacherProfile.about}</span></div>
                <div className="card-body stack gap-20">
                  <p style={{ lineHeight: 1.85, color: "var(--text-secondary)" }}>{teacher.bio}</p>

                  <div className="stack gap-10">
                    <span className="label">{d.teacherProfile.subjects}</span>
                    <div className="row gap-8 wrap">
                      {teacher.subjects.map((s) => (
                        <span className="badge badge-primary" key={s}>{subjectLabel(s)}</span>
                      ))}
                    </div>
                  </div>

                  <div className="stack gap-10">
                    <span className="label">{d.teacherProfile.levels}</span>
                    <div className="row gap-8 wrap">
                      {teacher.levels.map((l) => (
                        <span className="badge badge-muted" key={l}>{levelLabel(l)}</span>
                      ))}
                    </div>
                  </div>

                  {teacher.profile_video_url && (
                    <a className="btn btn-outline btn-sm row gap-8" href={teacher.profile_video_url}
                       target="_blank" rel="noreferrer" style={{ alignSelf: "flex-start" }}>
                      <IconVideo style={{ width: 15, height: 15 }} />
                      {d.profile.videoUrl}
                    </a>
                  )}
                </div>
              </article>

              {teacher.offers.length > 0 && (
                <article className="card">
                  <div className="card-header"><span className="strong">{d.teacherProfile.offersTitle}</span></div>
                  <div className="card-body stack gap-12">
                    {teacher.offers.map((offer) => (
                      <div className="panel row between wrap gap-12" style={{ padding: 16 }} key={offer.id}>
                        <div className="row gap-12">
                          <span className="icon-circle" style={{ background: "var(--warning-tint)", color: "#b45309" }}>
                            <IconTag />
                          </span>
                          <div className="stack gap-4">
                            <span className="strong">{offer.title}</span>
                            <span className="meta">{offer.description}</span>
                          </div>
                        </div>
                        <span className="badge badge-success" style={{ fontSize: 13 }}>
                          {formatDZD(offer.discounted_price, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              <article className="card">
                <div className="card-header">
                  <span className="strong">{d.teacherProfile.reviewsTitle}</span>
                  {Number(teacher.reviews_count) > 0 && (
                    <span className="badge badge-warning row gap-4">
                      <IconStar style={{ width: 12, height: 12 }} />
                      {Number(teacher.avg_rating).toFixed(1)}
                    </span>
                  )}
                </div>
                <div className="card-body stack gap-16">
                  {teacher.reviews.length === 0 ? (
                    <p className="meta">{d.teacherProfile.noReviews}</p>
                  ) : (
                    teacher.reviews.map((review, i) => (
                      <div className="stack gap-8" key={review.id}
                           style={{ paddingBottom: 14, borderBottom: i < teacher.reviews.length - 1 ? "1px solid var(--border)" : "none" }}>
                        <div className="row between">
                          <div className="row gap-10">
                            <span className={`avatar avatar-c${i % 4}`} style={{ width: 30, height: 30, fontSize: 12 }}>
                              {(review.author_name ?? "?").charAt(0)}
                            </span>
                            <span className="strong" style={{ fontSize: 13.5 }}>
                              {review.author_name ?? d.common.student}
                            </span>
                          </div>
                          <span className="stars">
                            {Array.from({ length: review.rating }).map((_, s) => (
                              <IconStar key={s} style={{ width: 13, height: 13, display: "inline" }} />
                            ))}
                          </span>
                        </div>
                        {review.comment && <p style={{ fontSize: 13.5, lineHeight: 1.7 }}>{review.comment}</p>}
                        <span className="tiny">{formatDate(review.created_at, locale)}</span>
                      </div>
                    ))
                  )}
                </div>
              </article>
            </div>

            <aside className="card" style={{ position: "sticky", top: 90 }}>
              <div className="card-header">
                <div className="stack gap-4">
                  <span className="strong">{d.teacherProfile.bookTitle}</span>
                  <span className="meta">{d.teacherProfile.bookSubtitle}</span>
                </div>
              </div>
              <div className="card-body">
                <BookingForm
                  d={d}
                  teacherId={teacher.id}
                  available={teacher.accepts_online_booking}
                  lessonMode={teacher.lesson_mode}
                />
              </div>
            </aside>
          </div>
        </div>
      </section>

      <Footer locale={locale} d={d} />
    </>
  );
}
