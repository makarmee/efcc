import type { Metadata } from "next";
import release from "../../package.json" with { type: "json" };

export const siteName = "EFCC — eFootball Card Creator";
export const siteVersion = release.version.replace(/\.0$/, "");
export const siteDescription = "Create free football player cards with EFCC. Edit PNG, JPEG, or WebP portraits in your browser with AI Background Removal and export your card as a PNG.";
export const publicPaths = ["/", "/editor", "/about", "/credits", "/privacy", "/terms", "/help"] as const;

function readSiteUrl() {
  const value = process.env.EFCC_SITE_URL?.trim();
  if (!value) return undefined;

  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.href !== `${url.origin}/`) {
    throw new Error("EFCC_SITE_URL must be an HTTPS origin without credentials, a path, a query, or a fragment.");
  }
  return url;
}

export const siteUrl = readSiteUrl();
export const siteIsIndexable = Boolean(siteUrl) && process.env.NODE_ENV === "production" && process.env.EFCC_LOCAL_CLUBS === "0";

const socialImage = siteUrl && {
  url: new URL("/site/card-showcase.webp", siteUrl).href,
  type: "image/webp",
  width: 1200,
  height: 800,
  alt: "Three fictional football player cards in blue, purple, and gold frames",
};

export function describePage(path: (typeof publicPaths)[number], title: string, description: string): Metadata {
  const canonical = siteUrl && new URL(path, siteUrl).href;
  const socialTitle = `${title} | EFCC`;
  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    openGraph: {
      title: socialTitle,
      description,
      siteName,
      type: "website",
      url: canonical,
      images: socialImage ? [socialImage] : undefined,
    },
    twitter: {
      card: socialImage ? "summary_large_image" : "summary",
      title: socialTitle,
      description,
      images: socialImage ? [socialImage] : undefined,
    },
  };
}
