import { getDictionary, type Locale } from "@/lib/i18n";
import AuthShell from "@/components/auth/AuthShell";
import ForgotForm from "@/components/auth/ForgotForm";

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  return (
    <AuthShell
      locale={locale} d={d}
      title={d.auth.forgotTitle} subtitle={d.auth.forgotSubtitle}
      panelTitle={d.auth.forgotTitle} panelBody={d.auth.forgotSubtitle}
    >
      <ForgotForm locale={locale} d={d} />
    </AuthShell>
  );
}
