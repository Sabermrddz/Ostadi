import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { formatDZD, getDictionary, t, type Locale } from "@/lib/i18n";
import { searchSchema } from "@/lib/validation";
import { searchTeachers } from "@/lib/services/search";
import { getReferenceData, refLabel } from "@/lib/services/reference";
import Navbar from "@/components/marketing/Navbar";
import Footer from "@/components/marketing/Footer";
import Avatar from "@/components/ui/Avatar";
import { IconMapPin, IconSearch, IconStar, IconVideo } from "@/components/icons";

export default async function TeachersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: raw } = await params;
  const sp = await searchParams;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const base = `/${locale}`;

  const flat = Object.fromEntries(
    Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const cleaned = Object.fromEntries(Object.entries(flat).filter(([, v]) => v !== "" && v !== undefined));
  const parsed = searchSchema.safeParse(cleaned);
  const query = parsed.success ? parsed.data : searchSchema.parse({});

  const [user, ref, results] = await Promise.all([
    getCurrentUser(),
    getReferenceData(),
    searchTeachers(query),
  ]);

  const subjectLabel = (slug: string) =>
    refLabel(ref.subjects.find((s) => s.slug === slug), locale) || slug;
  const levelLabel = (slug: string) =>
    refLabel(ref.levels.find((l) => l.slug === slug), locale) || slug;

  const totalPages = Math.max(1, Math.ceil(results.total / results.perPage));
  const pageHref = (page: number) => {
    const usp = new URLSearchParams(cleaned as Record<string, string>);
    usp.set("page", String(page));
    return `${base}/teachers?${usp.toString()}`;
  };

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
        <div className="container stack gap-24">
          <div className="stack gap-8">
            <span className="eyebrow">{d.nav.findTeacher}</span>
            <h1 className="display" style={{ fontSize: "clamp(24px, 3.2vw, 34px)" }}>{d.search.title}</h1>
            <p className="lead">{d.search.subtitle}</p>
          </div>

          <form className="card card-pad" method="get">
            <div className="filters-bar">
              <div className="field">
                <label className="label" htmlFor="q">{d.search.keyword}</label>
                <div className="input-icon">
                  <IconSearch />
                  <input id="q" name="q" className="input" defaultValue={query.q ?? ""}
                         placeholder={d.search.keywordPlaceholder} />
                </div>
              </div>

              <div className="field">
                <label className="label" htmlFor="subject">{d.common.subject}</label>
                <select id="subject" name="subject" className="select" defaultValue={query.subject ?? ""}>
                  <option value="">{d.search.anySubject}</option>
                  {ref.subjects.map((s) => (
                    <option key={s.slug} value={s.slug}>{refLabel(s, locale)}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="level">{d.common.level}</label>
                <select id="level" name="level" className="select" defaultValue={query.level ?? ""}>
                  <option value="">{d.search.anyLevel}</option>
                  {ref.levels.map((l) => (
                    <option key={l.slug} value={l.slug}>{refLabel(l, locale)}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="wilaya">{d.common.wilaya}</label>
                <select id="wilaya" name="wilaya" className="select" defaultValue={query.wilaya ?? ""}>
                  <option value="">{d.search.anyWilaya}</option>
                  {ref.wilayas.map((w) => (
                    <option key={w.code} value={w.name_ar}>{refLabel(w, locale)}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="mode">{d.sessions.mode}</label>
                <select id="mode" name="mode" className="select" defaultValue={query.mode ?? ""}>
                  <option value="">{d.search.anyMode}</option>
                  <option value="in_person">{d.search.modeInPerson}</option>
                  <option value="online">{d.search.modeOnline}</option>
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="sort">{d.search.sortBy}</label>
                <select id="sort" name="sort" className="select" defaultValue={query.sort}>
                  <option value="rating">{d.search.sortRating}</option>
                  <option value="price_asc">{d.search.sortPriceAsc}</option>
                  <option value="price_desc">{d.search.sortPriceDesc}</option>
                  <option value="newest">{d.search.sortNewest}</option>
                </select>
              </div>

              <div className="field">
                <label className="label" htmlFor="price_min">{d.search.priceMin}</label>
                <input id="price_min" name="price_min" type="number" min={0} step={100}
                       className="input" defaultValue={query.price_min ?? ""} placeholder="0" />
              </div>

              <div className="field">
                <label className="label" htmlFor="price_max">{d.search.priceMax}</label>
                <input id="price_max" name="price_max" type="number" min={0} step={100}
                       className="input" defaultValue={query.price_max ?? ""} placeholder="3000" />
              </div>

              <div className="row gap-8" style={{ gridColumn: "span 2" }}>
                <button className="btn btn-primary grow" type="submit">{d.search.applyFilters}</button>
                <Link className="btn btn-outline" href={`${base}/teachers`}>{d.common.reset}</Link>
              </div>
            </div>
          </form>
        </div>
      </section>

      <section className="section-tight">
        <div className="container stack gap-24">
          <div className="row between wrap gap-12">
            <span className="strong">{t(d.search.resultsCount, { count: results.total })}</span>
            <span className="badge badge-success">{d.search.verifiedBadge}</span>
          </div>

          {results.items.length === 0 ? (
            <div className="card empty-state">
              <span className="icon-circle"><IconSearch /></span>
              <p className="strong">{d.search.noResults}</p>
              <p className="meta">{d.search.noResultsHint}</p>
            </div>
          ) : (
            <div className="result-grid">
              {results.items.map((teacher, i) => (
                <article className="card teacher-card" key={teacher.id}>
                  <div className="row gap-12">
                    <Avatar name={teacher.full_name} src={teacher.avatar_url} colorIndex={i} />
                    <div className="stack" style={{ minWidth: 0 }}>
                      <span className="strong" style={{ fontSize: 15 }}>{teacher.full_name}</span>
                      <span className="meta row gap-4">
                        <IconMapPin style={{ width: 13, height: 13 }} />
                        {teacher.wilaya}
                      </span>
                    </div>
                  </div>

                  <div className="row gap-8 wrap">
                    {teacher.subjects.slice(0, 3).map((s) => (
                      <span className="badge badge-primary" key={s}>{subjectLabel(s)}</span>
                    ))}
                    {teacher.lesson_mode !== "in_person" && (
                      <span className="badge badge-muted row gap-4">
                        <IconVideo style={{ width: 12, height: 12 }} />
                        {d.search.modeOnline}
                      </span>
                    )}
                  </div>

                  <p className="meta" style={{ minHeight: 34, lineHeight: 1.6 }}>
                    {(teacher.bio ?? "").slice(0, 88)}…
                  </p>

                  <div className="row gap-8 wrap">
                    {teacher.levels.slice(0, 2).map((l) => (
                      <span className="badge badge-muted" key={l}>{levelLabel(l)}</span>
                    ))}
                  </div>

                  <div className="row between" style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                    <div className="stack gap-4">
                      <span className="strong" style={{ fontSize: 15 }}>
                        {teacher.price_per_session ? formatDZD(teacher.price_per_session, locale) : "—"}
                      </span>
                      <span className="tiny">{d.common.perSession}</span>
                    </div>
                    <div className="stack gap-4" style={{ alignItems: "flex-end" }}>
                      {Number(teacher.reviews_count) > 0 ? (
                        <span className="row gap-4 strong" style={{ fontSize: 13 }}>
                          <IconStar style={{ width: 14, height: 14, color: "var(--warning)" }} />
                          {Number(teacher.avg_rating).toFixed(1)}
                          <span className="tiny">
                            ({t(d.search.reviewsCount, { count: teacher.reviews_count })})
                          </span>
                        </span>
                      ) : (
                        <span className="tiny">{d.search.noReviews}</span>
                      )}
                      <Link className="btn btn-outline btn-sm" href={`${base}/teachers/${teacher.id}`}>
                        {d.search.viewProfile}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="row center gap-8 wrap">
              {Array.from({ length: Math.min(totalPages, 9) }).map((_, i) => {
                const page = i + 1;
                return (
                  <Link
                    key={page}
                    href={pageHref(page)}
                    className={`btn btn-sm ${page === results.page ? "btn-primary" : "btn-outline"}`}
                  >
                    {page}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Footer locale={locale} d={d} />
    </>
  );
}
