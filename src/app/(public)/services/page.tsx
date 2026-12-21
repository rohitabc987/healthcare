import { FlaskConical, Pill, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
        Healthcare Services
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Coordinated diagnostics & prescription fulfilment
      </h1>
      <p className="mt-4 max-w-3xl text-base text-slate-600">
        Beyond clinic communication, our platform connects authorized clinics and patients with verified local diagnostic laboratories and licensed retail pharmacies using safe manual-confirmation workflows.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="p-7">
            <FlaskConical className="h-7 w-7 text-sky-700" />
            <h2 className="mt-4 text-xl font-semibold text-slate-900">
              Diagnostic Laboratories
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              <li>• Credential verification & approval by platform administrators</li>
              <li>• City & locality-wise test catalogue with transparent INR pricing</li>
              <li>• Choice of home sample collection or laboratory visit</li>
              <li>• Clinical authorization confirmation where required by test type</li>
              <li>• Status tracking from Requested → Sample Collected → Report Ready</li>
              <li>• Secure report access channel (never raw over WhatsApp)</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-7">
            <Pill className="h-7 w-7 text-teal-700" />
            <h2 className="mt-4 text-xl font-semibold text-slate-900">
              Prescription-Based Pharmacy Ordering
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-slate-600">
              <li>• Fulfilled strictly by licensed pharmacies with verified drug licenses</li>
              <li>• No unrestricted OTC marketplace for prescription-only medicines</li>
              <li>• Mandatory pharmacist prescription verification before acceptance</li>
              <li>• Transparent price quote & explicit patient approval step</li>
              <li>• Full status tracking from Verification Pending → Dispatched → Delivered</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>
          <strong>Important Clinical Notice:</strong> Diagnostic bookings and medicine orders support administrative coordination only. All clinical prescriptions, test recommendations, and dispensing decisions remain strictly with appropriately registered medical practitioners and licensed pharmacists.
        </p>
      </div>
    </div>
  );
}
