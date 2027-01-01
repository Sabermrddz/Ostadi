import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getSubscription, getSubscriptionHistory } from "@/lib/services/community";
import Topbar from "@/components/dashboard/Topbar";
import SubscriptionClient from "@/components/dashboard/SubscriptionClient";

export default async function SubscriptionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();

  const [sub, history] = await Promise.all([
    getSubscription(user.userId, user.teacherId),
    getSubscriptionHistory(user.userId, user.teacherId),
  ]);

  return (
    <>
      <Topbar
        title={d.subscription.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <SubscriptionClient
          d={d} locale={locale}
          plan={sub!.plan} status={sub!.status}
          startsAt={sub!.starts_at} endsAt={sub!.ends_at}
          limits={user.limits}
          history={history as any}
        />
      </div>
    </>
  );
}
