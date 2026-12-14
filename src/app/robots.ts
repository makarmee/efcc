import type { MetadataRoute } from "next";
import { siteIsIndexable, siteUrl } from "./page-metadata";

export default function robots(): MetadataRoute.Robots {
  if (!siteIsIndexable || !siteUrl) return { rules: { userAgent: "*", disallow: "/" } };

  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
