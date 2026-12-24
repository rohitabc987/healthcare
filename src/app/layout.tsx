import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { APP_BRAND } from "@/lib/constants";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { ToastProvider } from "@/components/ui/toast";

const siteUrl = APP_BRAND.url.replace(/\/$/, "");
const gaMeasurementId =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ||
  process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() ||
  "";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${APP_BRAND.name} — ${APP_BRAND.tagline}`,
    template: `%s | ${APP_BRAND.name}`,
  },
  description: APP_BRAND.positioning,
  applicationName: APP_BRAND.name,
  keywords: [
    APP_BRAND.name,
    `${APP_BRAND.name} Healthcare`,
    "WhatsApp clinic follow-up software",
    "clinic follow-up reminder India",
    "WhatsApp appointment booking for doctors",
    "patient retention platform for clinics",
    "OPD follow-up management",
    "clinic management software India",
    "independent clinic software",
    "WhatsApp Business API healthcare",
    "patient appointment reminder WhatsApp",
  ],
  authors: [{ name: APP_BRAND.legalEntityName, url: siteUrl }],
  creator: APP_BRAND.legalEntityName,
  publisher: APP_BRAND.legalEntityName,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
    shortcut: "/icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: APP_BRAND.name,
    title: `${APP_BRAND.name} — ${APP_BRAND.tagline}`,
    description: APP_BRAND.positioning,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: `${APP_BRAND.name} — Stay Connected. Stay Healthy.`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_BRAND.name} — ${APP_BRAND.tagline}`,
    description: APP_BRAND.positioning,
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased">
        <ToastProvider>{children}</ToastProvider>
        <Analytics />
        <GoogleAnalytics measurementId={gaMeasurementId} />
      </body>
    </html>
  );
}
