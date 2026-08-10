import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  vouchersStore,
  walletsStore,
  customersStore,
  suppliersStore,
  accountsStore,
} from "@/lib/appStore";
import { Card, PageHeader, Empty } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { formatCurrency, todayDDMMYYYY, uid } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getErrorMessage } from "@/lib/errors";
import { createEntry, deleteEntry, nextReference } from "@/lib/journalEngine";
import type { Voucher, VoucherType, JournalLine } from "@/lib/types";

export const Route = createFileRoute("/_app/vouchers")({
  component: VouchersPage,
});

const TYPE_LABEL: Record<VoucherType, string> = {
  receipt: "قبض",
  pay_supplier: "صرف مورد",
  pay_expense: "مصروف",
  withdrawal: "مسحوبات",
  transfer: "تحويل",
};

function VouchersPage() {
  const user = useCurrentUser();
  const vouchers = useStore(vouchersStore);
  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const wallets = useStore(walletsStore);
  const [tab, setTab] = useState<"all" | "receipt" | "spend" | "transfer">("all");
  const [openNew, setOpenNew] = useState(false);

  const canAdd = can(user?.role, "vouchers.add");
  const canDel = can(user?.role, "vouchers.editDelete");

  const filtered = vouchers
    .filter((v) => {
      if (tab === "all") return true;
      if (tab === "receipt") return v.type === "receipt";
      if (tab === "spend")
        return v.type === "pay_supplier" || v.type === "pay_expense" || v.type === "withdrawal";
      return v.type === "transfer";
    })
    .sort((a, b) => b.reference.localeCompare(a.reference));

  const partyName = (v: Voucher) => {
    if (v.partyId) {
      return (
        customers.find((c) => c.id === v.partyId)?.name ||
        suppliers.find((s) => s.id === v.partyId)?.name ||
        "-"
      );
    }
    if (v.fromWalletId)
      return `${wallets.find((w) => w.id === v.fromWalletId)?.name} → ${wallets.find((w) => w.id === v.toWalletId)?.name}`;
    return v.notes || "-";
  };

  const handleDelete = (v: Voucher) => {
    if (!confirm("حذف السند؟")) return;
    deleteEntry(v.journalEntryId);
    vouchersStore.set((p) => p.filter((x) => x.id !== v.id));
    toast.success("تم الحذف");
  };

  return (
    <div>
      <PageHeader
        title="السندات"
        action={
          canAdd && (
            <Button
              onClick={() => setOpenNew(true)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="ms-1 h-4 w-4" /> سند جديد
            </Button>
          )
        }
      />
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["all", "الكل"],
              ["receipt", "قبض"],
              ["spend", "صرف"],
              ["transfer", "تحويل"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-3 py-1.5 text-xs ${tab === k ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
            >
              {l}
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <Empty>لا توجد سندات</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-2 text-start">المرجع</th>
                  <th className="px-2 py-2 text-start">النوع</th>
                  <th className="px-2 py-2 text-start">الجهة</th>
                  <th className="px-2 py-2 text-end">المبلغ</th>
                  <th className="px-2 py-2 text-start">التاريخ</th>
                  {canDel && <th />}
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => (
                  <tr key={v.id} className="border-b border-border/60">
                    <td className="px-2 py-2 font-mono">{v.reference}</td>
                    <td className="px-2 py-2">
                      <span className="rounded-md bg-cafe-gold/15 px-2 py-0.5 text-xs">
                        {TYPE_LABEL[v.type]}
                      </span>
                    </td>
                    <td className="px-2 py-2">{partyName(v)}</td>
                    <td className="px-2 py-2 text-end font-semibold">{formatCurrency(v.amount)}</td>
                    <td className="px-2 py-2">{v.date}</td>
                    {canDel && (
                      <td className="px-2 py-2 text-end">
                        <button
                          onClick={() => handleDelete(v)}
                          className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {openNew && <NewVoucherDialog onClose={() => setOpenNew(false)} />}
    </div>
  );
}

function NewVoucherDialog({ onClose }: { onClose: () => void }) {
  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const wallets = useStore(walletsStore);
  const accounts = useStore(accountsStore);

  const [type, setType] = useState<VoucherType>("receipt");
  const [amount, setAmount] = useState(0);
  const [partyId, setPartyId] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id || "");
  const [fromWalletId, setFromWalletId] = useState(wallets[0]?.id || "");
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || "");
  const [expenseAccountId, setExpenseAccountId] = useState("6300");
  const [notes, setNotes] = useState("");

  const today = todayDDMMYYYY();
  const reference = useMemo(() => nextReference("voucher", today), [today]);

  const expenseAccounts = accounts.filter((a) => a.type === "expense" && !a.isParent);

  const onSave = () => {
    if (amount <= 0) {
      toast.error("أدخل المبلغ");
      return;
    }
    try {
      const lines: JournalLine[] = [];
      let desc = "سند";
      const voucher: Voucher = {
        id: uid("vch-"),
        reference,
        date: today,
        type,
        amount,
        notes,
        journalEntryId: "",
      };

      if (type === "receipt") {
        const customer = customers.find((c) => c.id === partyId);
        const wallet = wallets.find((w) => w.id === walletId);
        if (!customer || !wallet) {
          toast.error("اختر العميل والصندوق");
          return;
        }
        lines.push({ accountId: wallet.accountId, debit: amount, credit: 0 });
        lines.push({ accountId: customer.accountId, debit: 0, credit: amount });
        desc = `سند قبض من ${customer.name}`;
        voucher.partyId = customer.id;
        voucher.walletId = wallet.id;
      } else if (type === "pay_supplier") {
        const supplier = suppliers.find((s) => s.id === partyId);
        const wallet = wallets.find((w) => w.id === walletId);
        if (!supplier || !wallet) {
          toast.error("اختر المورد والصندوق");
          return;
        }
        lines.push({ accountId: supplier.accountId, debit: amount, credit: 0 });
        lines.push({ accountId: wallet.accountId, debit: 0, credit: amount });
        desc = `سند دفع إلى ${supplier.name}`;
        voucher.partyId = supplier.id;
        voucher.walletId = wallet.id;
      } else if (type === "pay_expense") {
        const wallet = wallets.find((w) => w.id === walletId);
        if (!wallet) {
          toast.error("اختر الصندوق");
          return;
        }
        lines.push({ accountId: expenseAccountId, debit: amount, credit: 0 });
        lines.push({ accountId: wallet.accountId, debit: 0, credit: amount });
        desc = `صرف ${accounts.find((a) => a.id === expenseAccountId)?.nameAr}`;
        voucher.walletId = wallet.id;
        voucher.expenseAccountId = expenseAccountId;
      } else if (type === "withdrawal") {
        const wallet = wallets.find((w) => w.id === walletId);
        if (!wallet) {
          toast.error("اختر الصندوق");
          return;
        }
        lines.push({ accountId: "3200", debit: amount, credit: 0 });
        lines.push({ accountId: wallet.accountId, debit: 0, credit: amount });
        desc = "مسحوبات المالك";
        voucher.walletId = wallet.id;
      } else if (type === "transfer") {
        if (fromWalletId === toWalletId) {
          toast.error("اختر محفظتين مختلفتين");
          return;
        }
        const from = wallets.find((w) => w.id === fromWalletId)!;
        const to = wallets.find((w) => w.id === toWalletId)!;
        lines.push({ accountId: to.accountId, debit: amount, credit: 0 });
        lines.push({ accountId: from.accountId, debit: 0, credit: amount });
        desc = `تحويل من ${from.name} إلى ${to.name}`;
        voucher.fromWalletId = from.id;
        voucher.toWalletId = to.id;
      }

      const je = createEntry({
        date: today,
        source: "voucher",
        description: desc + (notes ? ` — ${notes}` : ""),
        lines,
        sourceId: voucher.id,
      });
      voucher.reference = je.reference;
      voucher.journalEntryId = je.id;
      vouchersStore.set((p) => [...p, voucher]);
      toast.success(`تم حفظ السند ${je.reference}`);
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e, "فشل حفظ السند"));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-md max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>سند جديد</DialogTitle>
          <DialogDescription className="font-mono text-xs">{reference}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">نوع السند</Label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as VoucherType)}
              className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
            >
              <option value="receipt">قبض من عميل</option>
              <option value="pay_supplier">صرف لمورد</option>
              <option value="pay_expense">صرف مصروف</option>
              <option value="withdrawal">مسحوبات مالك</option>
              <option value="transfer">تحويل بين محافظ</option>
            </select>
          </div>

          {type === "receipt" && (
            <div>
              <Label className="text-xs">العميل</Label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                <option value="">— اختر —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {type === "pay_supplier" && (
            <div>
              <Label className="text-xs">المورد</Label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                <option value="">— اختر —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {type === "pay_expense" && (
            <div>
              <Label className="text-xs">حساب المصروف</Label>
              <select
                value={expenseAccountId}
                onChange={(e) => setExpenseAccountId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {expenseAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameAr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {type !== "transfer" && (
            <div>
              <Label className="text-xs">الصندوق / المحفظة</Label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {type === "transfer" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">من</Label>
                <select
                  value={fromWalletId}
                  onChange={(e) => setFromWalletId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs">إلى</Label>
                <select
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <Label className="text-xs">المبلغ</Label>
            <Input
              type="number"
              value={amount || ""}
              onChange={(e) => setAmount(Number(e.target.value) || 0)}
              placeholder="0.00"
            />
          </div>
          <div>
            <Label className="text-xs">ملاحظات</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={onSave} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
            حفظ السند — {formatCurrency(amount)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
