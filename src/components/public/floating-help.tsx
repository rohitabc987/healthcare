import Link from "next/link";
import { MessageCircle } from "lucide-react";

export function FloatingHelpLink() {
  return (
    <div className="fixed bottom-5 right-5 z-30">
      <Link
        href="/contact"
        aria-label="Need help? Talk to our team"
        className="group inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white py-2 pl-4 pr-2 shadow-[0_8px_24px_-6px_rgba(15,23,42,0.16)] transition-all hover:border-blue-300 hover:shadow-[0_12px_28px_-6px_rgba(37,99,235,0.25)]"
      >
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-xs font-semibold text-slate-900">
            Need help?
          </span>
          <span className="block text-[11px] text-slate-600">
            Talk to our team
          </span>
        </span>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white transition-transform group-hover:scale-105">
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        </span>
      </Link>
    </div>
  );
}
