import type { MetadataRoute } from "next";
import { APP_BRAND, LEGAL_LINKS } from "@/lib/constants";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = APP_BRAND.url.replace(/\/$/, "");
  const now = new Date();

  const publicPages: Array<{
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  }> = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" },
    { path: "/for-clinics", priority: 0.9, changeFrequency: "weekly" },
    { path: "/for-patients", priority: 0.8, changeFrequency: "monthly" },
    { path: "/how-it-works", priority: 0.9, changeFrequency: "monthly" },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.9, changeFrequency: "monthly" },
    ...LEGAL_LINKS.map((l) => ({
      path: l.href,
      priority: 0.3 as number,
      changeFrequency: "yearly" as const,
    })),
  ];

  return publicPages.map((p) => ({
    url: `${baseUrl}${p.path === "/" ? "" : p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
