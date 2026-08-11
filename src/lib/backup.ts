import {
  accountsStore,
  categoriesStore,
  productsStore,
  customersStore,
  suppliersStore,
  walletsStore,
  usersStore,
  settingsStore,
  journalStore,
  salesStore,
  purchasesStore,
  vouchersStore,
  runDataMigrations,
} from "./appStore";

const BACKUP_APP_ID = "cafe-alramal";
// v2: التواريخ داخلياً ISO (نسخ v1 القديمة تُرحَّل تلقائياً عند الاستيراد)
const BACKUP_VERSION = 2;

// Every persisted store except the login session. Also the future contract for
// migrating local data to a real backend.
const STORES = {
  accounts: accountsStore,
  categories: categoriesStore,
  products: productsStore,
  customers: customersStore,
  suppliers: suppliersStore,
  wallets: walletsStore,
  users: usersStore,
  settings: settingsStore,
  journal: journalStore,
  sales: salesStore,
  purchases: purchasesStore,
  vouchers: vouchersStore,
} as const;

type StoreKey = keyof typeof STORES;

export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  data: Record<StoreKey, unknown>;
}

export function createBackup(): BackupFile {
  const data = {} as Record<StoreKey, unknown>;
  for (const key of Object.keys(STORES) as StoreKey[]) {
    data[key] = STORES[key].get();
  }
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function downloadBackup() {
  const json = JSON.stringify(createBackup(), null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cafe-alramal-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export type RestoreResult = { ok: true } | { ok: false; error: string };

export function restoreBackup(raw: string): RestoreResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "الملف ليس بصيغة JSON صالحة" };
  }
  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, error: "محتوى الملف غير صالح" };
  }
  const b = parsed as Partial<BackupFile>;
  if (b.app !== BACKUP_APP_ID || typeof b.data !== "object" || b.data === null) {
    return { ok: false, error: "الملف ليس نسخة احتياطية لهذا النظام" };
  }
  if (typeof b.version !== "number" || b.version > BACKUP_VERSION) {
    return { ok: false, error: "إصدار النسخة الاحتياطية غير مدعوم" };
  }
  const data = b.data as Record<string, unknown>;
  for (const key of Object.keys(STORES) as StoreKey[]) {
    if (!(key in data)) {
      return { ok: false, error: `النسخة الاحتياطية ناقصة — لا يوجد قسم "${key}"` };
    }
    const value = data[key];
    const valid =
      key === "settings" ? typeof value === "object" && value !== null : Array.isArray(value);
    if (!valid) {
      return { ok: false, error: `بيانات قسم "${key}" غير صالحة` };
    }
  }
  // validation passed — replace all stores
  for (const key of Object.keys(STORES) as StoreKey[]) {
    (STORES[key] as { set: (v: unknown) => void }).set(data[key]);
  }
  // النسخة قد تكون مصدَّرة قبل إصلاحات لاحقة (تواريخ ISO، حساب التكلفة…) —
  // نعيد تشغيل الترحيلات عليها كما لو أنها بيانات قديمة عند الإقلاع
  runDataMigrations();
  return { ok: true };
}
