import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { salesStore } from "@/lib/appStore";
import {
  filterByDateRange,
  trialBalance,
  incomeStatement,
  balanceSheet,
  inventoryReport,
} from "@/lib/reportService";
import { postSaleEntry, postPurchaseEntry, createEntry } from "@/lib/journalEngine";
import { ACCOUNT_CODES } from "@/data/accounts";
import type { JournalEntry } from "@/lib/types";

const DATE = "2026-03-15";

/** فاتورة بيع نقدية كاملة: إيراد 100 وتكلفة 40 */
function postCashSale(total = 100, totalCost = 40) {
  return postSaleEntry({
    date: DATE,
    total,
    totalCost,
    paymentType: "cash",
    cashAmount: total,
    creditAmount: 0,
    walletAccountId: "1110",
    description: "بيع نقدي",
    sourceId: `inv-${Math.random()}`,
  });
}

beforeEach(() => {
  resetStores();
});

describe("filterByDateRange", () => {
  const mk = (date: string): JournalEntry => ({
    id: `e-${date}`,
    date,
    reference: "x",
    source: "manual",
    description: "",
    lines: [],
    createdAt: 0,
  });

  it("يرجع الكل بدون نطاق ويقصّ حسب من/إلى", () => {
    const entries = [mk("2026-03-10"), mk("2026-03-15"), mk("2026-03-20")];
    expect(filterByDateRange(entries)).toHaveLength(3);
    expect(filterByDateRange(entries, "2026-03-12")).toHaveLength(2);
    expect(filterByDateRange(entries, undefined, "2026-03-12")).toHaveLength(1);
    expect(filterByDateRange(entries, "2026-03-12", "2026-03-16")).toHaveLength(1);
  });
});

describe("trialBalance", () => {
  it("فارغ عند عدم وجود قيود", () => {
    const tb = trialBalance();
    expect(tb.rows).toHaveLength(0);
    expect(tb.balanced).toBe(true);
  });

  it("يتوازن بعد بيع نقدي بسيط بدون تكلفة", () => {
    postCashSale(100, 0);
    const tb = trialBalance();
    expect(tb.totalDebit).toBe(100);
    expect(tb.totalCredit).toBe(100);
    expect(tb.balanced).toBe(true);
  });

  it("يتوازن بعد بيع بتكلفة — سطر تكلفة البضاعة يجب أن يظهر", () => {
    postCashSale(100, 40);
    const tb = trialBalance();
    // مدين: صندوق 100 + تكلفة 40 = 140، دائن: إيراد 100 + مخزون 40 = 140
    expect(tb.totalDebit).toBe(140);
    expect(tb.totalCredit).toBe(140);
    expect(tb.balanced).toBe(true);
    expect(tb.rows.some((r) => r.account.id === ACCOUNT_CODES.COGS)).toBe(true);
  });

  it("يتوازن بعد سلسلة عمليات مختلطة", () => {
    postCashSale(100, 40);
    postPurchaseEntry({
      date: DATE,
      total: 300,
      paymentType: "credit",
      cashAmount: 0,
      creditAmount: 300,
      supplierAccountId: "2100-s1",
      walletAccountId: "1110",
      description: "شراء آجل",
      sourceId: "pur-1",
    });
    createEntry({
      date: DATE,
      source: "voucher",
      description: "مصروف إيجار",
      lines: [
        { accountId: "6100", debit: 50, credit: 0 },
        { accountId: "1110", debit: 0, credit: 50 },
      ],
    });
    const tb = trialBalance();
    expect(tb.balanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);
  });
});

describe("incomeStatement", () => {
  it("صافي الربح = الإيراد - التكلفة - المصروفات", () => {
    postCashSale(100, 40);
    createEntry({
      date: DATE,
      source: "voucher",
      description: "مصروف رواتب",
      lines: [
        { accountId: "6200", debit: 20, credit: 0 },
        { accountId: "1110", debit: 0, credit: 20 },
      ],
    });
    const inc = incomeStatement();
    expect(inc.totalRev).toBe(100);
    // تكلفة البضاعة المباعة (40) يجب أن تُحتسب ضمن المصروفات
    expect(inc.totalExp).toBe(60);
    expect(inc.net).toBe(40);
  });

  it("تكلفة البضاعة المباعة تظهر ضمن أسطر المصروفات", () => {
    postCashSale(100, 40);
    const inc = incomeStatement();
    expect(inc.expRows.some((r) => r.account.id === ACCOUNT_CODES.COGS)).toBe(true);
  });
});

describe("balanceSheet", () => {
  it("الأصول = الالتزامات + حقوق الملكية بعد بيع بتكلفة", () => {
    postCashSale(100, 40);
    const bs = balanceSheet();
    // نقد +100، مخزون -40 → أصول 60؛ صافي ربح 60 ضمن حقوق الملكية
    expect(bs.totalAssets).toBe(60);
    expect(bs.totalLiabs).toBe(0);
    expect(bs.totalEquity).toBe(60);
    expect(bs.balanced).toBe(true);
  });

  it("يتوازن بعد شراء آجل (أصل يقابله التزام)", () => {
    postPurchaseEntry({
      date: DATE,
      total: 300,
      paymentType: "credit",
      cashAmount: 0,
      creditAmount: 300,
      supplierAccountId: "2100-s1",
      walletAccountId: "1110",
      description: "شراء آجل",
      sourceId: "pur-1",
    });
    const bs = balanceSheet();
    expect(bs.totalAssets).toBe(300);
    expect(bs.totalLiabs).toBe(300);
    expect(bs.balanced).toBe(true);
  });
});

describe("inventoryReport", () => {
  it("يحسب كمية وقيمة كل منتج والمجموع", () => {
    salesStore.set([
      {
        id: "s1",
        reference: "1503-1",
        date: DATE,
        items: [{ productId: "p1", qty: 20, price: 15, cost: 5 }],
        discount: 0,
        subtotal: 300,
        total: 300,
        paymentType: "cash",
        cashAmount: 300,
        creditAmount: 0,
        walletId: "w-cash",
        journalEntryId: "je-1",
      },
    ]);
    const rep = inventoryReport();
    const p1 = rep.rows.find((r) => r.product.id === "p1")!;
    expect(p1.qty).toBe(80); // 100 - 20
    expect(p1.value).toBe(400); // 80 × 5
    // المجموع = 2910 الافتتاحي - 100 (قيمة 20 حبة مباعة بتكلفة 5)
    expect(rep.total).toBe(2810);
  });
});
