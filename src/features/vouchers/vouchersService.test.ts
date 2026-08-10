import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { vouchersStore, journalStore } from "@/lib/appStore";
import { getBalance } from "@/lib/journalEngine";
import { ACCOUNT_CODES } from "@/data/accounts";
import { saveVoucher, deleteVoucher } from "./vouchersService";

beforeEach(() => {
  resetStores();
});

describe("saveVoucher", () => {
  it("قبض من عميل: مدين الصندوق ودائن العميل", () => {
    const r = saveVoucher({
      type: "receipt",
      amount: 200,
      partyId: "c1",
      walletId: "w-cash",
      notes: "",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(vouchersStore.get()).toHaveLength(1);
    expect(journalStore.get()).toHaveLength(1);
    expect(journalStore.get()[0].sourceId).toBe(r.voucher.id);
    expect(getBalance("1110")).toBe(200);
    expect(getBalance("1300-c1")).toBe(-200); // مدين طبيعته → القبض يخفضه
  });

  it("صرف لمورد: مدين المورد ودائن الصندوق", () => {
    const r = saveVoucher({
      type: "pay_supplier",
      amount: 150,
      partyId: "s1",
      walletId: "w-cash",
      notes: "",
    });
    expect(r.ok).toBe(true);
    expect(getBalance("2100-s1")).toBe(-150);
    expect(getBalance("1110")).toBe(-150);
  });

  it("صرف مصروف: مدين حساب المصروف", () => {
    const r = saveVoucher({
      type: "pay_expense",
      amount: 80,
      walletId: "w-cash",
      expenseAccountId: "6100",
      notes: "إيجار",
    });
    expect(r.ok).toBe(true);
    expect(getBalance("6100")).toBe(80);
  });

  it("مسحوبات المالك تُرحَّل على حساب المسحوبات", () => {
    const r = saveVoucher({ type: "withdrawal", amount: 50, walletId: "w-cash", notes: "" });
    expect(r.ok).toBe(true);
    expect(getBalance(ACCOUNT_CODES.WITHDRAWAL)).toBe(50);
  });

  it("تحويل بين محفظتين يعدل رصيديهما", () => {
    const r = saveVoucher({
      type: "transfer",
      amount: 120,
      fromWalletId: "w-cash",
      toWalletId: "w-click",
      notes: "",
    });
    expect(r.ok).toBe(true);
    expect(getBalance("1110")).toBe(-120);
    expect(getBalance("1210")).toBe(120);
  });

  it("يرفض مبلغاً صفرياً وتحويلاً لنفس المحفظة وقبضاً بدون عميل — دون أي أثر", () => {
    expect(
      saveVoucher({ type: "receipt", amount: 0, partyId: "c1", walletId: "w-cash", notes: "" }).ok,
    ).toBe(false);
    expect(
      saveVoucher({
        type: "transfer",
        amount: 10,
        fromWalletId: "w-cash",
        toWalletId: "w-cash",
        notes: "",
      }).ok,
    ).toBe(false);
    expect(saveVoucher({ type: "receipt", amount: 10, walletId: "w-cash", notes: "" }).ok).toBe(
      false,
    );
    expect(vouchersStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
  });
});

describe("deleteVoucher", () => {
  it("يحذف السند وقيده معاً", () => {
    const r = saveVoucher({
      type: "receipt",
      amount: 200,
      partyId: "c1",
      walletId: "w-cash",
      notes: "",
    });
    if (!r.ok) throw new Error("فشل الإعداد");
    deleteVoucher(r.voucher);
    expect(vouchersStore.get()).toHaveLength(0);
    expect(journalStore.get()).toHaveLength(0);
  });
});
