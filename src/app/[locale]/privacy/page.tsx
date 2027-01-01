import { getCurrentUser } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import { legalContent } from "@/lib/legal";
import LegalPage from "@/components/marketing/LegalPage";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  const user = await getCurrentUser();
  return (
    <LegalPage
      locale={locale} d={d} title={d.legal.privacyTitle}
      sections={legalContent.privacy[locale]} signedIn={Boolean(user)}
    />
  );
}
