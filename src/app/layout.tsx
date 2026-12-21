import type { Metadata } from "next";
import "./globals.css";
import { APP_BRAND } from "@/lib/constants";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: `${APP_BRAND.name} — ${APP_BRAND.tagline}`,
    template: `%s | ${APP_BRAND.name}`,
  },
  description: APP_BRAND.positioning,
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
      </body>
    </html>
  );
}
