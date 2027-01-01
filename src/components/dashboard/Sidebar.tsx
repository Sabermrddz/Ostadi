"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBell, IconCalendar, IconCrown, IconGrid, IconShield, IconTag, IconUser, IconUsers, IconWallet,
} from "@/components/icons";

export interface NavItem { href: string; label: string; icon: string }

const ICONS: Record<string, (p: { className?: string }) => React.ReactElement> = {
  grid: IconGrid, users: IconUsers, calendar: IconCalendar, wallet: IconWallet,
  tag: IconTag, user: IconUser, crown: IconCrown, bell: IconBell, shield: IconShield,
};

export default function Sidebar({
  items, siteName, locale, adminItem,
}: {
  items: NavItem[];
  siteName: string;
  locale: "ar" | "fr";
  adminItem?: NavItem;
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === `/${locale}/dashboard` ? pathname === href : pathname.startsWith(href);

  const render = (item: NavItem) => {
    const Icon = ICONS[item.icon] ?? IconGrid;
    return (
      <Link key={item.href} href={item.href}
            className={`side-link${isActive(item.href) ? " side-link-active" : ""}`}>
        <Icon />
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <>
      <aside className="sidebar">
        <Link href={`/${locale}`} className="brand" style={{ padding: "6px 10px 18px" }}>
          <span className="brand-mark">أ</span>
          <span>{siteName}</span>
        </Link>
        {items.map(render)}
        {adminItem && (
          <>
            <span className="side-section">Admin</span>
            {render(adminItem)}
          </>
        )}
      </aside>

      <nav className="mobile-nav">
        {items.map(render)}
        {adminItem && render(adminItem)}
      </nav>
    </>
  );
}
