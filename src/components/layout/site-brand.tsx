import { Plus, WandSparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function SiteBrand() {
  return (
    <Link href="/" className="site-brand" aria-label="EFCC home">
      <span aria-hidden="true">EFCC<span className="text-primary">.</span></span>
    </Link>
  );
}

export function CreateCardLink({ children = "Create Card", className = "", compact = false }: {
  children?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const Icon = compact ? Plus : WandSparkles;
  return (
    <Link href="/editor" prefetch={false} className={`site-button site-button-lime ${className}`}>
      <Icon aria-hidden="true" size={compact ? 16 : 18} /> {children}
    </Link>
  );
}
