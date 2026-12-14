import type { Metadata } from "next";

export function describePage(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      title: `${title} | EFCC`,
      description,
      siteName: "EFCC — eFootball Card Creator",
      type: "website",
    },
  };
}
