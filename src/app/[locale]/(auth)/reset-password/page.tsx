import { getDictionary, type Locale } from "@/lib/i18n";
import AuthShell from "@/components/auth/AuthShell";
import ResetForm from "@/components/auth/ResetForm";

export default async function ResetPage({
  params, searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale: raw } = await params;
  const { token } = await searchParams;
  const locale = raw as Locale;
  const d = getDictionary(locale);

  return (
    <AuthShell
      locale={locale} d={d}
      title={d.auth.resetTitle} subtitle={d.auth.passwordHint}
      panelTitle={d.auth.resetTitle}
    >
      {token ? (
        <ResetForm locale={locale} d={d} token={token} />
      ) : (
        <div className="alert alert-danger">{d.auth.errorInvalidToken}</div>
      )}
    </AuthShell>
  );
}
