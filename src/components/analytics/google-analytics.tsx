"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";

const PRIVATE_PREFIXES = ["/dashboard", "/admin", "/patient-portal", "/login"];

/**
 * Privacy-safe Google Analytics 4 loader.
 * Strictly skips private portals & authenticated routes so patient tokens or
 * internal clinic URLs are NEVER transmitted to third-party analytics.
 */
export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const pathname = usePathname() || "";
  if (!measurementId) return null;

  const isPrivateRoute = PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isPrivateRoute) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${measurementId}', {
            page_path: window.location.pathname,
            anonymize_ip: true
          });
        `}
      </Script>
    </>
  );
}
