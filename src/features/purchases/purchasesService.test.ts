import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { purchasesStore, journalStore, productsStore } from "@/lib/appStore";
import { getStockQty, getBalance } from "@/lib/journalEngine";
import { ACCOUNT_CODES } from "@/data/accounts";
import { savePurchase, deletePurchase } from "./purchasesService";
import type { PurchaseDraft } from "./purchasesService";

const draft = (overrides: Partial<PurchaseDraft> = {}): PurchaseDraft => ({
  items: [{ productId: "p1", qty: 10, price: 15, cost: 6 }],
  discount: 0,
  paymentType: "cash",
  cashAmount: 0,
  supplierId: "s1",
  walletId: "w-cash",
  ...overrides,
});

beforeEach(() => {
  resetStores();
});

describe("savePurchase — إنشاء", () => {
  it("شراء نقدي: يحفظ الفاتورة وقيدها ويزيد المخزون ويحدّث التكلفة", () => {
    const result = savePurchase(draft());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(purchasesStore.get()).toHaveLength(1);
    expect(journalStore.get()).toHaveLength(1);
    expect(journalStore.get()[0].sourceId).toBe(result.invoice.id);
    expect(getStockQty("p1")).toBe(110);
    expect(getBalance(ACCOUNT_CODES.INVENTORY)).toBe(60);
    // تكلفة المنتج تحدّثت لآخر سعر شراء
    expect(productsStore.get().find((p) => p.id === "p1")?.cost).toBe(6);
  });

  it("شراء آجل: دائن على حساب المورد", () => {
    const result = savePurchase(draft({ paymentType: "credit" }));
    expect(result.ok).toBe(true);
    expect(getBalance("2100-s1")).toBe(60);
  });

  it("يرفض بدون منتجات أو بدون مورد دون أي أثر", () => {
    expect(savePurchase(draft({ items: [] })).ok).toBe(false);
    expect(savePurchase(draft({ supplierId: "" })).ok).toBe(false);
    expect(purchasesStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
  });
});

describe("savePurchase — تحديث التكلفة", () => {
  it("عند تكرار المنتج في سطرين يعتمد تكلفة آخر سطر", () => {
    const r = savePurchase(
      draft({
        items: [
          { productId: "p1", qty: 5, price: 15, cost: 6 },
          { productId: "p1", qty: 5, price: 15, cost: 7 },
        ],
      }),
    );
    expect(r.ok).toBe(true);
    expect(productsStore.get().find((p) => p.id === "p1")?.cost).toBe(7);
  });
});

describe("savePurchase — تعديل", () => {
  it("يحتفظ بالمعرف والمرجع ويستبدل القيد دون تكرار", () => {
    const first = savePurchase(draft());
    if (!first.ok) throw new Error("فشل الإعداد");
    const edited = savePurchase(
      draft({ items: [{ productId: "p1", qty: 20, price: 15, cost: 7 }] }),
      first.invoice,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.invoice.id).toBe(first.invoice.id);
    expect(edited.invoice.reference).toBe(first.invoice.reference);
    expect(purchasesStore.get()).toHaveLength(1);
    expect(journalStore.get()).toHaveLength(1);
    expect(getStockQty("p1")).toBe(120);
  });
});

describe("deletePurchase", () => {
  it("يحذف الفاتورة وقيدها معاً", () => {
    const r = savePurchase(draft());
    if (!r.ok) throw new Error("فشل الإعداد");
    deletePurchase(r.invoice);
    expect(purchasesStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
    expect(getStockQty("p1")).toBe(100);
  });
});
