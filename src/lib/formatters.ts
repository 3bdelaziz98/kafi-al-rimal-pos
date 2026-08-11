import { settingsStore } from "./appStore";

const CURRENCY_SYMBOLS: Record<string, string> = {
  ILS: "₪",
  USD: "$",
  JOD: "د.أ",
};

export function formatCurrency(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  const currency = settingsStore.get().currency;
  const symbol = CURRENCY_SYMBOLS[currency] ?? currency;
  // multi-letter symbols (e.g. د.أ) read better with a separating space
  const sep = symbol.length > 1 ? " " : "";
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  const parts = abs.toFixed(2).split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${symbol}${sep}${parts.join(".")}`;
}

export function formatNumber(n: number, decimals = 2): string {
  const v = Number.isFinite(n) ? n : 0;
  return v.toFixed(decimals);
}

/* ===== التواريخ: ISO (YYYY-MM-DD) داخلياً، DD/MM/YYYY في طبقة العرض فقط ===== */

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LEGACY_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** عرض محلي DD/MM/YYYY لتاريخ ISO (متسامح مع بيانات قديمة لم تُرحَّل). */
export function formatDate(date: string): string {
  const m = ISO_RE.exec(date);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return date;
}

/** يحول الصيغة القديمة DD/MM/YYYY إلى ISO — يُستخدم في ترحيل البيانات. */
export function legacyToISO(date: string): string {
  const m = LEGACY_RE.exec(date);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return date;
}

export function isLegacyDate(date: string): boolean {
  return LEGACY_RE.test(date);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** جزء اليوم/الشهر (DDMM) المستخدم في المراجع — يقبل ISO والصيغة القديمة. */
export function ddmmFromDate(s: string): string {
  const iso = ISO_RE.exec(s);
  if (iso) return `${iso[3]}${iso[2]}`;
  const legacy = LEGACY_RE.exec(s);
  if (legacy) return `${legacy[1]}${legacy[2]}`;
  return "0000";
}

export function uid(prefix = ""): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}${crypto.randomUUID()}`;
  }
  return `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
