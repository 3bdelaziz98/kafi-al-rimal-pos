import { salesStore, customersStore, walletsStore, productsStore } from "@/lib/appStore";
import { postSaleEntry, deleteEntry, getStockQty, nextReference } from "@/lib/journalEngine";
import { uid, todayDDMMYYYY } from "@/lib/formatters";
import type { InvoiceItem, PaymentType, SalesInvoice } from "@/lib/types";

/**
 * طبقة الوصول لبيانات المبيعات — "العقد" الذي ستُعاد كتابته فوق API لاحقاً
 * دون تغيير المكونات. لا يجوز لأي مكوّن استدعاء salesStore مباشرة.
 */

export interface SaleDraft {
  items: InvoiceItem[];
  discount: number;
  paymentType: PaymentType;
  /** المبلغ النقدي المُدخل في حالة الدفع المختلط */
  cashAmount: number;
  customerId?: string;
  walletId: string;
  tableNo?: number;
}

export interface SaleTotals {
  subtotal: number;
  total: number;
  totalCost: number;
  cashAmount: number;
  creditAmount: number;
}

/** يُستخدم من النموذج للعرض ومن الحفظ للترحيل — مصدر واحد للأرقام. */
export function computeSaleTotals(draft: SaleDraft): SaleTotals {
  const subtotal = draft.items.reduce((s, i) => s + i.qty * i.price, 0);
  const total = Math.max(0, subtotal - draft.discount);
  const totalCost = draft.items.reduce((s, i) => s + i.qty * i.cost, 0);
  const cashAmount =
    draft.paymentType === "cash" ? total : draft.paymentType === "mixed" ? draft.cashAmount : 0;
  const creditAmount =
    draft.paymentType === "credit"
      ? total
      : draft.paymentType === "mixed"
        ? Math.max(0, total - draft.cashAmount)
        : 0;
  return { subtotal, total, totalCost, cashAmount, creditAmount };
}

export type SaveSaleResult = { ok: true; invoice: SalesInvoice } | { ok: false; error: string };

/**
 * يتحقق ويحفظ فاتورة بيع (جديدة أو تعديلاً). عند التعديل يُستبدل الأصل ذرّياً
 * بعد نجاح إنشاء القيد فقط، مع الاحتفاظ بالمرجع والتاريخ الأصليين.
 */
export function saveSale(draft: SaleDraft, original?: SalesInvoice): SaveSaleResult {
  if (draft.items.length === 0) return { ok: false, error: "السلة فارغة" };

  const products = productsStore.get();
  for (const i of draft.items) {
    // عند التعديل، كميات الفاتورة الأصلية ما تزال مخصومة من المخزون — تُعاد للمتاح
    const reserved = original?.items.find((x) => x.productId === i.productId)?.qty ?? 0;
    const available = getStockQty(i.productId) + reserved;
    if (i.qty > available) {
      const name = products.find((p) => p.id === i.productId)?.name ?? i.productId;
      return { ok: false, error: `المخزون غير كافٍ لـ ${name}` };
    }
  }

  if (draft.paymentType !== "cash" && !draft.customerId) {
    return { ok: false, error: "اختر العميل" };
  }

  const totals = computeSaleTotals(draft);
  if (
    draft.paymentType === "mixed" &&
    Math.abs(draft.cashAmount + totals.creditAmount - totals.total) > 0.01
  ) {
    return { ok: false, error: "النقد + الآجل لا يساوي الإجمالي" };
  }

  const customer = customersStore.get().find((c) => c.id === draft.customerId);
  const wallet = walletsStore.get().find((w) => w.id === draft.walletId);
  if (!wallet) return { ok: false, error: "اختر صندوق الدفع" };

  const date = original?.date ?? todayDDMMYYYY();
  const invoiceId = original?.id ?? uid("inv-");
  const reference = original?.reference ?? nextReference("sale", date);

  try {
    const je = postSaleEntry({
      date,
      total: totals.total,
      totalCost: totals.totalCost,
      paymentType: draft.paymentType,
      cashAmount: totals.cashAmount,
      creditAmount: totals.creditAmount,
      customerAccountId: customer?.accountId,
      walletAccountId: wallet.accountId,
      description: `فاتورة بيع ${reference}${customer ? ` - ${customer.name}` : ""}`,
      sourceId: invoiceId,
      reference,
    });
    const invoice: SalesInvoice = {
      id: invoiceId,
      reference: je.reference,
      date,
      items: draft.items,
      discount: draft.discount,
      subtotal: totals.subtotal,
      total: totals.total,
      paymentType: draft.paymentType,
      cashAmount: totals.cashAmount,
      creditAmount: totals.creditAmount,
      customerId: customer?.id,
      walletId: draft.walletId,
      tableNo: draft.tableNo,
      journalEntryId: je.id,
    };
    // استبدال ذرّي: الأصل يُحذف فقط بعد نجاح إنشاء القيد الجديد
    if (original) deleteEntry(original.journalEntryId);
    salesStore.set((p) => [...p.filter((x) => x.id !== invoiceId), invoice]);
    return { ok: true, invoice };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "فشل الحفظ" };
  }
}

export function deleteSale(invoice: SalesInvoice) {
  deleteEntry(invoice.journalEntryId);
  salesStore.set((p) => p.filter((x) => x.id !== invoice.id));
}
