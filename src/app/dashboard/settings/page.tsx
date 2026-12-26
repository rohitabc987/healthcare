"use client";

import * as React from "react";
import { Copy, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface QrPayload {
  clinicCode: string;
  clinicName: string;
  city: string;
  whatsappUrl: string;
  prefillText: string;
  qrDataUrl: string;
}

export default function SettingsPage() {
  const { showToast } = useToast();
  const [qr, setQr] = React.useState<QrPayload | null>(null);

  React.useEffect(() => {
    fetch("/api/clinic/qr").then(async (qRes) => {
      if (qRes.ok) setQr(await qRes.json());
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Clinic QR &amp; Settings
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Download and print your clinic WhatsApp QR code.
        </p>
      </div>

      {/* Clinic QR Code (centered directly on page without outer card) */}
      <div className="mx-auto flex max-w-md flex-col items-center py-6 text-center lg:max-w-xl lg:py-10">
        {qr ? (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:rounded-3xl lg:p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr.qrDataUrl}
                alt={`WhatsApp QR code for ${qr.clinicName}`}
                className="h-56 w-56 sm:h-64 sm:w-64 lg:h-80 lg:w-80"
              />
            </div>
            <p className="mt-4 font-mono text-sm font-bold text-sky-800 lg:mt-5 lg:text-lg">
              {qr.clinicCode}
            </p>
            <p className="mt-1 max-w-sm break-words text-xs text-slate-500 lg:max-w-md lg:text-sm">
              Prefill text: &ldquo;{qr.prefillText}&rdquo;
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5 lg:mt-6 lg:gap-3">
              <a href={qr.qrDataUrl} download={`${qr.clinicCode}-whatsapp-qr.png`}>
                <Button size="sm" className="lg:h-10 lg:px-5 lg:text-sm">
                  <Download className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  Download PNG
                </Button>
              </a>
              <Button
                size="sm"
                variant="outline"
                className="lg:h-10 lg:px-5 lg:text-sm"
                onClick={() => {
                  navigator.clipboard.writeText(qr.whatsappUrl);
                  showToast("WhatsApp link copied.", "success");
                }}
              >
                <Copy className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                Copy Link
              </Button>
              <a href={qr.whatsappUrl} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="ghost" className="lg:h-10 lg:px-5 lg:text-sm">
                  <ExternalLink className="h-3.5 w-3.5 lg:h-4 lg:w-4" />
                  Open wa.me
                </Button>
              </a>
            </div>
          </>
        ) : (
          <div className="h-64 w-64 animate-pulse rounded-xl bg-slate-200 lg:h-80 lg:w-80" />
        )}

        <p className="mt-6 text-xs text-slate-500 lg:text-sm">
          Need to update your clinic name, phone, or address? Please contact your administrator.
        </p>
      </div>
    </div>
  );
}
