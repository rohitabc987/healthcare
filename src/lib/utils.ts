import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatTime(time?: string | null): string {
  if (!time) return "—";
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function maskPhone(raw: string): string {
  const clean = raw.replace(/\D/g, "");
  if (clean.length <= 4) return clean;
  return `${"*".repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`;
}

export function isWithin24Hours(isoTimestamp?: string | null): boolean {
  if (!isoTimestamp) return false;
  const ts = new Date(isoTimestamp).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 24 * 60 * 60 * 1000;
}

const CITY_CODE_MAP: Record<string, string> = {
  kanpur: "KNP",
  varanasi: "VNS",
  azamgarh: "AZM",
  lucknow: "LKO",
  prayagraj: "PRY",
  allahabad: "PRY",
  noida: "NOI",
  "greater noida": "GND",
  delhi: "DEL",
  "new delhi": "DEL",
  mumbai: "MUM",
  bengaluru: "BLR",
  indore: "IDR",
};

const CLINIC_NAME_STOP_WORDS = new Set([
  "THE",
  "DR",
  "DOCTOR",
  "SRI",
  "SHRI",
  "SHREE",
  "NEW",
  "CLINIC",
  "HOSPITAL",
  "NURSING",
  "HOME",
  "CARE",
  "CENTRE",
  "CENTER",
  "POLYCLINIC",
  "HEALTHCARE",
  "HEALTH",
  "MEDICAL",
  "MULTISPECIALITY",
  "MULTISPECIALTY",
  "DIAGNOSTICS",
  "AND",
]);

export function generateClinicCode(name: string, city: string): string {
  const normalizedCity = city.trim().toLowerCase().replace(/\s+/g, " ");
  const mappedCity = CITY_CODE_MAP[normalizedCity];
  const fallbackCity = normalizedCity
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3)
    .padEnd(3, "X");
  const cleanCity = mappedCity || fallbackCity;

  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = words.filter((w) => !CLINIC_NAME_STOP_WORDS.has(w));
  const chosen = (meaningful.length > 0 ? meaningful : words).join("");
  const cleanName = (chosen || "CLN").slice(0, 8);
  const rand = Math.floor(100 + Math.random() * 900);
  return `${cleanCity}_${cleanName}_${rand}`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIsoDate(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
