import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { FieldError } from "@/components/common/FieldError";
import { formatCurrency, todayDDMMYYYY } from "@/lib/formatters";
import { voucherDraftSchema } from "@/lib/schemas";
import { useVouchers } from "../hooks/useVouchers";
import type { VoucherDraft } from "../vouchersService";

export function VoucherFormDialog({ onClose }: { onClose: () => void }) {
  const { customers, suppliers, wallets, expenseAccounts, previewReference, saveVoucher } =
    useVouchers();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<VoucherDraft>({
    resolver: zodResolver(voucherDraftSchema),
    defaultValues: {
      type: "receipt",
      amount: 0,
      partyId: "",
      walletId: wallets[0]?.id ?? "",
      fromWalletId: wallets[0]?.id ?? "",
      toWalletId: wallets[1]?.id ?? "",
      expenseAccountId: "6300",
      notes: "",
    },
  });

  const type = watch("type");
  const amount = watch("amount");

  const today = todayDDMMYYYY();
  const reference = useMemo(() => previewReference(today), [today, previewReference]);

  const onSubmit = (draft: VoucherDraft) => {
    const result = saveVoucher({ ...draft, partyId: draft.partyId || undefined });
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div>
            <Label className="text-xs">نوع السند</Label>
            <select
              {...register("type")}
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
                {...register("partyId")}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                <option value="">— اختر —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <FieldError message={errors.partyId?.message} />
            </div>
          )}
          {type === "pay_supplier" && (
            <div>
              <Label className="text-xs">المورد</Label>
              <select
                {...register("partyId")}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                <option value="">— اختر —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <FieldError message={errors.partyId?.message} />
            </div>
          )}
          {type === "pay_expense" && (
            <div>
              <Label className="text-xs">حساب المصروف</Label>
              <select
                {...register("expenseAccountId")}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {expenseAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameAr}
                  </option>
                ))}
              </select>
              <FieldError message={errors.expenseAccountId?.message} />
            </div>
          )}

          {type !== "transfer" && (
            <div>
              <Label className="text-xs">الصندوق / المحفظة</Label>
              <select
                {...register("walletId")}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <FieldError message={errors.walletId?.message} />
            </div>
          )}

          {type === "transfer" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">من</Label>
                <select
                  {...register("fromWalletId")}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.fromWalletId?.message} />
              </div>
              <div>
                <Label className="text-xs">إلى</Label>
                <select
                  {...register("toWalletId")}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.toWalletId?.message} />
              </div>
            </div>
          )}

          <div>
            <Label className="text-xs">المبلغ</Label>
            <Input
              type="number"
              step="any"
              placeholder="0.00"
              {...register("amount", { valueAsNumber: true })}
            />
            <FieldError message={errors.amount?.message} />
          </div>
          <div>
            <Label className="text-xs">ملاحظات</Label>
            <Input {...register("notes")} />
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button type="submit" className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
              حفظ السند — {formatCurrency(amount || 0)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
