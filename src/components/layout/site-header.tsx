"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ThemeSwitcher } from "../ui/theme-switcher";
import { CreateCardLink, SiteBrand } from "./site-brand";
import { footerLinks, mainLinks } from "./site-identity";

function SiteLinks({ links, onNavigate }: {
  links: readonly { href: string; label: string }[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return links.map(({ href, label }) => (
    <Link key={href} href={href} prefetch={false} aria-current={pathname === href ? "page" : undefined} onNavigate={onNavigate}>
      {label}
    </Link>
  ));
}

export function SiteFooterLinks() {
  return <nav aria-label="Footer navigation"><SiteLinks links={footerLinks} /></nav>;
}

export function SiteHeader() {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  return (
    <header className="site-header">
      <div className="site-container site-header-inner">
        <SiteBrand />
        <nav aria-label="Main navigation" className="site-nav site-desktop-nav"><SiteLinks links={mainLinks} /></nav>
        <div className="site-header-actions">
          <div className="site-desktop-theme"><ThemeSwitcher /></div>
          <CreateCardLink compact />
          <details className="site-mobile-menu" ref={menu}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !menu.current?.open) return;
              menu.current.open = false;
              summary.current?.focus();
            }}>
            <summary className="site-menu-button" ref={summary}>
              <Menu aria-hidden="true" size={20} />
              <span className="sr-only">Menu</span>
            </summary>
            <div className="site-mobile-panel">
              <nav aria-label="Mobile navigation" className="site-nav">
                <SiteLinks links={mainLinks} onNavigate={() => { if (menu.current) menu.current.open = false; }} />
              </nav>
              <ThemeSwitcher />
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
