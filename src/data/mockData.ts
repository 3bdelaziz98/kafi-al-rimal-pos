import type { Category, Product, Party, Wallet, User, Settings } from "@/lib/types";

export const SEED_CATEGORIES: Category[] = [
  { id: "cat-hot", name: "مشروبات ساخنة" },
  { id: "cat-cold", name: "مشروبات باردة" },
  { id: "cat-sweet", name: "حلويات" },
];

export const SEED_PRODUCTS: Product[] = [
  {
    id: "p1",
    name: "قهوة عربية",
    categoryId: "cat-hot",
    unit: "كوب",
    cost: 5,
    price: 15,
    openingQty: 100,
  },
  {
    id: "p2",
    name: "كابتشينو",
    categoryId: "cat-hot",
    unit: "كوب",
    cost: 8,
    price: 20,
    openingQty: 100,
  },
  {
    id: "p3",
    name: "شاي أخضر",
    categoryId: "cat-hot",
    unit: "كوب",
    cost: 3,
    price: 10,
    openingQty: 150,
  },
  {
    id: "p4",
    name: "كيكة شوكولاتة",
    categoryId: "cat-sweet",
    unit: "قطعة",
    cost: 12,
    price: 30,
    openingQty: 50,
  },
  {
    id: "p5",
    name: "عصير برتقال",
    categoryId: "cat-cold",
    unit: "كوب",
    cost: 7,
    price: 18,
    openingQty: 80,
  },
];

export const SEED_CUSTOMERS: Party[] = [
  {
    id: "c1",
    name: "أحمد الخالدي",
    phone: "0599111222",
    accountId: "1300-c1",
    openingBalance: 500,
  },
  { id: "c2", name: "شركة النور", phone: "0598333444", accountId: "1300-c2", openingBalance: 1200 },
  { id: "c3", name: "سارة أبو علي", phone: "0597555666", accountId: "1300-c3", openingBalance: 0 },
];

export const SEED_SUPPLIERS: Party[] = [
  {
    id: "s1",
    name: "مورد القهوة الذهبية",
    phone: "0592777888",
    accountId: "2100-s1",
    openingBalance: 800,
  },
  {
    id: "s2",
    name: "شركة المشروبات",
    phone: "0591999000",
    accountId: "2100-s2",
    openingBalance: 300,
  },
];

export const SEED_WALLETS: Wallet[] = [
  { id: "w-cash", name: "صندوق المبيعات", accountId: "1110", openingBalance: 2000 },
  { id: "w-click", name: "محفظة كليك", accountId: "1210", openingBalance: 500 },
];

export const SEED_USERS: User[] = [
  { id: "u-admin", name: "المدير", email: "admin@cafe.ps", password: "admin123", role: "Admin" },
  {
    id: "u-acc",
    name: "المحاسب",
    email: "accountant@cafe.ps",
    password: "acc123",
    role: "Accountant",
  },
  { id: "u-cash", name: "الكاشير", email: "cashier@cafe.ps", password: "cash123", role: "Cashier" },
  { id: "u-view", name: "المشاهد", email: "viewer@cafe.ps", password: "view123", role: "Viewer" },
];

function todayDDMMYYYY(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export const SEED_SETTINGS: Settings = {
  cafeName: "كافي الرمال",
  currency: "ILS",
  fiscalStart: `01/01/${new Date().getFullYear()}`,
  lowStockThreshold: 5,
  openingBalancesLocked: false,
};

export const _today = todayDDMMYYYY;
