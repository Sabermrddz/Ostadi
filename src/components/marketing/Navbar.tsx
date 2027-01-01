"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconGlobe } from "@/components/icons";

export interface NavProps {
  locale: "ar" | "fr";
  siteName: string;
  labels: {
    features: string;
    pricing: string;
    findTeacher: string;
    faq: string;
    login: string;
    signup: string;
    dashboard: string;
    switchLang: string;
  };
  signedIn: boolean;
}

export default function Navbar({ locale, siteName, labels, signedIn }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const other = locale === "ar" ? "fr" : "ar";
  const swapped = pathname.replace(/^\/(ar|fr)/, `/${other}`);
  const base = `/${locale}`;

  return (
    <header className={`navbar${scrolled ? " navbar-scrolled" : ""}`}>
      <div className="container row between gap-16">
        <Link href={base} className="brand">
          <span className="brand-mark">أ</span>
          <span>{siteName}</span>
        </Link>

        <nav className="nav-links">
          <Link className="nav-link" href={`${base}#features`}>{labels.features}</Link>
          <Link className="nav-link" href={`${base}/teachers`}>{labels.findTeacher}</Link>
          <Link className="nav-link" href={`${base}#pricing`}>{labels.pricing}</Link>
          <Link className="nav-link" href={`${base}#faq`}>{labels.faq}</Link>
        </nav>

        <div className="row gap-8">
          <Link className="nav-link row gap-4" href={swapped} aria-label={labels.switchLang}>
            <IconGlobe className="chev" style={{ width: 16, height: 16 }} />
            {labels.switchLang}
          </Link>
          {signedIn ? (
            <Link className="btn btn-primary btn-sm" href={`${base}/dashboard`}>{labels.dashboard}</Link>
          ) : (
            <>
              <Link className="nav-link" href={`${base}/login`}>{labels.login}</Link>
              <Link className="btn btn-primary btn-sm" href={`${base}/signup`}>{labels.signup}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
