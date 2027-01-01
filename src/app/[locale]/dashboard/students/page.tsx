import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listStudents } from "@/lib/services/students";
import { getReferenceData } from "@/lib/services/reference";
import Topbar from "@/components/dashboard/Topbar";
import StudentsClient from "@/components/dashboard/StudentsClient";

export default async function StudentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();

  const [rows, ref] = await Promise.all([
    listStudents(user.userId, user.teacherId),
    getReferenceData(),
  ]);

  const quotaReached =
    user.limits.max_students !== null && rows.length >= user.limits.max_students;

  return (
    <>
      <Topbar
        title={d.students.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <StudentsClient
          d={d} locale={locale} rows={rows}
          subjects={ref.subjects} levels={ref.levels} quotaReached={quotaReached}
        />
      </div>
    </>
  );
}
