import type { MetadataRoute } from "next";
import { APP_BRAND } from "@/lib/constants";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = APP_BRAND.url.replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/dashboard/",
          "/admin",
          "/admin/",
          "/patient-portal",
          "/patient-portal/",
          "/api/",
          "/login",
          "/forgot-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
