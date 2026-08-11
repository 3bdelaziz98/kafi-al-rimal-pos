import { describe, it, expect } from "vitest";
import {
  saleDraftSchema,
  purchaseDraftSchema,
  voucherDraftSchema,
  productDraftSchema,
  firstIssueMessage,
} from "./schemas";

const saleBase = {
  items: [{ productId: "p1", qty: 2, price: 15, cost: 5 }],
  discount: 0,
  paymentType: "cash" as const,
  cashAmount: 0,
  walletId: "w-cash",
};

describe("saleDraftSchema", () => {
  it("يقبل مسودة بيع نقدي سليمة", () => {
    expect(saleDraftSchema.safeParse(saleBase).success).toBe(true);
  });

  it("يرفض السلة الفارغة والكمية الصفرية والسعر السالب", () => {
    expect(saleDraftSchema.safeParse({ ...saleBase, items: [] }).success).toBe(false);
    expect(
      saleDraftSchema.safeParse({
        ...saleBase,
        items: [{ productId: "p1", qty: 0, price: 15, cost: 5 }],
      }).success,
    ).toBe(false);
    expect(
      saleDraftSchema.safeParse({
        ...saleBase,
        items: [{ productId: "p1", qty: 1, price: -1, cost: 5 }],
      }).success,
    ).toBe(false);
  });

  it("يطلب العميل لغير النقدي برسالة عربية", () => {
    const r = saleDraftSchema.safeParse({ ...saleBase, paymentType: "credit" });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssueMessage(r.error)).toBe("اختر العميل");
  });

  it("يرفض نقداً يتجاوز الإجمالي في الدفع المختلط", () => {
    const r = saleDraftSchema.safeParse({
      ...saleBase,
      paymentType: "mixed",
      customerId: "c1",
      cashAmount: 100, // الإجمالي 30 فقط
    });
    expect(r.success).toBe(false);
  });
});

describe("purchaseDraftSchema", () => {
  it("يطلب المورد برسالة عربية", () => {
    const r = purchaseDraftSchema.safeParse({
      items: [{ productId: "p1", qty: 1, price: 10, cost: 5 }],
      discount: 0,
      paymentType: "cash",
      cashAmount: 0,
      supplierId: "",
      walletId: "w-cash",
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssueMessage(r.error)).toBe("اختر المورد");
  });
});

describe("voucherDraftSchema", () => {
  const base = { amount: 100, notes: "" };

  it("يرفض مبلغاً صفرياً", () => {
    const r = voucherDraftSchema.safeParse({
      ...base,
      type: "receipt",
      amount: 0,
      partyId: "c1",
      walletId: "w-cash",
    });
    expect(r.success).toBe(false);
  });

  it("يطلب العميل للقبض والمورد للصرف وحساب المصروف للمصروف", () => {
    expect(
      voucherDraftSchema.safeParse({ ...base, type: "receipt", walletId: "w-cash" }).success,
    ).toBe(false);
    expect(
      voucherDraftSchema.safeParse({ ...base, type: "pay_supplier", walletId: "w-cash" }).success,
    ).toBe(false);
    expect(
      voucherDraftSchema.safeParse({ ...base, type: "pay_expense", walletId: "w-cash" }).success,
    ).toBe(false);
  });

  it("يرفض التحويل لنفس المحفظة برسالة عربية", () => {
    const r = voucherDraftSchema.safeParse({
      ...base,
      type: "transfer",
      fromWalletId: "w-cash",
      toWalletId: "w-cash",
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssueMessage(r.error)).toBe("اختر محفظتين مختلفتين");
  });

  it("يقبل مسحوبات مالك سليمة", () => {
    expect(
      voucherDraftSchema.safeParse({ ...base, type: "withdrawal", walletId: "w-cash" }).success,
    ).toBe(true);
  });

  it("مبلغ فارغ (NaN من حقل رقمي فارغ) يعطي رسالة عربية", () => {
    const r = voucherDraftSchema.safeParse({
      ...base,
      type: "withdrawal",
      walletId: "w-cash",
      amount: NaN,
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssueMessage(r.error)).toBe("أدخل المبلغ");
  });
});

describe("productDraftSchema", () => {
  it("يطلب الاسم ويرفض القيم السالبة", () => {
    const ok = {
      name: "قهوة",
      categoryId: "cat-hot",
      unit: "كوب",
      cost: 5,
      price: 10,
      openingQty: 0,
    };
    expect(productDraftSchema.safeParse(ok).success).toBe(true);
    expect(productDraftSchema.safeParse({ ...ok, name: "  " }).success).toBe(false);
    expect(productDraftSchema.safeParse({ ...ok, cost: -1 }).success).toBe(false);
  });
});
