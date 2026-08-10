import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { formatCurrency, todayDDMMYYYY } from "@/lib/formatters";
import {
  PaymentTypeButtons,
  MixedPaymentInputs,
} from "@/features/invoices/components/PaymentTypeButtons";
import { InvoiceTotals } from "@/features/invoices/components/InvoiceTotals";
import { usePurchases } from "../hooks/usePurchases";
import type { InvoiceItem, PaymentType, PurchaseInvoice } from "@/lib/types";

/** نموذج فاتورة الشراء. يعمل للإنشاء والتعديل (prefill). */
export function PurchaseFormDialog({
  onClose,
  prefill,
}: {
  onClose: () => void;
  prefill?: PurchaseInvoice;
}) {
  const { suppliers, products, wallets, previewReference, computePurchaseTotals, savePurchase } =
    usePurchases();

  const [supplierId, setSupplierId] = useState(prefill?.supplierId || suppliers[0]?.id || "");
  const [walletId, setWalletId] = useState(prefill?.walletId || wallets[0]?.id || "");
  const [items, setItems] = useState<InvoiceItem[]>(prefill?.items ?? []);
  const [discount, setDiscount] = useState(prefill?.discount ?? 0);
  const [paymentType, setPaymentType] = useState<PaymentType>(prefill?.paymentType ?? "cash");
  const [cashAmount, setCashAmount] = useState(prefill?.cashAmount ?? 0);

  const date = prefill?.date ?? todayDDMMYYYY();
  const reference = useMemo(
    () => prefill?.reference ?? previewReference(date),
    [prefill, date, previewReference],
  );

  const draft = { items, discount, paymentType, cashAmount, supplierId, walletId };
  const totals = computePurchaseTotals(draft);

  const addRow = () => {
    const p = products[0];
    if (!p) return;
    setItems((prev) => [...prev, { productId: p.id, qty: 1, price: p.price, cost: p.cost }]);
  };

  const update = (idx: number, patch: Partial<InvoiceItem>) =>
    setItems((prev) => prev.map((i, k) => (k === idx ? { ...i, ...patch } : i)));

  const onSave = () => {
    const result = savePurchase(draft, prefill);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      prefill ? `تم تعديل ${result.invoice.reference}` : `تم حفظ ${result.invoice.reference}`,
    );
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>{prefill ? "تعديل فاتورة شراء" : "فاتورة شراء جديدة"}</DialogTitle>
          <DialogDescription className="font-mono text-xs">رقم: {reference}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">المورد</Label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">الصندوق</Label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-semibold">المنتجات</h4>
              <Button
                size="sm"
                onClick={addRow}
                className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
              >
                <Plus className="h-3.5 w-3.5" /> سطر
              </Button>
            </div>
            {items.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">لا توجد منتجات</p>
            ) : (
              <div className="space-y-2">
                {items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                    <select
                      value={it.productId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value)!;
                        update(idx, { productId: e.target.value, cost: p.cost, price: p.price });
                      }}
                      className="col-span-5 rounded-md border border-input bg-background p-1.5"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      value={it.qty || ""}
                      onChange={(e) => update(idx, { qty: Number(e.target.value) || 0 })}
                      className="col-span-2 text-xs"
                      placeholder="0"
                    />
                    <Input
                      type="number"
                      value={it.cost || ""}
                      onChange={(e) => update(idx, { cost: Number(e.target.value) || 0 })}
                      className="col-span-2 text-xs"
                      placeholder="0.00"
                    />
                    <div className="col-span-2 flex items-center justify-end font-semibold">
                      {formatCurrency(it.qty * it.cost)}
                    </div>
                    <button
                      onClick={() => setItems((p) => p.filter((_, k) => k !== idx))}
                      className="col-span-1 text-cafe-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border p-3">
            <InvoiceTotals
              subtotal={totals.subtotal}
              discount={discount}
              total={totals.total}
              onDiscountChange={setDiscount}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-border p-3">
            <PaymentTypeButtons value={paymentType} onChange={setPaymentType} />
            {paymentType === "mixed" && (
              <MixedPaymentInputs
                cashAmount={cashAmount}
                creditAmount={totals.creditAmount}
                onCashChange={setCashAmount}
              />
            )}
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={onSave} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
            {prefill ? "حفظ التعديل" : "حفظ"} — {formatCurrency(totals.total)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
