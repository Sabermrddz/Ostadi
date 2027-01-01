import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getReferenceData } from "@/lib/services/reference";
import SignupScreen from "@/components/auth/SignupScreen";

export default async function SignupPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  if (await getCurrentUser()) redirect(`/${locale}/dashboard`);
  const ref = await getReferenceData();

  return (
    <SignupScreen
      locale={locale} d={d}
      subjects={ref.subjects} levels={ref.levels} wilayas={ref.wilayas}
    />
  );
}
