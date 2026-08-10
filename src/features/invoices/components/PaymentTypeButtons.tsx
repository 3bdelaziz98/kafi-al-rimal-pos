import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { payTypeLabel } from "../labels";
import type { PaymentType } from "@/lib/types";

export function PaymentTypeButtons({
  value,
  onChange,
}: {
  value: PaymentType;
  onChange: (t: PaymentType) => void;
}) {
  return (
    <div className="flex gap-2">
      {(["cash", "credit", "mixed"] as PaymentType[]).map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`flex-1 rounded-lg px-3 py-2 text-sm ${
            value === t ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"
          }`}
        >
          {payTypeLabel(t)}
        </button>
      ))}
    </div>
  );
}

/** Cash amount input + auto-computed credit remainder, shown for mixed payment. */
export function MixedPaymentInputs({
  cashAmount,
  creditAmount,
  onCashChange,
}: {
  cashAmount: number;
  creditAmount: number;
  onCashChange: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div>
        <Label className="text-xs">نقد</Label>
        <Input
          type="number"
          value={cashAmount || ""}
          onChange={(e) => onCashChange(Number(e.target.value) || 0)}
          placeholder="0.00"
        />
      </div>
      <div>
        <Label className="text-xs">آجل (تلقائي)</Label>
        <Input value={creditAmount.toFixed(2)} readOnly className="bg-muted" />
      </div>
    </div>
  );
}
