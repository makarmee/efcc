import type { ReactNode } from "react";

export function SiteDocument({ title, intro, children, className = "" }: {
  title: string;
  intro: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`site-document ${className}`}>
      <header className="site-page-heading">
        <div className="site-container">
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
      </header>
      <div className="site-container site-document-body">{children}</div>
    </div>
  );
}
