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

export function todayDDMMYYYY(): string {
  const d = new Date();
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function parseDDMMYYYY(s: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d.getTime()) ? null : d;
}

export function toISODate(d: string): string {
  const dt = parseDDMMYYYY(d);
  if (!dt) return "";
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function fromISODate(iso: string): string {
  if (!iso) return todayDDMMYYYY();
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function ddmmFromDate(s: string): string {
  const dt = parseDDMMYYYY(s);
  if (!dt) return "0000";
  return `${pad(dt.getDate())}${pad(dt.getMonth() + 1)}`;
}

export function uid(prefix = ""): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}${crypto.randomUUID()}`;
  }
  return `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
