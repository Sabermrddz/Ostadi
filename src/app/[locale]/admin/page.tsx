import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listPendingVerifications, listReports, listTeachersForAdmin } from "@/lib/services/community";
import Topbar from "@/components/dashboard/Topbar";
import Sidebar, { type NavItem } from "@/components/dashboard/Sidebar";
import AdminClient from "@/components/dashboard/AdminClient";

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await getCurrentUser();

  if (!user) redirect(`/${locale}/login`);
  if (!user.isAdmin) redirect(`/${locale}/dashboard`);

  const [verifications, reports, teachers] = await Promise.all([
    listPendingVerifications(user.userId),
    listReports(user.userId),
    listTeachersForAdmin(user.userId, null),
  ]);

  const base = `/${locale}/dashboard`;
  const items: NavItem[] = [
    { href: base, label: d.dashboard.navOverview, icon: "grid" },
    { href: `${base}/students`, label: d.dashboard.navStudents, icon: "users" },
    { href: `${base}/sessions`, label: d.dashboard.navSessions, icon: "calendar" },
    { href: `${base}/payments`, label: d.dashboard.navPayments, icon: "wallet" },
    { href: `${base}/profile`, label: d.dashboard.navProfile, icon: "user" },
  ];

  return (
    <div className="app-shell">
      <Sidebar
        items={items} siteName={d.meta.siteName} locale={locale}
        adminItem={{ href: `/${locale}/admin`, label: d.dashboard.navAdmin, icon: "shield" }}
      />
      <div className="app-main">
        <Topbar
          title={d.admin.title} name={user.teacherName ?? d.admin.title} plan={user.plan}
          planLabel={d.dashboard.navAdmin} locale={locale}
          switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
        />
        <div className="app-content">
          <AdminClient
            d={d} locale={locale}
            verifications={verifications as any[]}
            reports={reports as any[]}
            teachers={teachers as any[]}
          />
        </div>
      </div>
    </div>
  );
}
