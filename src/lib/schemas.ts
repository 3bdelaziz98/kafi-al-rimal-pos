import { z } from "zod";

/**
 * مخططات التحقق الموحدة برسائل عربية.
 * تُستخدم في الواجهة (react-hook-form) وفي الخدمات معاً،
 * وستُعاد حرفياً في التحقق على الخادم لاحقاً.
 */

export const paymentTypeSchema = z.enum(["cash", "credit", "mixed"]);

export const invoiceItemSchema = z.object({
  productId: z.string().min(1, "اختر المنتج"),
  qty: z.number({ message: "أدخل الكمية" }).positive("الكمية يجب أن تكون أكبر من صفر"),
  price: z.number({ message: "أدخل السعر" }).min(0, "السعر لا يمكن أن يكون سالباً"),
  cost: z.number({ message: "أدخل التكلفة" }).min(0, "التكلفة لا يمكن أن تكون سالبة"),
});

export const saleDraftSchema = z
  .object({
    items: z.array(invoiceItemSchema).min(1, "السلة فارغة"),
    discount: z.number().min(0, "الخصم لا يمكن أن يكون سالباً"),
    paymentType: paymentTypeSchema,
    cashAmount: z.number().min(0, "المبلغ النقدي لا يمكن أن يكون سالباً"),
    customerId: z.string().optional(),
    walletId: z.string().min(1, "اختر صندوق الدفع"),
    tableNo: z.number({ message: "رقم الطاولة غير صالح" }).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.paymentType !== "cash" && !d.customerId) {
      ctx.addIssue({ code: "custom", message: "اختر العميل", path: ["customerId"] });
    }
    if (d.paymentType === "mixed") {
      const subtotal = d.items.reduce((s, i) => s + i.qty * i.price, 0);
      const total = Math.max(0, subtotal - d.discount);
      if (d.cashAmount > total + 0.01) {
        ctx.addIssue({
          code: "custom",
          message: "النقد + الآجل لا يساوي الإجمالي",
          path: ["cashAmount"],
        });
      }
    }
  });

export const purchaseDraftSchema = z
  .object({
    items: z.array(invoiceItemSchema).min(1, "أضف منتجاً"),
    discount: z.number().min(0, "الخصم لا يمكن أن يكون سالباً"),
    paymentType: paymentTypeSchema,
    cashAmount: z.number().min(0, "المبلغ النقدي لا يمكن أن يكون سالباً"),
    supplierId: z.string().min(1, "اختر المورد"),
    walletId: z.string(),
  })
  .superRefine((d, ctx) => {
    if (d.paymentType !== "credit" && !d.walletId) {
      ctx.addIssue({ code: "custom", message: "اختر الصندوق", path: ["walletId"] });
    }
    if (d.paymentType === "mixed") {
      const subtotal = d.items.reduce((s, i) => s + i.qty * i.cost, 0);
      const total = Math.max(0, subtotal - d.discount);
      if (d.cashAmount > total + 0.01) {
        ctx.addIssue({
          code: "custom",
          message: "النقد + الآجل لا يساوي الإجمالي",
          path: ["cashAmount"],
        });
      }
    }
  });

export const productDraftSchema = z.object({
  name: z.string().trim().min(1, "أدخل اسم المنتج"),
  categoryId: z.string().min(1, "اختر الفئة"),
  unit: z.string().trim().min(1, "أدخل الوحدة"),
  cost: z.number({ message: "أدخل سعر التكلفة" }).min(0, "التكلفة لا يمكن أن تكون سالبة"),
  price: z.number({ message: "أدخل سعر البيع" }).min(0, "السعر لا يمكن أن يكون سالباً"),
  openingQty: z
    .number({ message: "أدخل الكمية الافتتاحية" })
    .min(0, "الكمية لا يمكن أن تكون سالبة"),
});

export const voucherTypeSchema = z.enum([
  "receipt",
  "pay_supplier",
  "pay_expense",
  "withdrawal",
  "transfer",
]);

export const voucherDraftSchema = z
  .object({
    type: voucherTypeSchema,
    amount: z.number({ message: "أدخل المبلغ" }).positive("أدخل المبلغ"),
    partyId: z.string().optional(),
    walletId: z.string().optional(),
    fromWalletId: z.string().optional(),
    toWalletId: z.string().optional(),
    expenseAccountId: z.string().optional(),
    notes: z.string(),
  })
  .superRefine((d, ctx) => {
    const needsWallet = d.type !== "transfer";
    if (needsWallet && !d.walletId) {
      ctx.addIssue({ code: "custom", message: "اختر الصندوق", path: ["walletId"] });
    }
    if (d.type === "receipt" && !d.partyId) {
      ctx.addIssue({ code: "custom", message: "اختر العميل", path: ["partyId"] });
    }
    if (d.type === "pay_supplier" && !d.partyId) {
      ctx.addIssue({ code: "custom", message: "اختر المورد", path: ["partyId"] });
    }
    if (d.type === "pay_expense" && !d.expenseAccountId) {
      ctx.addIssue({ code: "custom", message: "اختر حساب المصروف", path: ["expenseAccountId"] });
    }
    if (d.type === "transfer") {
      if (!d.fromWalletId || !d.toWalletId) {
        ctx.addIssue({ code: "custom", message: "اختر المحفظتين", path: ["fromWalletId"] });
      } else if (d.fromWalletId === d.toWalletId) {
        ctx.addIssue({ code: "custom", message: "اختر محفظتين مختلفتين", path: ["toWalletId"] });
      }
    }
  });

/** يستخرج رسالة أول خطأ من نتيجة safeParse — للاستخدام في الخدمات. */
export function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "بيانات غير صالحة";
}
