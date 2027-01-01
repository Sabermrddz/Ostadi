import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDictionary, type Locale } from "@/lib/i18n";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const d = getDictionary(locale);
  if (await getCurrentUser()) redirect(`/${locale}/dashboard`);

  return (
    <AuthShell
      locale={locale} d={d}
      title={d.auth.loginTitle} subtitle={d.auth.loginSubtitle}
      panelTitle={d.auth.loginPanelTitle} panelBody={d.auth.loginPanelBody}
    >
      <LoginForm locale={locale} d={d} />
    </AuthShell>
  );
}
