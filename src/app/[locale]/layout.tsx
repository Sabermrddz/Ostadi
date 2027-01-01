import type { ReactNode } from "react";
import { Cairo } from "next/font/google";
import { notFound } from "next/navigation";
import { getDictionary, isLocale, localeMeta, type Locale } from "@/lib/i18n";
import "../globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-sans",
});

export async function generateStaticParams() {
  return [{ locale: "ar" }, { locale: "fr" }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const d = getDictionary(locale);
  return {
    title: { default: `${d.meta.siteName} — ${d.meta.tagline}`, template: `%s · ${d.meta.siteName}` },
    description: d.meta.description,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const meta = localeMeta[locale as Locale];

  return (
    <html lang={meta.htmlLang} dir={meta.dir} className={cairo.variable}>
      <body>{children}</body>
    </html>
  );
}
