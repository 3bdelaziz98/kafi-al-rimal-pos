import { useMemo, useState } from "react";
import { toast } from "sonner";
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
import { formatCurrency, todayDDMMYYYY } from "@/lib/formatters";
import { useVouchers } from "../hooks/useVouchers";
import type { VoucherType } from "@/lib/types";

export function VoucherFormDialog({ onClose }: { onClose: () => void }) {
  const { customers, suppliers, wallets, expenseAccounts, previewReference, saveVoucher } =
    useVouchers();

  const [type, setType] = useState<VoucherType>("receipt");
  const [amount, setAmount] = useState(0);
  const [partyId, setPartyId] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id || "");
  const [fromWalletId, setFromWalletId] = useState(wallets[0]?.id || "");
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || "");
  const [expenseAccountId, setExpenseAccountId] = useState("6300");
  const [notes, setNotes] = useState("");

  const today = todayDDMMYYYY();
  const reference = useMemo(() => previewReference(today), [today, previewReference]);

  const onSave = () => {
    const result = saveVoucher({
      type,
      amount,
      partyId: partyId || undefined,
      walletId,
      fromWalletId,
      toWalletId,
      expenseAccountId,
      notes,
    });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`تم حفظ السند ${result.voucher.reference}`);
    onClose();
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
