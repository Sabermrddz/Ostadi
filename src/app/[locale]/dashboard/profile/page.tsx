import { requireTeacher } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getOwnProfile } from "@/lib/services/teachers";
import { getReferenceData } from "@/lib/services/reference";
import Topbar from "@/components/dashboard/Topbar";
import ProfileClient from "@/components/dashboard/ProfileClient";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await requireTeacher();

  const [profile, ref] = await Promise.all([
    getOwnProfile(user.userId, user.teacherId),
    getReferenceData(),
  ]);

  return (
    <>
      <Topbar
        title={d.profile.title} name={user.teacherName ?? ""} plan={user.plan}
        planLabel={d.plans[user.plan]} locale={locale}
        switchLabel={d.common.languageSwitch} logoutLabel={d.nav.logout}
      />
      <div className="app-content">
        <ProfileClient
          d={d} locale={locale} profile={profile!}
          subjects={ref.subjects} levels={ref.levels} wilayas={ref.wilayas}
          canPublish={user.limits.public_profile} planLabel={d.plans[user.plan]}
        />
      </div>
    </>
  );
}
