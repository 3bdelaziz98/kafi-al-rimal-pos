import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { journalStore, salesStore, purchasesStore, productsStore } from "@/lib/appStore";
import { ACCOUNT_CODES } from "@/data/accounts";
import {
  validateJournalEntry,
  nextReference,
  createEntry,
  deleteEntry,
  getEntryBySourceId,
  getBalance,
  getAccountStatement,
  getStockQty,
  getInventoryValue,
  isLowStock,
  postSaleEntry,
  postPurchaseEntry,
  postOpeningBalances,
} from "@/lib/journalEngine";
import type { JournalLine } from "@/lib/types";

const DATE = "15/03/2026";

const balancedLines = (amount = 100): JournalLine[] => [
  { accountId: "1110", debit: amount, credit: 0 },
  { accountId: "4100", debit: 0, credit: amount },
];

beforeEach(() => {
  resetStores();
});

describe("validateJournalEntry", () => {
  it("يقبل قيداً متوازناً", () => {
    expect(validateJournalEntry(balancedLines()).valid).toBe(true);
  });

  it("يرفض قيداً بأقل من سطرين", () => {
    const r = validateJournalEntry([{ accountId: "1110", debit: 100, credit: 0 }]);
    expect(r.valid).toBe(false);
  });

  it("يرفض قيداً غير متوازن", () => {
    const r = validateJournalEntry([
      { accountId: "1110", debit: 100, credit: 0 },
      { accountId: "4100", debit: 0, credit: 90 },
    ]);
    expect(r.valid).toBe(false);
    expect(r.error).toContain("غير متوازن");
  });

  it("يرفض القيم السالبة", () => {
    const r = validateJournalEntry([
      { accountId: "1110", debit: -50, credit: 0 },
      { accountId: "4100", debit: 0, credit: -50 },
    ]);
    expect(r.valid).toBe(false);
  });

  it("يرفض سطراً فيه مدين ودائن معاً", () => {
    const r = validateJournalEntry([
      { accountId: "1110", debit: 50, credit: 50 },
      { accountId: "4100", debit: 50, credit: 50 },
    ]);
    expect(r.valid).toBe(false);
  });

  it("يرفض سطراً بقيمة صفر", () => {
    const r = validateJournalEntry([
      { accountId: "1110", debit: 0, credit: 0 },
      { accountId: "4100", debit: 0, credit: 0 },
    ]);
    expect(r.valid).toBe(false);
  });

  it("يرفض سطراً بدون حساب", () => {
    const r = validateJournalEntry([
      { accountId: "", debit: 100, credit: 0 },
      { accountId: "4100", debit: 0, credit: 100 },
    ]);
    expect(r.valid).toBe(false);
  });

  it("يقبل توازناً مع كسور عشرية (تقريب لسنتين)", () => {
    const r = validateJournalEntry([
      { accountId: "1110", debit: 0.1, credit: 0 },
      { accountId: "1210", debit: 0.2, credit: 0 },
      { accountId: "4100", debit: 0, credit: 0.3 },
    ]);
    expect(r.valid).toBe(true);
  });
});

describe("nextReference", () => {
  it("يبدأ من 1 لليوم الجديد", () => {
    expect(nextReference("sale", DATE)).toBe("1503-1");
  });

  it("يتسلسل مع القيود الموجودة", () => {
    createEntry({ date: DATE, source: "sale", description: "أ", lines: balancedLines() });
    createEntry({ date: DATE, source: "sale", description: "ب", lines: balancedLines() });
    expect(nextReference("sale", DATE)).toBe("1503-3");
  });

  it("لا يكرر المرجع بعد حذف قيد من المنتصف", () => {
    const e1 = createEntry({
      date: DATE,
      source: "sale",
      description: "أ",
      lines: balancedLines(),
    });
    createEntry({ date: DATE, source: "sale", description: "ب", lines: balancedLines() });
    deleteEntry(e1.id); // بقي قيد مرجعه 1503-2
    expect(nextReference("sale", DATE)).toBe("1503-3");
  });

  it("يفصل الترقيم حسب المصدر واليوم", () => {
    createEntry({ date: DATE, source: "sale", description: "أ", lines: balancedLines() });
    expect(nextReference("purchase", DATE)).toBe("PUR-1503-1");
    expect(nextReference("voucher", DATE)).toBe("VCH-1503-1");
    expect(nextReference("manual", DATE)).toBe("MJE-1503-1");
    expect(nextReference("sale", "16/03/2026")).toBe("1603-1");
  });
});

describe("createEntry / deleteEntry", () => {
  it("يرمي خطأ عند قيد غير متوازن ولا يضيفه للدفتر", () => {
    expect(() =>
      createEntry({
        date: DATE,
        source: "manual",
        description: "خطأ",
        lines: [
          { accountId: "1110", debit: 100, credit: 0 },
          { accountId: "4100", debit: 0, credit: 50 },
        ],
      }),
    ).toThrow();
    expect(journalStore.get()).toHaveLength(0);
  });

  it("يحفظ القيد ويسترجعه بمعرّف المصدر", () => {
    const e = createEntry({
      date: DATE,
      source: "sale",
      description: "بيع",
      lines: balancedLines(),
      sourceId: "inv-1",
    });
    expect(getEntryBySourceId("inv-1")?.id).toBe(e.id);
    deleteEntry(e.id);
    expect(journalStore.get()).toHaveLength(0);
  });

  it("يحترم تمرير مرجع جاهز (سيناريو تعديل فاتورة)", () => {
    const e = createEntry({
      date: DATE,
      source: "sale",
      description: "بيع معدل",
      lines: balancedLines(),
      reference: "1503-7",
    });
    expect(e.reference).toBe("1503-7");
  });

  it("يقرّب قيم الأسطر لسنتين", () => {
    const e = createEntry({
      date: DATE,
      source: "manual",
      description: "تقريب",
      lines: [
        { accountId: "1110", debit: 10.005, credit: 0 },
        { accountId: "4100", debit: 0, credit: 10.005 },
      ],
    });
    expect(e.lines[0].debit).toBe(10.01);
  });
});

describe("getBalance / getAccountStatement", () => {
  it("رصيد مدين لحساب طبيعته مدينة ودائن لحساب طبيعته دائنة", () => {
    createEntry({ date: DATE, source: "sale", description: "بيع", lines: balancedLines(200) });
    expect(getBalance("1110")).toBe(200); // صندوق: مدين
    expect(getBalance("4100")).toBe(200); // إيراد: دائن
  });

  it("رصيد الحساب الأب يجمع أرصدة أبنائه", () => {
    createEntry({ date: DATE, source: "sale", description: "بيع", lines: balancedLines(150) });
    // 1110 ابن 1100 (الصندوق النقدي) وابنها 1000 (الأصول المتداولة)
    expect(getBalance("1100")).toBe(150);
  });

  it("كشف الحساب يحسب الرصيد التراكمي بالترتيب الزمني", () => {
    createEntry({ date: DATE, source: "sale", description: "أ", lines: balancedLines(100) });
    createEntry({
      date: DATE,
      source: "voucher",
      description: "صرف",
      lines: [
        { accountId: "6300", debit: 40, credit: 0 },
        { accountId: "1110", debit: 0, credit: 40 },
      ],
    });
    const st = getAccountStatement("1110");
    expect(st).toHaveLength(2);
    expect(st[0].running).toBe(100);
    expect(st[1].running).toBe(60);
  });
});

describe("المخزون", () => {
  it("الكمية = الافتتاحي - المبيعات + المشتريات", () => {
    // p1 افتتاحي 100
    salesStore.set([
      {
        id: "s1",
        reference: "1503-1",
        date: DATE,
        items: [{ productId: "p1", qty: 10, price: 15, cost: 5 }],
        discount: 0,
        subtotal: 150,
        total: 150,
        paymentType: "cash",
        cashAmount: 150,
        creditAmount: 0,
        walletId: "w-cash",
        journalEntryId: "je-x",
      },
    ]);
    purchasesStore.set([
      {
        id: "pu1",
        reference: "PUR-1503-1",
        date: DATE,
        supplierId: "s1",
        walletId: "w-cash",
        items: [{ productId: "p1", qty: 30, price: 15, cost: 5 }],
        discount: 0,
        subtotal: 150,
        total: 150,
        paymentType: "cash",
        cashAmount: 150,
        creditAmount: 0,
        journalEntryId: "je-y",
      },
    ]);
    expect(getStockQty("p1")).toBe(120);
  });

  it("قيمة المخزون تجمع الكمية × التكلفة لكل المنتجات", () => {
    // من البذور: p1: 100×5 + p2: 100×8 + p3: 150×3 + p4: 50×12 + p5: 80×7 = 2910
    expect(getInventoryValue()).toBe(2910);
  });

  it("تحذير انخفاض المخزون حسب الحد في الإعدادات", () => {
    productsStore.set((prev) => prev.map((p) => (p.id === "p1" ? { ...p, openingQty: 5 } : p)));
    expect(isLowStock("p1")).toBe(true); // الحد الافتراضي 5
    expect(isLowStock("p2")).toBe(false);
  });
});

describe("postSaleEntry", () => {
  it("بيع نقدي: مدين الصندوق ودائن الإيراد + قيد التكلفة، والقيد متوازن", () => {
    const je = postSaleEntry({
      date: DATE,
      total: 100,
      totalCost: 40,
      paymentType: "cash",
      cashAmount: 100,
      creditAmount: 0,
      walletAccountId: "1110",
      description: "بيع نقدي",
      sourceId: "inv-1",
    });
    const dr = je.lines.reduce((s, l) => s + l.debit, 0);
    const cr = je.lines.reduce((s, l) => s + l.credit, 0);
    expect(dr).toBe(cr);
    expect(je.lines).toContainEqual({ accountId: "1110", debit: 100, credit: 0 });
    expect(je.lines).toContainEqual({ accountId: ACCOUNT_CODES.SALES_REV, debit: 0, credit: 100 });
    expect(je.lines).toContainEqual({ accountId: ACCOUNT_CODES.COGS, debit: 40, credit: 0 });
    expect(je.lines).toContainEqual({ accountId: ACCOUNT_CODES.INVENTORY, debit: 0, credit: 40 });
  });

  it("بيع آجل بدون عميل يرمي خطأ", () => {
    expect(() =>
      postSaleEntry({
        date: DATE,
        total: 100,
        totalCost: 0,
        paymentType: "credit",
        cashAmount: 0,
        creditAmount: 100,
        walletAccountId: "1110",
        description: "آجل",
        sourceId: "inv-2",
      }),
    ).toThrow();
    expect(journalStore.get()).toHaveLength(0);
  });

  it("بيع آجل: مدين حساب العميل بكامل المبلغ", () => {
    const je = postSaleEntry({
      date: DATE,
      total: 100,
      totalCost: 0,
      paymentType: "credit",
      cashAmount: 0,
      creditAmount: 100,
      customerAccountId: "1300-c1",
      walletAccountId: "1110",
      description: "آجل",
      sourceId: "inv-3",
    });
    expect(je.lines).toContainEqual({ accountId: "1300-c1", debit: 100, credit: 0 });
  });

  it("بيع مختلط: يتحقق أن النقد + الآجل = الإجمالي", () => {
    expect(() =>
      postSaleEntry({
        date: DATE,
        total: 100,
        totalCost: 0,
        paymentType: "mixed",
        cashAmount: 60,
        creditAmount: 30, // 60+30 ≠ 100
        customerAccountId: "1300-c1",
        walletAccountId: "1110",
        description: "مختلط خاطئ",
        sourceId: "inv-4",
      }),
    ).toThrow();
  });

  it("بيع مختلط صحيح: يقسم بين الصندوق والعميل", () => {
    const je = postSaleEntry({
      date: DATE,
      total: 100,
      totalCost: 0,
      paymentType: "mixed",
      cashAmount: 60,
      creditAmount: 40,
      customerAccountId: "1300-c1",
      walletAccountId: "1110",
      description: "مختلط",
      sourceId: "inv-5",
    });
    expect(je.lines).toContainEqual({ accountId: "1110", debit: 60, credit: 0 });
    expect(je.lines).toContainEqual({ accountId: "1300-c1", debit: 40, credit: 0 });
  });
});

describe("postPurchaseEntry", () => {
  it("شراء نقدي: مدين المخزون ودائن الصندوق", () => {
    const je = postPurchaseEntry({
      date: DATE,
      total: 250,
      paymentType: "cash",
      cashAmount: 250,
      creditAmount: 0,
      supplierAccountId: "2100-s1",
      walletAccountId: "1110",
      description: "شراء نقدي",
      sourceId: "pur-1",
    });
    expect(je.lines).toContainEqual({ accountId: ACCOUNT_CODES.INVENTORY, debit: 250, credit: 0 });
    expect(je.lines).toContainEqual({ accountId: "1110", debit: 0, credit: 250 });
  });

  it("شراء آجل: دائن حساب المورد", () => {
    const je = postPurchaseEntry({
      date: DATE,
      total: 250,
      paymentType: "credit",
      cashAmount: 0,
      creditAmount: 250,
      supplierAccountId: "2100-s1",
      walletAccountId: "1110",
      description: "شراء آجل",
      sourceId: "pur-2",
    });
    expect(je.lines).toContainEqual({ accountId: "2100-s1", debit: 0, credit: 250 });
  });

  it("شراء مختلط: يتحقق من تطابق المجموع ويقسم بين الصندوق والمورد", () => {
    expect(() =>
      postPurchaseEntry({
        date: DATE,
        total: 250,
        paymentType: "mixed",
        cashAmount: 100,
        creditAmount: 100,
        supplierAccountId: "2100-s1",
        walletAccountId: "1110",
        description: "مختلط خاطئ",
        sourceId: "pur-3",
      }),
    ).toThrow();
    const je = postPurchaseEntry({
      date: DATE,
      total: 250,
      paymentType: "mixed",
      cashAmount: 100,
      creditAmount: 150,
      supplierAccountId: "2100-s1",
      walletAccountId: "1110",
      description: "مختلط",
      sourceId: "pur-4",
    });
    expect(je.lines).toContainEqual({ accountId: "1110", debit: 0, credit: 100 });
    expect(je.lines).toContainEqual({ accountId: "2100-s1", debit: 0, credit: 150 });
  });
});

describe("postOpeningBalances", () => {
  it("ينشئ قيداً متوازناً ويوازن الفرق عبر حساب الأرصدة الافتتاحية", () => {
    const je = postOpeningBalances({
      date: DATE,
      capital: 1000,
      wallets: [{ accountId: "1110", amount: 1500 }],
      customers: [{ accountId: "1300-c1", amount: 500 }],
      suppliers: [{ accountId: "2100-s1", amount: 300 }],
      inventory: [{ productId: "p1", qty: 10, cost: 5 }],
    });
    const dr = je.lines.reduce((s, l) => s + l.debit, 0);
    const cr = je.lines.reduce((s, l) => s + l.credit, 0);
    expect(dr).toBe(cr);
    // أصول 1500+500+50 = 2050، التزامات وحقوق 1000+300 = 1300 → الفرق 750 دائن على 9999
    expect(je.lines).toContainEqual({ accountId: ACCOUNT_CODES.OPENING, debit: 0, credit: 750 });
  });

  it("يستبدل القيد الافتتاحي السابق بدل مضاعفته", () => {
    const opts = {
      date: DATE,
      capital: 1000,
      wallets: [{ accountId: "1110", amount: 1000 }],
      customers: [],
      suppliers: [],
      inventory: [],
    };
    postOpeningBalances(opts);
    postOpeningBalances(opts);
    const openings = journalStore.get().filter((e) => e.source === "opening");
    expect(openings).toHaveLength(1);
  });
});
