import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function SiteBrand() {
  return (
    <Link href="/" className="site-brand" aria-label="EFCC home">
      <span aria-hidden="true">EFCC<span>.</span></span>
    </Link>
  );
}

export function CreateCardLink({ children = "Create Card", className = "" }: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Link href="/editor" prefetch={false} className={`site-button site-button-lime ${className}`}>
      {children}<ArrowUpRight aria-hidden="true" size={17} />
    </Link>
  );
}
