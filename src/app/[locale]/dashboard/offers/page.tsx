import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listOffers } from "@/lib/services/offers";
import Topbar from "@/components/dashboard/Topbar";
import OffersClient from "@/components/dashboard/OffersClient";

export default async function OffersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();
  const rows = await listOffers(user.userId, user.teacherId);

  return (
    <>
      <Topbar
        title={d.offers.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <OffersClient d={d} locale={locale} rows={rows} />
      </div>
    </>
  );
}
