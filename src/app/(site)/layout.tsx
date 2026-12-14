import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { SiteBrand } from "../../components/layout/site-brand";
import { SiteFooterLinks, SiteHeader } from "../../components/layout/site-header";
import { developerProfile, unofficialProject } from "../../components/layout/site-identity";
import "./site.css";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell">
      <a className="site-skip" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>{children}</main>
      <footer className="site-footer">
        <div className="site-container site-footer-inner">
          <div className="site-footer-brand">
            <SiteBrand />
            <p>eFootball Card Creator</p>
          </div>
          <SiteFooterLinks />
          <a href={developerProfile} className="site-credit"><ExternalLink aria-hidden="true" size={18} /> Mahdi on GitHub</a>
          <p className="site-footer-note">{unofficialProject}</p>
        </div>
      </footer>
    </div>
  );
}
