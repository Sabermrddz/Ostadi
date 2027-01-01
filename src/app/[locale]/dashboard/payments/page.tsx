import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listPayments, paymentTotals } from "@/lib/services/payments";
import { listStudents } from "@/lib/services/students";
import Topbar from "@/components/dashboard/Topbar";
import PaymentsClient from "@/components/dashboard/PaymentsClient";

export default async function PaymentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();

  const [rows, students, totals] = await Promise.all([
    listPayments(user.userId, user.teacherId),
    listStudents(user.userId, user.teacherId),
    paymentTotals(user.userId, user.teacherId),
  ]);

  return (
    <>
      <Topbar
        title={d.payments.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <PaymentsClient d={d} locale={locale} rows={rows} students={students} totals={totals} />
      </div>
    </>
  );
}
