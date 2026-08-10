import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  purchasesStore,
  productsStore,
  suppliersStore,
  walletsStore,
  journalStore,
} from "@/lib/appStore";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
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
import { postPurchaseEntry, deleteEntry, nextReference } from "@/lib/journalEngine";
import type { InvoiceItem, PaymentType, PurchaseInvoice } from "@/lib/types";

export const Route = createFileRoute("/_app/purchases")({
  component: PurchasesPage,
});

function PurchasesPage() {
  const user = useCurrentUser();
  const purchases = useStore(purchasesStore);
  const suppliers = useStore(suppliersStore);
  const products = useStore(productsStore);
  const wallets = useStore(walletsStore);
  const [search, setSearch] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [detail, setDetail] = useState<PurchaseInvoice | null>(null);
  const [editFrom, setEditFrom] = useState<PurchaseInvoice | null>(null);

  if (!can(user?.role, "purchases.all")) return <NoAccess />;

  const filtered = purchases
    .filter((p) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const sName = suppliers.find((s) => s.id === p.supplierId)?.name.toLowerCase() || "";
      return p.reference.toLowerCase().includes(q) || sName.includes(q);
    })
    .sort((a, b) => b.reference.localeCompare(a.reference));

  const handleDelete = (p: PurchaseInvoice) => {
    if (!confirm(`حذف الفاتورة ${p.reference}؟`)) return;
    deleteEntry(p.journalEntryId);
    purchasesStore.set((prev) => prev.filter((x) => x.id !== p.id));
    toast.success("تم الحذف");
    setDetail(null);
  };

  const handleEdit = (p: PurchaseInvoice) => {
    // لا نحذف شيئاً هنا — الاستبدال يتم ذرّياً عند الحفظ داخل النموذج
    setDetail(null);
    setEditFrom(p);
  };

  const canEditDel = user?.role === "Admin" || user?.role === "Accountant";

  return (
    <div>
      <PageHeader
        title="المشتريات"
        action={
          <Button
            onClick={() => setOpenNew(true)}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
          >
            <Plus className="ms-1 h-4 w-4" /> فاتورة جديدة
          </Button>
        }
      />
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالمورد أو رقم الفاتورة"
          />
        </div>
        {filtered.length === 0 ? (
          <Empty>لا توجد فواتير شراء</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-2 text-start">رقم</th>
                  <th className="px-2 py-2 text-start">التاريخ</th>
                  <th className="px-2 py-2 text-start">المورد</th>
                  <th className="px-2 py-2 text-end">الإجمالي</th>
                  <th className="px-2 py-2 text-start">الدفع</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const s = suppliers.find((x) => x.id === p.supplierId)?.name || "-";
                  const payLabel =
                    p.paymentType === "cash"
                      ? "نقدي"
                      : p.paymentType === "credit"
                        ? "آجل"
                        : "مختلط";
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setDetail(p)}
                      className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                    >
                      <td className="px-2 py-2 font-mono">{p.reference}</td>
                      <td className="px-2 py-2">{p.date}</td>
                      <td className="px-2 py-2">{s}</td>
                      <td className="px-2 py-2 text-end font-semibold text-cafe-gold">
                        {formatCurrency(p.total)}
                      </td>
                      <td className="px-2 py-2">
                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{payLabel}</span>
                      </td>
                      <td className="px-2 py-2 text-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(p);
                          }}
                          className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {openNew && <NewPurchaseDialog onClose={() => setOpenNew(false)} />}
      {editFrom && <NewPurchaseDialog prefill={editFrom} onClose={() => setEditFrom(null)} />}
      {detail && (
        <PurchaseDetailDialog
          invoice={detail}
          products={products}
          suppliers={suppliers}
          wallets={wallets}
          canEdit={canEditDel}
          onClose={() => setDetail(null)}
          onEdit={() => handleEdit(detail)}
          onDelete={() => handleDelete(detail)}
        />
      )}
    </div>
  );
}

function PurchaseDetailDialog({
  invoice,
  products,
  suppliers,
  wallets,
  canEdit,
  onClose,
  onEdit,
  onDelete,
}: {
  invoice: PurchaseInvoice;
  products: ReturnType<typeof productsStore.get>;
  suppliers: ReturnType<typeof suppliersStore.get>;
  wallets: ReturnType<typeof walletsStore.get>;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const supplier = suppliers.find((s) => s.id === invoice.supplierId)?.name || "-";
  const wallet = wallets.find((w) => w.id === invoice.walletId)?.name || "";
  const payLabel =
    invoice.paymentType === "cash" ? "نقدي" : invoice.paymentType === "credit" ? "آجل" : "مختلط";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono text-sm">{invoice.reference}</DialogTitle>
          <DialogDescription>
            {invoice.date} — {supplier}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 text-start">المنتج</th>
                  <th className="px-2 py-2 text-end">الكمية</th>
                  <th className="px-2 py-2 text-end">سعر التكلفة</th>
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
                    <td className="px-2 py-2 text-end">{formatCurrency(it.cost)}</td>
                    <td className="px-2 py-2 text-end font-semibold">
                      {formatCurrency(it.qty * it.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between border-t border-border pt-1 text-base font-bold">
              <span>الإجمالي</span>
              <span className="text-cafe-gold">{formatCurrency(invoice.total)}</span>
            </div>
          </div>

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">طريقة الدفع</span>
              <span>
                {payLabel}
                {wallet && ` — ${wallet}`}
              </span>
            </div>
            {invoice.paymentType === "mixed" && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>نقد {formatCurrency(invoice.cashAmount)}</span>
                <span>آجل على المورد {formatCurrency(invoice.creditAmount)}</span>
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

function NewPurchaseDialog({
  onClose,
  prefill,
}: {
  onClose: () => void;
  prefill?: PurchaseInvoice;
}) {
  const suppliers = useStore(suppliersStore);
  const products = useStore(productsStore);
  const wallets = useStore(walletsStore);

  const [supplierId, setSupplierId] = useState(prefill?.supplierId || suppliers[0]?.id || "");
  const [walletId, setWalletId] = useState(prefill?.walletId || wallets[0]?.id || "");
  const [items, setItems] = useState<InvoiceItem[]>(prefill?.items ?? []);
  const [discount, setDiscount] = useState(prefill?.discount ?? 0);
  const [paymentType, setPaymentType] = useState<PaymentType>(prefill?.paymentType ?? "cash");
  const [cashAmount, setCashAmount] = useState(prefill?.cashAmount ?? 0);

  const today = todayDDMMYYYY();
  // عند التعديل نحافظ على تاريخ الفاتورة الأصلي ورقمها المعروض
  const date = prefill?.date ?? today;
  const reference = useMemo(
    () => prefill?.reference ?? nextReference("purchase", today),
    [prefill, today],
  );
  const subtotal = items.reduce((s, i) => s + i.qty * i.cost, 0);
  const total = Math.max(0, subtotal - discount);
  const creditAmount = Math.max(0, total - cashAmount);

  const addRow = () => {
    const p = products[0];
    if (!p) return;
    setItems((prev) => [...prev, { productId: p.id, qty: 1, price: p.price, cost: p.cost }]);
  };

  const update = (idx: number, patch: Partial<InvoiceItem>) =>
    setItems((prev) => prev.map((i, k) => (k === idx ? { ...i, ...patch } : i)));

  const onSave = () => {
    if (items.length === 0) {
      toast.error("أضف منتجاً");
      return;
    }
    if (!supplierId) {
      toast.error("اختر المورد");
      return;
    }
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) {
      toast.error("اختر المورد");
      return;
    }
    const wallet = wallets.find((w) => w.id === walletId);
    if (!wallet && paymentType !== "credit") {
      toast.error("اختر الصندوق");
      return;
    }
    // لقطة للحالة قبل أي حذف حتى نستعيدها إذا فشل الحفظ (استبدال ذرّي)
    const journalBackup = journalStore.get();
    const purchasesBackup = purchasesStore.get();
    try {
      if (prefill) {
        deleteEntry(prefill.journalEntryId);
        purchasesStore.set((prev) => prev.filter((x) => x.id !== prefill.id));
      }
      const invoiceId = prefill?.id ?? uid("pur-");
      const je = postPurchaseEntry({
        date,
        total,
        paymentType,
        cashAmount: paymentType === "cash" ? total : paymentType === "mixed" ? cashAmount : 0,
        creditAmount: paymentType === "credit" ? total : paymentType === "mixed" ? creditAmount : 0,
        supplierAccountId: supplier.accountId,
        walletAccountId: wallet?.accountId || "",
        description: `فاتورة شراء ${reference} - ${supplier.name}`,
        sourceId: invoiceId,
      });
      // Update product costs to last purchase price
      for (const i of items) {
        productsStore.set((prev) =>
          prev.map((p) => (p.id === i.productId ? { ...p, cost: i.cost } : p)),
        );
      }
      const inv: PurchaseInvoice = {
        id: invoiceId,
        reference: je.reference,
        date,
        supplierId,
        walletId,
        items,
        discount,
        subtotal,
        total,
        paymentType,
        cashAmount: paymentType === "cash" ? total : paymentType === "mixed" ? cashAmount : 0,
        creditAmount: paymentType === "credit" ? total : paymentType === "mixed" ? creditAmount : 0,
        journalEntryId: je.id,
      };
      purchasesStore.set((prev) => [...prev, inv]);
      toast.success(prefill ? `تم تعديل ${je.reference}` : `تم حفظ ${je.reference}`);
      onClose();
    } catch (e) {
      journalStore.set(journalBackup);
      purchasesStore.set(purchasesBackup);
      toast.error(e instanceof Error ? e.message : "فشل الحفظ");
    }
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

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">المجموع</span>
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
            <div className="flex justify-between border-t border-border pt-1 text-base font-bold">
              <span>الإجمالي</span>
              <span className="text-cafe-gold">{formatCurrency(total)}</span>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border p-3">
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
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={onSave} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
            {prefill ? "حفظ التعديل" : "حفظ"} — {formatCurrency(total)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
