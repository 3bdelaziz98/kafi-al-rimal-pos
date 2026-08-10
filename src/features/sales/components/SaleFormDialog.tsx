import { useMemo, useState } from "react";
import { Plus, Minus, Trash2, ShoppingCart, Settings as Cog } from "lucide-react";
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
import { CategoryManageDialog } from "@/features/inventory/components/CategoryManageDialog";
import { useSales } from "../hooks/useSales";
import type { InvoiceItem, PaymentType, SalesInvoice } from "@/lib/types";

/** نموذج فاتورة البيع (نقطة البيع). يعمل للإنشاء والتعديل (prefill). */
export function SaleFormDialog({
  onClose,
  prefill,
}: {
  onClose: () => void;
  prefill?: SalesInvoice;
}) {
  const {
    products,
    categories,
    customers,
    wallets,
    stockQty,
    previewReference,
    computeSaleTotals,
    saveSale,
  } = useSales();

  const [activeCat, setActiveCat] = useState<string>("all");
  const [cart, setCart] = useState<InvoiceItem[]>(prefill?.items ?? []);
  const [discount, setDiscount] = useState(prefill?.discount ?? 0);
  const [paymentType, setPaymentType] = useState<PaymentType>(prefill?.paymentType ?? "cash");
  const [cashAmount, setCashAmount] = useState(prefill?.cashAmount ?? 0);
  const [customerId, setCustomerId] = useState<string>(prefill?.customerId ?? "");
  const [walletId, setWalletId] = useState(prefill?.walletId || wallets[0]?.id || "");
  const [tableNo, setTableNo] = useState<string>(
    prefill?.tableNo != null ? String(prefill.tableNo) : "",
  );
  const [catManageOpen, setCatManageOpen] = useState(false);

  const date = prefill?.date ?? todayDDMMYYYY();
  const reference = useMemo(
    () => prefill?.reference ?? previewReference(date),
    [prefill, date, previewReference],
  );

  const draft = {
    items: cart,
    discount,
    paymentType,
    cashAmount,
    customerId: customerId || undefined,
    walletId,
    tableNo: tableNo ? Number(tableNo) : undefined,
  };
  const totals = computeSaleTotals(draft);

  const filteredProducts =
    activeCat === "all" ? products : products.filter((p) => p.categoryId === activeCat);

  const addToCart = (productId: string) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === productId);
      if (existing)
        return prev.map((c) => (c.productId === productId ? { ...c, qty: c.qty + 1 } : c));
      return [...prev, { productId, qty: 1, price: p.price, cost: p.cost }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev.flatMap((c) => {
        if (c.productId !== productId) return [c];
        const q = c.qty + delta;
        if (q <= 0) return [];
        return [{ ...c, qty: q }];
      }),
    );
  };

  const setPrice = (productId: string, price: number) => {
    setCart((prev) => prev.map((c) => (c.productId === productId ? { ...c, price } : c)));
  };

  const remove = (productId: string) => setCart((p) => p.filter((c) => c.productId !== productId));

  const onConfirm = () => {
    const result = saveSale(draft, prefill);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      prefill
        ? `تم تعديل الفاتورة ${result.invoice.reference}`
        : `تم حفظ الفاتورة ${result.invoice.reference}`,
    );
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>{prefill ? "تعديل فاتورة بيع" : "فاتورة بيع جديدة"}</DialogTitle>
          <DialogDescription className="font-mono text-xs">رقم: {reference}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* الفئات */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveCat("all")}
              className={`rounded-full px-3 py-1.5 text-xs ${activeCat === "all" ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
            >
              الكل
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCat(c.id)}
                className={`rounded-full px-3 py-1.5 text-xs ${activeCat === c.id ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
              >
                {c.name}
              </button>
            ))}
            <button
              onClick={() => setCatManageOpen(true)}
              className="ms-auto rounded-md p-1.5 text-muted-foreground hover:bg-muted"
            >
              <Cog className="h-4 w-4" />
            </button>
          </div>

          {/* شبكة المنتجات */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filteredProducts.map((p) => {
              const stock = stockQty(p.id);
              const inCart = cart.find((c) => c.productId === p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p.id)}
                  className={`rounded-xl border p-3 text-start transition ${inCart ? "border-cafe-gold bg-cafe-gold/10" : "border-border bg-card hover:border-cafe-gold/60"}`}
                >
                  <div className="text-sm font-semibold">{p.name}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {categories.find((c) => c.id === p.categoryId)?.name}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-cafe-gold">{formatCurrency(p.price)}</span>
                    <span className={stock <= 5 ? "text-cafe-danger" : "text-muted-foreground"}>
                      {stock <= 5 && "⚠️ "}
                      {stock}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* السلة */}
          <div className="rounded-xl border-2 border-cafe-gold/30 bg-card p-3">
            <h4 className="mb-2 flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold">
              <ShoppingCart className="h-4 w-4 text-cafe-gold" /> السلة
            </h4>
            {cart.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                لا توجد أصناف في السلة
              </p>
            ) : (
              <div className="space-y-2">
                {cart.map((i) => {
                  const p = products.find((x) => x.id === i.productId)!;
                  return (
                    <div key={i.productId} className="flex items-center gap-2 text-sm">
                      <div className="flex-1">{p.name}</div>
                      <div className="flex items-center gap-1 rounded-md border border-border">
                        <button
                          onClick={() => updateQty(i.productId, -1)}
                          className="px-1.5 py-1 hover:bg-muted"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold">{i.qty}</span>
                        <button
                          onClick={() => updateQty(i.productId, 1)}
                          className="px-1.5 py-1 hover:bg-muted"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <Input
                        type="number"
                        value={i.price || ""}
                        onChange={(e) => setPrice(i.productId, Number(e.target.value) || 0)}
                        className="w-20 text-end text-xs"
                        placeholder="0.00"
                      />
                      <div className="w-20 text-end text-xs font-semibold text-cafe-gold">
                        {formatCurrency(i.qty * i.price)}
                      </div>
                      <button onClick={() => remove(i.productId)} className="text-cafe-danger">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-3 border-t border-border pt-2">
              <InvoiceTotals
                subtotal={totals.subtotal}
                discount={discount}
                total={totals.total}
                onDiscountChange={setDiscount}
                size="lg"
              />
            </div>
          </div>

          {/* الدفع */}
          <div className="space-y-3 rounded-xl border border-border bg-card p-3">
            <PaymentTypeButtons value={paymentType} onChange={setPaymentType} />
            {paymentType !== "credit" && (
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
            )}
            {paymentType !== "cash" && (
              <div>
                <Label className="text-xs">العميل</Label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  <option value="">— اختر —</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {paymentType === "mixed" && (
              <MixedPaymentInputs
                cashAmount={cashAmount}
                creditAmount={totals.creditAmount}
                onCashChange={setCashAmount}
              />
            )}
            <div>
              <Label className="text-xs">رقم الطاولة (اختياري)</Label>
              <Input value={tableNo} onChange={(e) => setTableNo(e.target.value)} placeholder="—" />
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button
            onClick={onConfirm}
            disabled={cart.length === 0}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light disabled:opacity-50"
          >
            {prefill ? "حفظ التعديل" : "تأكيد البيع"} — {formatCurrency(totals.total)}
          </Button>
        </DialogFooter>

        {catManageOpen && <CategoryManageDialog onClose={() => setCatManageOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
