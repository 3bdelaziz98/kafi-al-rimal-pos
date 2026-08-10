import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { salesStore, journalStore } from "@/lib/appStore";
import { getStockQty, getBalance } from "@/lib/journalEngine";
import { ACCOUNT_CODES } from "@/data/accounts";
import { saveSale, deleteSale, computeSaleTotals } from "./salesService";
import type { SaleDraft } from "./salesService";

const cashDraft = (overrides: Partial<SaleDraft> = {}): SaleDraft => ({
  items: [{ productId: "p1", qty: 2, price: 15, cost: 5 }],
  discount: 0,
  paymentType: "cash",
  cashAmount: 0,
  walletId: "w-cash",
  ...overrides,
});

beforeEach(() => {
  resetStores();
});

describe("computeSaleTotals", () => {
  it("يحسب الإجماليات والخصم والتكلفة", () => {
    const t = computeSaleTotals(cashDraft({ discount: 5 }));
    expect(t.subtotal).toBe(30);
    expect(t.total).toBe(25);
    expect(t.totalCost).toBe(10);
    expect(t.cashAmount).toBe(25);
    expect(t.creditAmount).toBe(0);
  });

  it("يقسم النقد والآجل في الدفع المختلط", () => {
    const t = computeSaleTotals(
      cashDraft({ paymentType: "mixed", cashAmount: 10, customerId: "c1" }),
    );
    expect(t.cashAmount).toBe(10);
    expect(t.creditAmount).toBe(20);
  });
});

describe("saveSale — إنشاء", () => {
  it("بيع نقدي: يحفظ الفاتورة وقيدها المرتبط ويخصم المخزون", () => {
    const result = saveSale(cashDraft());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(salesStore.get()).toHaveLength(1);
    const entries = journalStore.get();
    expect(entries).toHaveLength(1);
    expect(entries[0].sourceId).toBe(result.invoice.id);
    expect(result.invoice.journalEntryId).toBe(entries[0].id);
    expect(getStockQty("p1")).toBe(98);
    expect(getBalance("1110")).toBe(30);
    expect(getBalance(ACCOUNT_CODES.SALES_REV)).toBe(30);
  });

  it("يرفض السلة الفارغة والمخزون غير الكافي دون أي أثر", () => {
    expect(saveSale(cashDraft({ items: [] })).ok).toBe(false);
    const tooMany = cashDraft({ items: [{ productId: "p1", qty: 500, price: 15, cost: 5 }] });
    const r = saveSale(tooMany);
    expect(r.ok).toBe(false);
    expect(salesStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
  });

  it("يرفض الآجل بدون عميل والمختلط غير المتطابق", () => {
    expect(saveSale(cashDraft({ paymentType: "credit" })).ok).toBe(false);
    const bad = cashDraft({ paymentType: "mixed", cashAmount: 100, customerId: "c1" });
    // نقد 100 > الإجمالي 30 → الفرق لا يطابق
    expect(saveSale(bad).ok).toBe(false);
  });
});

describe("saveSale — تعديل", () => {
  it("يحتفظ بالمعرف والمرجع والتاريخ ويستبدل القيد دون تكرار", () => {
    const first = saveSale(cashDraft());
    if (!first.ok) throw new Error("فشل الإعداد");
    const original = first.invoice;

    const edited = saveSale(
      cashDraft({ items: [{ productId: "p1", qty: 5, price: 15, cost: 5 }] }),
      original,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;

    expect(edited.invoice.id).toBe(original.id);
    expect(edited.invoice.reference).toBe(original.reference);
    expect(edited.invoice.date).toBe(original.date);
    expect(salesStore.get()).toHaveLength(1);
    expect(journalStore.get()).toHaveLength(1);
    expect(journalStore.get()[0].id).not.toBe(original.journalEntryId);
    expect(getStockQty("p1")).toBe(95);
  });

  it("فحص المخزون أثناء التعديل يعيد كميات الفاتورة الأصلية للمتاح", () => {
    // بيع كامل المخزون (100)
    const first = saveSale(
      cashDraft({ items: [{ productId: "p1", qty: 100, price: 15, cost: 5 }] }),
    );
    if (!first.ok) throw new Error("فشل الإعداد");
    expect(getStockQty("p1")).toBe(0);
    // تعديل نفس الفاتورة إلى 80 يجب أن يُقبل رغم أن المتاح صفر
    const edited = saveSale(
      cashDraft({ items: [{ productId: "p1", qty: 80, price: 15, cost: 5 }] }),
      first.invoice,
    );
    expect(edited.ok).toBe(true);
    expect(getStockQty("p1")).toBe(20);
  });

  it("فشل التعديل لا يمس الفاتورة الأصلية ولا قيدها", () => {
    const first = saveSale(cashDraft());
    if (!first.ok) throw new Error("فشل الإعداد");
    const bad = saveSale(
      cashDraft({ items: [{ productId: "p1", qty: 5000, price: 15, cost: 5 }] }),
      first.invoice,
    );
    expect(bad.ok).toBe(false);
    expect(salesStore.get()).toHaveLength(1);
    expect(journalStore.get()).toHaveLength(1);
    expect(journalStore.get()[0].id).toBe(first.invoice.journalEntryId);
  });
});

describe("deleteSale", () => {
  it("يحذف الفاتورة وقيدها معاً", () => {
    const r = saveSale(cashDraft());
    if (!r.ok) throw new Error("فشل الإعداد");
    deleteSale(r.invoice);
    expect(salesStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
    expect(getStockQty("p1")).toBe(100);
  });
});
