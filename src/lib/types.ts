export type AccountType = "asset" | "liability" | "equity" | "revenue" | "expense";
export type NormalBalance = "debit" | "credit";

export interface Account {
  id: string;
  code: string;
  nameAr: string;
  type: AccountType;
  normalBalance: NormalBalance;
  parentId: string | null;
  isParent?: boolean;
  system?: boolean; // cannot be deleted/renamed structurally
}

export interface JournalLine {
  accountId: string;
  debit: number;
  credit: number;
}

export type JournalSource = "sale" | "purchase" | "voucher" | "opening" | "manual";

export interface JournalEntry {
  id: string;
  date: string; // ISO (YYYY-MM-DD)
  reference: string;
  source: JournalSource;
  description: string;
  lines: JournalLine[];
  sourceId?: string;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  unit: string;
  cost: number;
  price: number;
  openingQty: number;
}

export interface Party {
  id: string;
  name: string;
  phone: string;
  accountId: string;
  openingBalance: number;
}

export interface Wallet {
  id: string;
  name: string;
  accountId: string;
  openingBalance: number;
}

export type Role = "Admin" | "Accountant" | "Cashier" | "Viewer";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}

export interface InvoiceItem {
  productId: string;
  qty: number;
  price: number; // unit price at sale
  cost: number; // unit cost captured at sale
}

export type PaymentType = "cash" | "credit" | "mixed";

export interface SalesInvoice {
  id: string;
  reference: string;
  date: string;
  items: InvoiceItem[];
  discount: number;
  subtotal: number;
  total: number;
  paymentType: PaymentType;
  cashAmount: number;
  creditAmount: number;
  customerId?: string;
  walletId: string; // for cash portion
  tableNo?: number;
  journalEntryId: string;
}

export interface PurchaseInvoice {
  id: string;
  reference: string;
  date: string;
  supplierId: string;
  walletId: string;
  items: InvoiceItem[];
  discount: number;
  subtotal: number;
  total: number;
  paymentType: PaymentType;
  cashAmount: number;
  creditAmount: number;
  journalEntryId: string;
}

export type VoucherType = "receipt" | "pay_supplier" | "pay_expense" | "withdrawal" | "transfer";

export interface Voucher {
  id: string;
  reference: string;
  date: string;
  type: VoucherType;
  amount: number;
  walletId?: string;
  fromWalletId?: string;
  toWalletId?: string;
  partyId?: string;
  expenseAccountId?: string;
  notes: string;
  journalEntryId: string;
}

export interface Settings {
  cafeName: string;
  currency: string;
  fiscalStart: string; // ISO (YYYY-MM-DD)
  lowStockThreshold: number;
  openingBalancesLocked: boolean;
}
