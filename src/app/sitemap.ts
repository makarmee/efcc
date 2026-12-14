import type { MetadataRoute } from "next";
import { publicPaths, siteIsIndexable, siteUrl } from "./page-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl;
  if (!siteIsIndexable || !origin) return [];

  return publicPaths.map((path) => ({ url: new URL(path, origin).href }));
}
