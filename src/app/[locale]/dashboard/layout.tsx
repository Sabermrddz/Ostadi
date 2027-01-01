import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import Sidebar, { type NavItem } from "@/components/dashboard/Sidebar";

/**
 * Protected area. An unauthenticated visitor never reaches any dashboard
 * route: the redirect happens on the server before rendering, and every API
 * route re-checks the session independently.
 */
export default async function DashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await getCurrentUser();

  if (!user) redirect(`/${locale}/login`);
  if (!user.teacherId) redirect(`/${locale}/signup`);

  const base = `/${locale}/dashboard`;
  const items: NavItem[] = [
    { href: base, label: d.dashboard.navOverview, icon: "grid" },
    { href: `${base}/students`, label: d.dashboard.navStudents, icon: "users" },
    { href: `${base}/sessions`, label: d.dashboard.navSessions, icon: "calendar" },
    { href: `${base}/payments`, label: d.dashboard.navPayments, icon: "wallet" },
    { href: `${base}/offers`, label: d.dashboard.navOffers, icon: "tag" },
    { href: `${base}/profile`, label: d.dashboard.navProfile, icon: "user" },
    { href: `${base}/subscription`, label: d.dashboard.navSubscription, icon: "crown" },
    { href: `${base}/notifications`, label: d.dashboard.navNotifications, icon: "bell" },
  ];

  return (
    <div className="app-shell">
      <Sidebar
        items={items}
        siteName={d.meta.siteName}
        locale={locale}
        adminItem={
          user.isAdmin
            ? { href: `/${locale}/admin`, label: d.dashboard.navAdmin, icon: "shield" }
            : undefined
        }
      />
      <div className="app-main">{children}</div>
    </div>
  );
}
