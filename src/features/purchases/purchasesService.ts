import { purchasesStore, suppliersStore, walletsStore, productsStore } from "@/lib/appStore";
import { postPurchaseEntry, deleteEntry, nextReference } from "@/lib/journalEngine";
import { uid, todayISO } from "@/lib/formatters";
import { purchaseDraftSchema, firstIssueMessage } from "@/lib/schemas";
import type { InvoiceItem, PaymentType, PurchaseInvoice } from "@/lib/types";

/** طبقة الوصول لبيانات المشتريات — تُستبدل بـ API لاحقاً دون تغيير المكونات. */

export interface PurchaseDraft {
  items: InvoiceItem[];
  discount: number;
  paymentType: PaymentType;
  /** المبلغ النقدي المُدخل في حالة الدفع المختلط */
  cashAmount: number;
  supplierId: string;
  walletId: string;
}

export interface PurchaseTotals {
  subtotal: number;
  total: number;
  cashAmount: number;
  creditAmount: number;
}

export function computePurchaseTotals(draft: PurchaseDraft): PurchaseTotals {
  const subtotal = draft.items.reduce((s, i) => s + i.qty * i.cost, 0);
  const total = Math.max(0, subtotal - draft.discount);
  const cashAmount =
    draft.paymentType === "cash" ? total : draft.paymentType === "mixed" ? draft.cashAmount : 0;
  const creditAmount =
    draft.paymentType === "credit"
      ? total
      : draft.paymentType === "mixed"
        ? Math.max(0, total - draft.cashAmount)
        : 0;
  return { subtotal, total, cashAmount, creditAmount };
}

export type SavePurchaseResult =
  | { ok: true; invoice: PurchaseInvoice }
  | { ok: false; error: string };

export function savePurchase(draft: PurchaseDraft, original?: PurchaseInvoice): SavePurchaseResult {
  // التحقق البنيوي وقواعد العمل المستقلة — نفس المخطط سيتحقق على الخادم لاحقاً
  const parsed = purchaseDraftSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) };

  const supplier = suppliersStore.get().find((s) => s.id === draft.supplierId);
  if (!supplier) return { ok: false, error: "اختر المورد" };
  const wallet = walletsStore.get().find((w) => w.id === draft.walletId);
  if (!wallet && draft.paymentType !== "credit") return { ok: false, error: "اختر الصندوق" };

  const totals = computePurchaseTotals(draft);
  const date = original?.date ?? todayISO();
  const invoiceId = original?.id ?? uid("pur-");
  const reference = original?.reference ?? nextReference("purchase", date);

  try {
    const je = postPurchaseEntry({
      date,
      total: totals.total,
      paymentType: draft.paymentType,
      cashAmount: totals.cashAmount,
      creditAmount: totals.creditAmount,
      supplierAccountId: supplier.accountId,
      walletAccountId: wallet?.accountId || "",
      description: `فاتورة شراء ${reference} - ${supplier.name}`,
      sourceId: invoiceId,
      reference,
    });
    // تحديث تكلفة المنتجات إلى آخر سعر شراء — عند تكرار المنتج في أكثر من سطر
    // يعتمد آخر سطر (نفس سلوك النسخة الأصلية)
    const lastCost = new Map<string, number>();
    for (const i of draft.items) lastCost.set(i.productId, i.cost);
    productsStore.set((prev) =>
      prev.map((p) => (lastCost.has(p.id) ? { ...p, cost: lastCost.get(p.id)! } : p)),
    );
    const invoice: PurchaseInvoice = {
      id: invoiceId,
      reference: je.reference,
      date,
      supplierId: draft.supplierId,
      walletId: draft.walletId,
      items: draft.items,
      discount: draft.discount,
      subtotal: totals.subtotal,
      total: totals.total,
      paymentType: draft.paymentType,
      cashAmount: totals.cashAmount,
      creditAmount: totals.creditAmount,
      journalEntryId: je.id,
    };
    // استبدال ذرّي: الأصل يُحذف فقط بعد نجاح إنشاء القيد الجديد
    if (original) deleteEntry(original.journalEntryId);
    purchasesStore.set((prev) => [...prev.filter((x) => x.id !== invoiceId), invoice]);
    return { ok: true, invoice };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "فشل الحفظ" };
  }
}

export function deletePurchase(invoice: PurchaseInvoice) {
  deleteEntry(invoice.journalEntryId);
  purchasesStore.set((prev) => prev.filter((x) => x.id !== invoice.id));
}
