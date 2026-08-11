import {
  vouchersStore,
  customersStore,
  suppliersStore,
  walletsStore,
  accountsStore,
} from "@/lib/appStore";
import { createEntry, deleteEntry } from "@/lib/journalEngine";
import { ACCOUNT_CODES } from "@/data/accounts";
import { uid, todayDDMMYYYY } from "@/lib/formatters";
import { voucherDraftSchema, firstIssueMessage } from "@/lib/schemas";
import type { JournalLine, Voucher, VoucherType } from "@/lib/types";

/** طبقة الوصول لبيانات السندات — تُستبدل بـ API لاحقاً دون تغيير المكونات. */

export const VOUCHER_TYPE_LABEL: Record<VoucherType, string> = {
  receipt: "قبض",
  pay_supplier: "صرف مورد",
  pay_expense: "مصروف",
  withdrawal: "مسحوبات",
  transfer: "تحويل",
};

export interface VoucherDraft {
  type: VoucherType;
  amount: number;
  partyId?: string;
  walletId?: string;
  fromWalletId?: string;
  toWalletId?: string;
  expenseAccountId?: string;
  notes: string;
}

export type SaveVoucherResult = { ok: true; voucher: Voucher } | { ok: false; error: string };

export function saveVoucher(draft: VoucherDraft): SaveVoucherResult {
  // التحقق البنيوي وقواعد العمل المستقلة — نفس المخطط سيتحقق على الخادم لاحقاً
  const parsed = voucherDraftSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) };

  const wallets = walletsStore.get();
  const lines: JournalLine[] = [];
  let description = "سند";
  const voucher: Voucher = {
    id: uid("vch-"),
    reference: "",
    date: todayDDMMYYYY(),
    type: draft.type,
    amount: draft.amount,
    notes: draft.notes,
    journalEntryId: "",
  };

  if (draft.type === "receipt") {
    const customer = customersStore.get().find((c) => c.id === draft.partyId);
    const wallet = wallets.find((w) => w.id === draft.walletId);
    if (!customer || !wallet) return { ok: false, error: "اختر العميل والصندوق" };
    lines.push({ accountId: wallet.accountId, debit: draft.amount, credit: 0 });
    lines.push({ accountId: customer.accountId, debit: 0, credit: draft.amount });
    description = `سند قبض من ${customer.name}`;
    voucher.partyId = customer.id;
    voucher.walletId = wallet.id;
  } else if (draft.type === "pay_supplier") {
    const supplier = suppliersStore.get().find((s) => s.id === draft.partyId);
    const wallet = wallets.find((w) => w.id === draft.walletId);
    if (!supplier || !wallet) return { ok: false, error: "اختر المورد والصندوق" };
    lines.push({ accountId: supplier.accountId, debit: draft.amount, credit: 0 });
    lines.push({ accountId: wallet.accountId, debit: 0, credit: draft.amount });
    description = `سند دفع إلى ${supplier.name}`;
    voucher.partyId = supplier.id;
    voucher.walletId = wallet.id;
  } else if (draft.type === "pay_expense") {
    const wallet = wallets.find((w) => w.id === draft.walletId);
    if (!wallet) return { ok: false, error: "اختر الصندوق" };
    if (!draft.expenseAccountId) return { ok: false, error: "اختر حساب المصروف" };
    lines.push({ accountId: draft.expenseAccountId, debit: draft.amount, credit: 0 });
    lines.push({ accountId: wallet.accountId, debit: 0, credit: draft.amount });
    const accName = accountsStore.get().find((a) => a.id === draft.expenseAccountId)?.nameAr;
    description = `صرف ${accName ?? ""}`.trim();
    voucher.walletId = wallet.id;
    voucher.expenseAccountId = draft.expenseAccountId;
  } else if (draft.type === "withdrawal") {
    const wallet = wallets.find((w) => w.id === draft.walletId);
    if (!wallet) return { ok: false, error: "اختر الصندوق" };
    lines.push({ accountId: ACCOUNT_CODES.WITHDRAWAL, debit: draft.amount, credit: 0 });
    lines.push({ accountId: wallet.accountId, debit: 0, credit: draft.amount });
    description = "مسحوبات المالك";
    voucher.walletId = wallet.id;
  } else {
    // transfer
    if (draft.fromWalletId === draft.toWalletId)
      return { ok: false, error: "اختر محفظتين مختلفتين" };
    const from = wallets.find((w) => w.id === draft.fromWalletId);
    const to = wallets.find((w) => w.id === draft.toWalletId);
    if (!from || !to) return { ok: false, error: "اختر المحفظتين" };
    lines.push({ accountId: to.accountId, debit: draft.amount, credit: 0 });
    lines.push({ accountId: from.accountId, debit: 0, credit: draft.amount });
    description = `تحويل من ${from.name} إلى ${to.name}`;
    voucher.fromWalletId = from.id;
    voucher.toWalletId = to.id;
  }

  try {
    const je = createEntry({
      date: voucher.date,
      source: "voucher",
      description: description + (draft.notes ? ` — ${draft.notes}` : ""),
      lines,
      sourceId: voucher.id,
    });
    voucher.reference = je.reference;
    voucher.journalEntryId = je.id;
    vouchersStore.set((p) => [...p, voucher]);
    return { ok: true, voucher };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "فشل حفظ السند" };
  }
}

export function deleteVoucher(voucher: Voucher) {
  deleteEntry(voucher.journalEntryId);
  vouchersStore.set((p) => p.filter((x) => x.id !== voucher.id));
}
