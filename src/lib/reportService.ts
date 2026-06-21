import { accountsStore, journalStore, productsStore } from "./appStore";
import { getBalance, getStockQty } from "./journalEngine";
import { parseDDMMYYYY } from "./formatters";
import type { Account, JournalEntry } from "./types";

const round = (n: number) => Math.round(n * 100) / 100;

export function filterByDateRange(
  entries: JournalEntry[],
  from?: string,
  to?: string,
): JournalEntry[] {
  if (!from && !to) return entries;
  const f = from ? parseDDMMYYYY(from) : null;
  const t = to ? parseDDMMYYYY(to) : null;
  return entries.filter((e) => {
    const d = parseDDMMYYYY(e.date);
    if (!d) return false;
    if (f && d < f) return false;
    if (t && d > t) return false;
    return true;
  });
}

export interface TrialRow {
  account: Account;
  debit: number;
  credit: number;
}

export function trialBalance(): {
  rows: TrialRow[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
} {
  const rows: TrialRow[] = [];
  let td = 0,
    tc = 0;
  for (const a of accountsStore.get()) {
    if (a.isParent) continue;
    let dr = 0,
      cr = 0;
    for (const e of journalStore.get())
      for (const l of e.lines)
        if (l.accountId === a.id) {
          dr += l.debit;
          cr += l.credit;
        }
    const net = dr - cr;
    if (Math.abs(net) < 0.005) continue;
    if (net > 0) {
      rows.push({ account: a, debit: round(net), credit: 0 });
      td += net;
    } else {
      rows.push({ account: a, debit: 0, credit: round(-net) });
      tc += -net;
    }
  }
  return {
    rows,
    totalDebit: round(td),
    totalCredit: round(tc),
    balanced: Math.abs(td - tc) < 0.01,
  };
}

export function incomeStatement() {
  const revs = accountsStore.get().filter((a) => a.type === "revenue" && !a.isParent);
  const exps = accountsStore.get().filter((a) => a.type === "expense" && !a.isParent);
  const revRows = revs
    .map((a) => ({ account: a, balance: getBalance(a.id) }))
    .filter((r) => r.balance !== 0);
  const expRows = exps
    .map((a) => ({ account: a, balance: getBalance(a.id) }))
    .filter((r) => r.balance !== 0);
  const totalRev = round(revRows.reduce((s, r) => s + r.balance, 0));
  const totalExp = round(expRows.reduce((s, r) => s + r.balance, 0));
  return { revRows, expRows, totalRev, totalExp, net: round(totalRev - totalExp) };
}

export function balanceSheet() {
  const assets = accountsStore
    .get()
    .filter((a) => a.type === "asset" && !a.isParent)
    .map((a) => ({ account: a, balance: getBalance(a.id) }))
    .filter((r) => r.balance !== 0);
  const liabs = accountsStore
    .get()
    .filter((a) => a.type === "liability" && !a.isParent)
    .map((a) => ({ account: a, balance: getBalance(a.id) }))
    .filter((r) => r.balance !== 0);
  const equity = accountsStore
    .get()
    .filter((a) => a.type === "equity" && !a.isParent)
    .map((a) => ({ account: a, balance: getBalance(a.id) }))
    .filter((r) => r.balance !== 0);
  const totalAssets = round(assets.reduce((s, r) => s + r.balance, 0));
  const totalLiabs = round(liabs.reduce((s, r) => s + r.balance, 0));
  const net = incomeStatement().net;
  const totalEquity = round(equity.reduce((s, r) => s + r.balance, 0) + net);
  return {
    assets,
    liabs,
    equity,
    net,
    totalAssets,
    totalLiabs,
    totalEquity,
    balanced: Math.abs(totalAssets - (totalLiabs + totalEquity)) < 0.01,
  };
}

export function inventoryReport() {
  const rows = productsStore.get().map((p) => {
    const qty = getStockQty(p.id);
    return { product: p, qty, value: round(qty * p.cost) };
  });
  const total = round(rows.reduce((s, r) => s + r.value, 0));
  return { rows, total };
}
