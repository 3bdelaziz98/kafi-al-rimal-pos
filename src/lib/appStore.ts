import { createStore } from "./storage";
import { SEED_ACCOUNTS } from "@/data/accounts";
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_CUSTOMERS,
  SEED_SUPPLIERS,
  SEED_WALLETS,
  SEED_USERS,
  SEED_SETTINGS,
} from "@/data/mockData";
import type {
  Account,
  Category,
  Product,
  Party,
  Wallet,
  User,
  Settings,
  JournalEntry,
  SalesInvoice,
  PurchaseInvoice,
  Voucher,
} from "./types";

const NS = "cafe-alramal";
const K = (k: string) => `${NS}/${k}`;

export const accountsStore = createStore<Account[]>(K("accounts"), SEED_ACCOUNTS);
export const categoriesStore = createStore<Category[]>(K("categories"), SEED_CATEGORIES);
export const productsStore = createStore<Product[]>(K("products"), SEED_PRODUCTS);
export const customersStore = createStore<Party[]>(K("customers"), SEED_CUSTOMERS);
export const suppliersStore = createStore<Party[]>(K("suppliers"), SEED_SUPPLIERS);
export const walletsStore = createStore<Wallet[]>(K("wallets"), SEED_WALLETS);
export const usersStore = createStore<User[]>(K("users"), SEED_USERS);
export const settingsStore = createStore<Settings>(K("settings"), SEED_SETTINGS);
export const journalStore = createStore<JournalEntry[]>(K("journal"), []);
export const salesStore = createStore<SalesInvoice[]>(K("sales"), []);
export const purchasesStore = createStore<PurchaseInvoice[]>(K("purchases"), []);
export const vouchersStore = createStore<Voucher[]>(K("vouchers"), []);
export const currentUserStore = createStore<{ userId: string | null }>(K("session"), {
  userId: null,
});

/**
 * ترحيلات البيانات المخزنة من إصدارات أقدم. تعمل عند الإقلاع، ويجب استدعاؤها
 * أيضاً بعد استيراد نسخة احتياطية (فقد تكون مصدَّرة قبل هذه الإصلاحات).
 * (محول التاريخ محلي هنا لتجنب استيراد formatters — الذي يستورد هذا الملف.)
 */
export function runDataMigrations() {
  // 1) ضمان وجود كل المنتجات المزروعة (تُعاد أي منتجات حُذفت أو لم تُخزَّن سابقاً)
  const existing = productsStore.get();
  const ids = new Set(existing.map((p) => p.id));
  const missing = SEED_PRODUCTS.filter((p) => !ids.has(p.id));
  if (missing.length > 0) productsStore.set([...existing, ...missing]);

  // 2) حساب تكلفة البضاعة (5000) حساب ترحيل لا أب — وسمه كأب كان يخفيه
  //    من ميزان المراجعة وقائمة الدخل
  const accounts = accountsStore.get();
  const cogs = accounts.find((a) => a.id === "5000");
  const hasChildren = accounts.some((a) => a.parentId === "5000");
  if (cogs?.isParent && !hasChildren) {
    accountsStore.set(accounts.map((a) => (a.id === "5000" ? { ...a, isParent: false } : a)));
  }

  // 3) التواريخ كانت DD/MM/YYYY؛ الصيغة الداخلية الآن ISO (YYYY-MM-DD)
  const LEGACY_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const toISO = (d: string) => {
    const m = LEGACY_RE.exec(d);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : d;
  };
  const migrateDates = <T extends { date: string }>(store: {
    get: () => T[];
    set: (v: T[]) => void;
  }) => {
    const items = store.get();
    if (items.some((x) => LEGACY_RE.test(x.date))) {
      store.set(items.map((x) => ({ ...x, date: toISO(x.date) })));
    }
  };
  migrateDates(journalStore);
  migrateDates(salesStore);
  migrateDates(purchasesStore);
  migrateDates(vouchersStore);
  const s = settingsStore.get();
  if (LEGACY_RE.test(s.fiscalStart)) {
    settingsStore.set({ ...s, fiscalStart: toISO(s.fiscalStart) });
  }
}

runDataMigrations();

/** Ensures dynamic accounts exist for customers/suppliers/wallets. */
export function syncDynamicAccounts() {
  const accounts = accountsStore.get();
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const additions: Account[] = [];
  const renames = new Map<string, string>();

  const reconcile = (
    accountId: string,
    name: string,
    defaults: Omit<Account, "id" | "code" | "nameAr">,
  ) => {
    const existing = byId.get(accountId);
    if (!existing) {
      additions.push({ id: accountId, code: accountId, nameAr: name, ...defaults });
    } else if (existing.nameAr !== name) {
      renames.set(accountId, name);
    }
  };

  for (const c of customersStore.get()) {
    reconcile(c.accountId, c.name, {
      type: "asset",
      normalBalance: "debit",
      parentId: "1300",
    });
  }
  for (const s of suppliersStore.get()) {
    reconcile(s.accountId, s.name, {
      type: "liability",
      normalBalance: "credit",
      parentId: "2100",
    });
  }
  for (const w of walletsStore.get()) {
    reconcile(w.accountId, w.name, {
      type: "asset",
      normalBalance: "debit",
      parentId: "1200",
    });
  }

  if (additions.length === 0 && renames.size === 0) return;
  const next = accounts.map((a) => (renames.has(a.id) ? { ...a, nameAr: renames.get(a.id)! } : a));
  if (additions.length > 0) next.push(...additions);
  accountsStore.set(next);
}

export function getAccount(id: string): Account | undefined {
  return accountsStore.get().find((a) => a.id === id);
}

export function getAllAccounts(): Account[] {
  return accountsStore.get();
}
