import { headers } from "next/headers";
import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listSessions } from "@/lib/services/sessions";
import { listStudents } from "@/lib/services/students";
import Topbar from "@/components/dashboard/Topbar";
import SessionsClient from "@/components/dashboard/SessionsClient";

export default async function SessionsPage({
  params, searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const { locale: raw } = await params;
  const { filter = "all" } = await searchParams;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();

  const allowed = ["all", "today", "upcoming", "past"] as const;
  const safe = (allowed as readonly string[]).includes(filter) ? (filter as (typeof allowed)[number]) : "all";

  const [rows, students, headerList] = await Promise.all([
    listSessions(user.userId, user.teacherId, safe),
    listStudents(user.userId, user.teacherId),
    headers(),
  ]);

  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const origin = host ? `${proto}://${host}` : "";

  return (
    <>
      <Topbar
        title={d.sessions.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <SessionsClient d={d} locale={locale} rows={rows} students={students} filter={safe} origin={origin} />
      </div>
    </>
  );
}
