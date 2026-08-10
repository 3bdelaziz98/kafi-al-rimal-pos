import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search, Minus, ShoppingCart, Settings as Cog } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  salesStore,
  productsStore,
  customersStore,
  categoriesStore,
  walletsStore,
  journalStore,
} from "@/lib/appStore";
import { Card, PageHeader, Empty } from "@/components/common/PageHeader";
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
import { formatCurrency, todayDDMMYYYY, uid } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { postSaleEntry, getStockQty, deleteEntry, nextReference } from "@/lib/journalEngine";
import type { InvoiceItem, PaymentType, SalesInvoice } from "@/lib/types";

export const Route = createFileRoute("/_app/sales")({
  component: SalesPage,
});

function SalesPage() {
  const sales = useStore(salesStore);
  const customers = useStore(customersStore);
  const products = useStore(productsStore);
  const user = useCurrentUser();
  const [search, setSearch] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [detail, setDetail] = useState<SalesInvoice | null>(null);
  const [editFrom, setEditFrom] = useState<SalesInvoice | null>(null);
  const canAdd = can(user?.role, "sales.add");
  const canDel = can(user?.role, "sales.editDelete");

  const filtered = sales
    .filter((s) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const cName = customers.find((c) => c.id === s.customerId)?.name.toLowerCase() || "";
      return s.reference.toLowerCase().includes(q) || cName.includes(q);
    })
    .sort((a, b) => b.reference.localeCompare(a.reference));

  const handleDelete = (s: SalesInvoice) => {
    if (!confirm(`حذف الفاتورة ${s.reference}؟`)) return;
    deleteEntry(s.journalEntryId);
    salesStore.set((p) => p.filter((x) => x.id !== s.id));
    toast.success("تم حذف الفاتورة");
    setDetail(null);
  };

  const handleEdit = (s: SalesInvoice) => {
    // لا نحذف شيئاً هنا — الاستبدال يتم ذرّياً عند تأكيد الحفظ داخل النموذج
    setDetail(null);
    setEditFrom(s);
  };

  return (
    <div>
      <PageHeader
        title="المبيعات"
        action={
          canAdd && (
            <Button
              onClick={() => setOpenNew(true)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="ms-1 h-4 w-4" /> فاتورة جديدة
            </Button>
          )
        }
      />

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالعميل أو رقم الفاتورة"
          />
        </div>

        {filtered.length === 0 ? (
          <Empty>لا توجد فواتير بعد</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-2 text-start">رقم</th>
                  <th className="px-2 py-2 text-start">التاريخ</th>
                  <th className="px-2 py-2 text-start">الجهة</th>
                  <th className="px-2 py-2 text-end">الإجمالي</th>
                  <th className="px-2 py-2 text-start">الدفع</th>
                  {canDel && <th className="px-2 py-2" />}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const party = s.customerId
                    ? customers.find((c) => c.id === s.customerId)?.name
                    : "نقدي";
                  const payLabel =
                    s.paymentType === "cash"
                      ? "نقدي"
                      : s.paymentType === "credit"
                        ? "آجل"
                        : "مختلط";
                  const payColor =
                    s.paymentType === "cash"
                      ? "bg-cafe-success/15 text-cafe-success"
                      : s.paymentType === "credit"
                        ? "bg-cafe-danger/10 text-cafe-danger"
                        : "bg-cafe-gold/20 text-cafe-ink";
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setDetail(s)}
                      className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                    >
                      <td className="px-2 py-2 font-mono">{s.reference}</td>
                      <td className="px-2 py-2">{s.date}</td>
                      <td className="px-2 py-2">{party}</td>
                      <td className="px-2 py-2 text-end font-semibold text-cafe-gold">
                        {formatCurrency(s.total)}
                      </td>
                      <td className="px-2 py-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs ${payColor}`}>
                          {payLabel}
                        </span>
                      </td>
                      {canDel && (
                        <td className="px-2 py-2 text-end">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(s);
                            }}
                            className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {openNew && <NewSaleDialog onClose={() => setOpenNew(false)} />}
      {editFrom && <NewSaleDialog prefill={editFrom} onClose={() => setEditFrom(null)} />}
      {detail && (
        <SaleDetailDialog
          invoice={detail}
          products={products}
          customers={customers}
          canEdit={canDel}
          onClose={() => setDetail(null)}
          onEdit={() => handleEdit(detail)}
          onDelete={() => handleDelete(detail)}
        />
      )}
    </div>
  );
}

function SaleDetailDialog({
  invoice,
  products,
  customers,
  canEdit,
  onClose,
  onEdit,
  onDelete,
}: {
  invoice: SalesInvoice;
  products: ReturnType<typeof productsStore.get>;
  customers: ReturnType<typeof customersStore.get>;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const party = invoice.customerId
    ? customers.find((c) => c.id === invoice.customerId)?.name
    : "نقدي";
  const payLabel =
    invoice.paymentType === "cash" ? "نقدي" : invoice.paymentType === "credit" ? "آجل" : "مختلط";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="font-mono text-sm">{invoice.reference}</span>
          </DialogTitle>
          <DialogDescription>
            {invoice.date} — {party}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 text-start">المنتج</th>
                  <th className="px-2 py-2 text-end">الكمية</th>
                  <th className="px-2 py-2 text-end">سعر الوحدة</th>
                  <th className="px-2 py-2 text-end">الإجمالي</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((it, i) => (
                  <tr key={i} className="border-t border-border/60">
                    <td className="px-2 py-2">
                      {products.find((p) => p.id === it.productId)?.name || it.productId}
                    </td>
                    <td className="px-2 py-2 text-end">{it.qty}</td>
                    <td className="px-2 py-2 text-end">{formatCurrency(it.price)}</td>
                    <td className="px-2 py-2 text-end font-semibold">
                      {formatCurrency(it.qty * it.price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">المجموع الفرعي</span>
              <span>{formatCurrency(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">الخصم</span>
                <span>{formatCurrency(invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-1 text-base font-bold">
              <span>الإجمالي</span>
              <span className="text-cafe-gold">{formatCurrency(invoice.total)}</span>
            </div>
          </div>

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">طريقة الدفع</span>
              <span>{payLabel}</span>
            </div>
            {invoice.paymentType === "mixed" && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>نقد {formatCurrency(invoice.cashAmount)}</span>
                <span>آجل {formatCurrency(invoice.creditAmount)}</span>
              </div>
            )}
            {invoice.tableNo != null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">رقم الطاولة</span>
                <span>{invoice.tableNo}</span>
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إغلاق
          </Button>
          {canEdit && (
            <>
              <Button variant="outline" onClick={onEdit}>
                <Pencil className="ms-1 h-4 w-4" /> تعديل
              </Button>
              <Button
                onClick={onDelete}
                className="bg-cafe-danger text-white hover:bg-cafe-danger/90"
              >
                <Trash2 className="ms-1 h-4 w-4" /> حذف
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NewSaleDialog({ onClose, prefill }: { onClose: () => void; prefill?: SalesInvoice }) {
  const products = useStore(productsStore);
  const categories = useStore(categoriesStore);
  const customers = useStore(customersStore);
  const wallets = useStore(walletsStore);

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

  const today = todayDDMMYYYY();
  // عند التعديل نحافظ على تاريخ الفاتورة الأصلي ورقمها المعروض
  const date = prefill?.date ?? today;
  const reference = useMemo(
    () => prefill?.reference ?? nextReference("sale", today),
    [prefill, today],
  );

  const filteredProducts =
    activeCat === "all" ? products : products.filter((p) => p.categoryId === activeCat);

  const subtotal = cart.reduce((s, i) => s + i.qty * i.price, 0);
  const total = Math.max(0, subtotal - discount);
  const totalCost = cart.reduce((s, i) => s + i.qty * i.cost, 0);
  const creditAmount = Math.max(0, total - cashAmount);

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
    if (cart.length === 0) {
      toast.error("السلة فارغة");
      return;
    }
    for (const i of cart) {
      // عند التعديل تُعاد كميات الفاتورة الأصلية للمخزون قبل فحص التوفر
      const prevQty = prefill?.items.find((x) => x.productId === i.productId)?.qty ?? 0;
      const available = getStockQty(i.productId) + prevQty;
      if (i.qty > available) {
        const name = products.find((p) => p.id === i.productId)?.name;
        toast.error(`المخزون غير كافٍ لـ ${name}`);
        return;
      }
    }
    if (paymentType !== "cash" && !customerId) {
      toast.error("اختر العميل");
      return;
    }
    if (paymentType === "mixed" && Math.abs(cashAmount + creditAmount - total) > 0.01) {
      toast.error("النقد + الآجل لا يساوي الإجمالي");
      return;
    }

    const customer = customers.find((c) => c.id === customerId);
    const wallet = wallets.find((w) => w.id === walletId);
    if (!wallet) {
      toast.error("اختر صندوق الدفع");
      return;
    }

    // لقطة للحالة قبل أي حذف حتى نستعيدها إذا فشل الحفظ (استبدال ذرّي)
    const journalBackup = journalStore.get();
    const salesBackup = salesStore.get();
    try {
      if (prefill) {
        deleteEntry(prefill.journalEntryId);
        salesStore.set((p) => p.filter((x) => x.id !== prefill.id));
      }
      const invoiceId = prefill?.id ?? uid("inv-");
      const desc = `فاتورة بيع ${reference}${customer ? ` - ${customer.name}` : ""}`;
      const je = postSaleEntry({
        date,
        total,
        totalCost,
        paymentType,
        cashAmount: paymentType === "cash" ? total : paymentType === "mixed" ? cashAmount : 0,
        creditAmount: paymentType === "credit" ? total : paymentType === "mixed" ? creditAmount : 0,
        customerAccountId: customer?.accountId,
        walletAccountId: wallet.accountId,
        description: desc,
        sourceId: invoiceId,
      });
      const inv: SalesInvoice = {
        id: invoiceId,
        reference: je.reference,
        date,
        items: cart,
        discount,
        subtotal,
        total,
        paymentType,
        cashAmount: paymentType === "cash" ? total : paymentType === "mixed" ? cashAmount : 0,
        creditAmount: paymentType === "credit" ? total : paymentType === "mixed" ? creditAmount : 0,
        customerId: customer?.id,
        walletId,
        tableNo: tableNo ? Number(tableNo) : undefined,
        journalEntryId: je.id,
      };
      salesStore.set((p) => [...p, inv]);
      toast.success(
        prefill ? `تم تعديل الفاتورة ${je.reference}` : `تم حفظ الفاتورة ${je.reference}`,
      );
      onClose();
    } catch (e) {
      journalStore.set(journalBackup);
      salesStore.set(salesBackup);
      toast.error(e instanceof Error ? e.message : "فشل الحفظ");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle>{prefill ? "تعديل فاتورة بيع" : "فاتورة بيع جديدة"}</DialogTitle>
          <DialogDescription className="font-mono text-xs">رقم: {reference}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Categories */}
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

          {/* Products grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {filteredProducts.map((p) => {
              const stock = getStockQty(p.id);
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

          {/* Cart */}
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
            <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">المجموع الفرعي</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">خصم</span>
                <Input
                  type="number"
                  value={discount || ""}
                  onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                  className="w-24"
                  placeholder="0.00"
                />
              </div>
              <div className="flex justify-between border-t border-border pt-1 text-lg font-bold">
                <span>الإجمالي</span>
                <span className="text-cafe-gold">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          {/* Payment */}
          <div className="space-y-3 rounded-xl border border-border bg-card p-3">
            <div className="flex gap-2">
              {(["cash", "credit", "mixed"] as PaymentType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setPaymentType(t)}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm ${paymentType === t ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
                >
                  {t === "cash" ? "نقدي" : t === "credit" ? "آجل" : "مختلط"}
                </button>
              ))}
            </div>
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">نقد</Label>
                  <Input
                    type="number"
                    value={cashAmount || ""}
                    onChange={(e) => setCashAmount(Number(e.target.value) || 0)}
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <Label className="text-xs">آجل (تلقائي)</Label>
                  <Input value={creditAmount.toFixed(2)} readOnly className="bg-muted" />
                </div>
              </div>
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
            {prefill ? "حفظ التعديل" : "تأكيد البيع"} — {formatCurrency(total)}
          </Button>
        </DialogFooter>

        {catManageOpen && <CatManageDialog onClose={() => setCatManageOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function CatManageDialog({ onClose }: { onClose: () => void }) {
  const cats = useStore(categoriesStore);
  const [name, setName] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>إدارة الفئات</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {cats.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <Input
                value={c.name}
                onChange={(e) =>
                  categoriesStore.set((p) =>
                    p.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)),
                  )
                }
              />
              <button
                onClick={() => categoriesStore.set((p) => p.filter((x) => x.id !== c.id))}
                className="text-cafe-danger"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="فئة جديدة" />
            <Button
              onClick={() => {
                if (name.trim()) {
                  categoriesStore.set((p) => [...p, { id: uid("cat-"), name: name.trim() }]);
                  setName("");
                }
              }}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>تم</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
