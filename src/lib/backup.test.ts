import { describe, it, expect, beforeEach } from "vitest";
import { resetStores } from "@/testing/resetStores";
import { journalStore, salesStore, accountsStore, settingsStore } from "@/lib/appStore";
import { createBackup, restoreBackup } from "./backup";
import { postSaleEntry } from "./journalEngine";

beforeEach(() => {
  resetStores();
});

function makeSale() {
  return postSaleEntry({
    date: "2026-03-15",
    total: 100,
    totalCost: 40,
    paymentType: "cash",
    cashAmount: 100,
    creditAmount: 0,
    walletAccountId: "1110",
    description: "بيع",
    sourceId: "inv-1",
  });
}

describe("createBackup / restoreBackup", () => {
  it("يستعيد نسخة مطابقة للبيانات الحالية", () => {
    makeSale();
    const backup = JSON.stringify(createBackup());
    journalStore.set([]);
    const r = restoreBackup(backup);
    expect(r.ok).toBe(true);
    expect(journalStore.get()).toHaveLength(1);
  });

  it("يرفض ملفات غير صالحة برسائل عربية", () => {
    expect(restoreBackup("ليس json").ok).toBe(false);
    expect(restoreBackup("{}").ok).toBe(false);
    expect(restoreBackup(JSON.stringify({ app: "آخر", version: 1, data: {} })).ok).toBe(false);
  });

  it("يرفض قسم settings إذا كان null", () => {
    const backup = createBackup();
    const tampered = { ...backup, data: { ...backup.data, settings: null } };
    expect(restoreBackup(JSON.stringify(tampered)).ok).toBe(false);
  });

  it("يشغّل الترحيلات على النسخ القديمة: تواريخ DD/MM/YYYY وحساب التكلفة كأب", () => {
    makeSale();
    const backup = createBackup();
    // محاكاة نسخة مصدَّرة قبل الإصلاحات
    const legacy = {
      ...backup,
      data: {
        ...backup.data,
        journal: (backup.data.journal as { date: string }[]).map((e) => ({
          ...e,
          date: "15/03/2026",
        })),
        settings: { ...(backup.data.settings as object), fiscalStart: "01/01/2026" },
        accounts: (backup.data.accounts as { id: string; isParent?: boolean }[]).map((a) =>
          a.id === "5000" ? { ...a, isParent: true } : a,
        ),
      },
    };
    const r = restoreBackup(JSON.stringify(legacy));
    expect(r.ok).toBe(true);
    // التواريخ رُحّلت إلى ISO
    expect(journalStore.get()[0].date).toBe("2026-03-15");
    expect(settingsStore.get().fiscalStart).toBe("2026-01-01");
    // حساب التكلفة عاد حساب ترحيل
    expect(accountsStore.get().find((a) => a.id === "5000")?.isParent).toBeFalsy();
    expect(salesStore.get()).toBeDefined();
  });
});
