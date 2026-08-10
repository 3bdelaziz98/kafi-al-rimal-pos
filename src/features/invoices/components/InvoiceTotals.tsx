import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/formatters";

/**
 * Subtotal / discount / total block. Pass onDiscountChange to render an editable
 * discount input (form mode); omit it for the read-only detail view.
 */
export function InvoiceTotals({
  subtotal,
  discount,
  total,
  onDiscountChange,
  size = "base",
}: {
  subtotal: number;
  discount: number;
  total: number;
  onDiscountChange?: (v: number) => void;
  size?: "base" | "lg";
}) {
  return (
    <div className="space-y-1 text-sm">
      <div className="flex justify-between">
        <span className="text-muted-foreground">المجموع الفرعي</span>
        <span>{formatCurrency(subtotal)}</span>
      </div>
      {onDiscountChange ? (
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">خصم</span>
          <Input
            type="number"
            value={discount || ""}
            onChange={(e) => onDiscountChange(Number(e.target.value) || 0)}
            className="w-24"
            placeholder="0.00"
          />
        </div>
      ) : (
        discount > 0 && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">الخصم</span>
            <span>{formatCurrency(discount)}</span>
          </div>
        )
      )}
      <div
        className={`flex justify-between border-t border-border pt-1 font-bold ${
          size === "lg" ? "text-lg" : "text-base"
        }`}
      >
        <span>الإجمالي</span>
        <span className="text-cafe-gold">{formatCurrency(total)}</span>
      </div>
    </div>
  );
}
