import type { PaymentType } from "@/lib/types";

export function payTypeLabel(t: PaymentType): string {
  return t === "cash" ? "نقدي" : t === "credit" ? "آجل" : "مختلط";
}

/** Colored badge classes used in the sales list; purchases use a muted badge. */
export function payTypeBadgeClass(t: PaymentType): string {
  return t === "cash"
    ? "bg-cafe-success/15 text-cafe-success"
    : t === "credit"
      ? "bg-cafe-danger/10 text-cafe-danger"
      : "bg-cafe-gold/20 text-cafe-ink";
}
