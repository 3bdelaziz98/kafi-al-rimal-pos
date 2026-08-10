import { ddmmFromDate, todayDDMMYYYY, uid } from "./formatters";
import {
  journalStore,
  accountsStore,
  getAccount,
  syncDynamicAccounts,
  productsStore,
  settingsStore,
  salesStore,
  purchasesStore,
} from "./appStore";
import { ACCOUNT_CODES } from "@/data/accounts";
import type { JournalEntry, JournalLine, JournalSource } from "./types";

const round = (n: number) => Math.round(n * 100) / 100;

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateJournalEntry(lines: JournalLine[]): ValidationResult {
  if (!lines || lines.length < 2)
    return { valid: false, error: "يجب أن يحتوي القيد على سطرين على الأقل" };
  for (const l of lines) {
    if (l.debit < 0 || l.credit < 0) return { valid: false, error: "القيم لا يمكن أن تكون سالبة" };
    if (l.debit > 0 && l.credit > 0)
      return { valid: false, error: "لا يمكن أن يحتوي السطر على مدين ودائن معاً" };
    if (l.debit === 0 && l.credit === 0) return { valid: false, error: "لا يُسمح بسطر بقيمة صفر" };
    if (!l.accountId) return { valid: false, error: "اختر الحساب لكل سطر" };
  }
  const dr = round(lines.reduce((s, l) => s + (l.debit || 0), 0));
  const cr = round(lines.reduce((s, l) => s + (l.credit || 0), 0));
  if (dr !== cr)
    return {
      valid: false,
      error: `القيد غير متوازن — مدين ${dr.toFixed(2)} ≠ دائن ${cr.toFixed(2)}`,
    };
  return { valid: true };
}

function refPrefix(source: JournalSource): string {
  switch (source) {
    case "sale":
      return "";
    case "purchase":
      return "PUR-";
    case "voucher":
      return "VCH-";
    case "manual":
      return "MJE-";
    case "opening":
      return "OPN-";
  }
}

export function nextReference(source: JournalSource, date: string): string {
  if (source === "opening") return "OPN-001";
  const ddmm = ddmmFromDate(date);
  const prefix = refPrefix(source);
  const existing = journalStore
    .get()
    .filter((e) => e.source === source && ddmmFromDate(e.date) === ddmm);
  // Use max existing suffix + 1 (not count + 1) so deletions never cause duplicates.
  let max = 0;
  for (const e of existing) {
    const m = /-(\d+)$/.exec(e.reference);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${ddmm}-${max + 1}`;
}

export interface CreateEntryInput {
  date?: string;
  source: JournalSource;
  description: string;
  lines: JournalLine[];
  sourceId?: string;
  /** Keeps the original reference when re-posting an edited invoice/voucher. */
  reference?: string;
}

export function createEntry(input: CreateEntryInput): JournalEntry {
  syncDynamicAccounts();
  const date = input.date || todayDDMMYYYY();
  const validation = validateJournalEntry(input.lines);
  if (!validation.valid) throw new Error(validation.error);
  const entry: JournalEntry = {
    id: uid("je-"),
    date,
    reference: input.reference || nextReference(input.source, date),
    source: input.source,
    description: input.description,
    lines: input.lines.map((l) => ({
      accountId: l.accountId,
      debit: round(l.debit || 0),
      credit: round(l.credit || 0),
    })),
    sourceId: input.sourceId,
    createdAt: Date.now(),
  };
  journalStore.set((prev) => [...prev, entry]);
  return entry;
}

export function deleteEntry(id: string) {
  journalStore.set((prev) => prev.filter((e) => e.id !== id));
}

export function getEntryBySourceId(sourceId: string): JournalEntry | undefined {
  return journalStore.get().find((e) => e.sourceId === sourceId);
}

/* ===== Balances ===== */

export function getBalance(accountId: string): number {
  const acc = getAccount(accountId);
  if (!acc) return 0;
  let dr = 0,
    cr = 0;
  for (const e of journalStore.get()) {
    for (const l of e.lines) {
      if (l.accountId === accountId) {
        dr += l.debit;
        cr += l.credit;
      }
    }
  }
  // include children for parent accounts
  if (acc.isParent) {
    const children = accountsStore.get().filter((a) => a.parentId === accountId);
    let sum = round(dr - cr) * (acc.normalBalance === "debit" ? 1 : -1);
    for (const c of children) sum += getBalance(c.id);
    return round(sum);
  }
  const raw = dr - cr;
  return round(acc.normalBalance === "debit" ? raw : -raw);
}

export interface StatementLine {
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  running: number;
  entryId: string;
}

export function getAccountStatement(accountId: string): StatementLine[] {
  const acc = getAccount(accountId);
  if (!acc) return [];
  const sign = acc.normalBalance === "debit" ? 1 : -1;
  const entries = [...journalStore.get()].sort((a, b) => a.createdAt - b.createdAt);
  let run = 0;
  const result: StatementLine[] = [];
  for (const e of entries) {
    for (const l of e.lines) {
      if (l.accountId === accountId) {
        run += sign * (l.debit - l.credit);
        result.push({
          date: e.date,
          reference: e.reference,
          description: e.description,
          debit: l.debit,
          credit: l.credit,
          running: round(run),
          entryId: e.id,
        });
      }
    }
  }
  return result;
}

/* ===== Inventory ===== */

export function getStockQty(productId: string): number {
  const p = productsStore.get().find((x) => x.id === productId);
  if (!p) return 0;
  let qty = p.openingQty;
  for (const s of salesStore.get()) {
    for (const i of s.items) if (i.productId === productId) qty -= i.qty;
  }
  for (const pu of purchasesStore.get()) {
    for (const i of pu.items) if (i.productId === productId) qty += i.qty;
  }
  return qty;
}

export function getInventoryValue(): number {
  let total = 0;
  for (const p of productsStore.get()) {
    total += getStockQty(p.id) * p.cost;
  }
  return round(total);
}

export function isLowStock(productId: string): boolean {
  return getStockQty(productId) <= settingsStore.get().lowStockThreshold;
}

/* ===== Templates ===== */

export interface SaleTemplateInput {
  date: string;
  total: number;
  totalCost: number;
  paymentType: "cash" | "credit" | "mixed";
  cashAmount: number;
  creditAmount: number;
  customerAccountId?: string;
  walletAccountId: string;
  description: string;
  sourceId: string;
  reference?: string;
}

export function postSaleEntry(i: SaleTemplateInput) {
  const lines: JournalLine[] = [];
  if (i.paymentType === "cash") {
    lines.push({ accountId: i.walletAccountId, debit: i.total, credit: 0 });
  } else if (i.paymentType === "credit") {
    if (!i.customerAccountId) throw new Error("اختر العميل");
    lines.push({ accountId: i.customerAccountId, debit: i.total, credit: 0 });
  } else {
    if (round(i.cashAmount + i.creditAmount) !== round(i.total))
      throw new Error("النقد + الآجل يجب أن يساوي الإجمالي");
    if (!i.customerAccountId) throw new Error("اختر العميل للدفع المختلط");
    lines.push({ accountId: i.walletAccountId, debit: i.cashAmount, credit: 0 });
    lines.push({ accountId: i.customerAccountId, debit: i.creditAmount, credit: 0 });
  }
  lines.push({ accountId: ACCOUNT_CODES.SALES_REV, debit: 0, credit: i.total });
  if (i.totalCost > 0) {
    lines.push({ accountId: ACCOUNT_CODES.COGS, debit: i.totalCost, credit: 0 });
    lines.push({ accountId: ACCOUNT_CODES.INVENTORY, debit: 0, credit: i.totalCost });
  }
  return createEntry({
    date: i.date,
    source: "sale",
    description: i.description,
    lines,
    sourceId: i.sourceId,
    reference: i.reference,
  });
}

export interface PurchaseTemplateInput {
  date: string;
  total: number;
  paymentType: "cash" | "credit" | "mixed";
  cashAmount: number;
  creditAmount: number;
  supplierAccountId: string;
  walletAccountId: string;
  description: string;
  sourceId: string;
  reference?: string;
}

export function postPurchaseEntry(i: PurchaseTemplateInput) {
  const lines: JournalLine[] = [{ accountId: ACCOUNT_CODES.INVENTORY, debit: i.total, credit: 0 }];
  if (i.paymentType === "cash") {
    lines.push({ accountId: i.walletAccountId, debit: 0, credit: i.total });
  } else if (i.paymentType === "credit") {
    lines.push({ accountId: i.supplierAccountId, debit: 0, credit: i.total });
  } else {
    if (round(i.cashAmount + i.creditAmount) !== round(i.total))
      throw new Error("النقد + الآجل يجب أن يساوي الإجمالي");
    lines.push({ accountId: i.walletAccountId, debit: 0, credit: i.cashAmount });
    lines.push({ accountId: i.supplierAccountId, debit: 0, credit: i.creditAmount });
  }
  return createEntry({
    date: i.date,
    source: "purchase",
    description: i.description,
    lines,
    sourceId: i.sourceId,
    reference: i.reference,
  });
}

export function postOpeningBalances(opts: {
  date: string;
  capital: number;
  wallets: { accountId: string; amount: number }[];
  customers: { accountId: string; amount: number }[];
  suppliers: { accountId: string; amount: number }[];
  inventory: { productId: string; qty: number; cost: number }[];
}) {
  syncDynamicAccounts();
  // remove existing opening entry
  journalStore.set((p) => p.filter((e) => e.source !== "opening"));
  const lines: JournalLine[] = [];
  let assets = 0,
    liabEq = 0;
  if (opts.capital > 0) {
    lines.push({ accountId: ACCOUNT_CODES.CAPITAL, debit: 0, credit: opts.capital });
    liabEq += opts.capital;
  }
  for (const w of opts.wallets)
    if (w.amount > 0) {
      lines.push({ accountId: w.accountId, debit: w.amount, credit: 0 });
      assets += w.amount;
    }
  for (const c of opts.customers)
    if (c.amount > 0) {
      lines.push({ accountId: c.accountId, debit: c.amount, credit: 0 });
      assets += c.amount;
    }
  for (const s of opts.suppliers)
    if (s.amount > 0) {
      lines.push({ accountId: s.accountId, debit: 0, credit: s.amount });
      liabEq += s.amount;
    }
  const invTotal = opts.inventory.reduce((sum, x) => sum + x.qty * x.cost, 0);
  if (invTotal > 0) {
    lines.push({ accountId: ACCOUNT_CODES.INVENTORY, debit: invTotal, credit: 0 });
    assets += invTotal;
  }
  // balance using OPEN account
  const diff = round(assets - liabEq);
  if (diff > 0) lines.push({ accountId: ACCOUNT_CODES.OPENING, debit: 0, credit: diff });
  else if (diff < 0) lines.push({ accountId: ACCOUNT_CODES.OPENING, debit: -diff, credit: 0 });
  return createEntry({
    date: opts.date,
    source: "opening",
    description: "الأرصدة الافتتاحية",
    lines,
  });
}
