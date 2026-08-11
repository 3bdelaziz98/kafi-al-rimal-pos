import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, PageHeader, Empty } from "@/components/common/PageHeader";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { useVouchers } from "./hooks/useVouchers";
import { VOUCHER_TYPE_LABEL } from "./vouchersService";
import { VoucherFormDialog } from "./components/VoucherFormDialog";
import type { Voucher } from "@/lib/types";

export function VouchersPage() {
  const user = useCurrentUser();
  const { vouchers, customers, suppliers, wallets, deleteVoucher } = useVouchers();
  const { confirm, confirmDialog } = useConfirm();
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

  const handleDelete = (v: Voucher) =>
    confirm({
      title: `حذف السند ${v.reference}؟`,
      description: "سيُحذف قيده من دفتر اليومية أيضاً، ولا يمكن التراجع.",
      onConfirm: () => {
        deleteVoucher(v);
        toast.success("تم الحذف");
      },
    });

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
          <>
            {/* جوال: بطاقات */}
            <div className="grid gap-2 sm:hidden">
              {filtered.map((v) => (
                <div key={v.id} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs">{v.reference}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(v.date)}</span>
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold">{partyName(v)}</div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-cafe-gold/15 px-2 py-0.5 text-xs">
                      {VOUCHER_TYPE_LABEL[v.type]}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="font-semibold">{formatCurrency(v.amount)}</span>
                      {canDel && (
                        <button
                          onClick={() => handleDelete(v)}
                          className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* سطح المكتب: جدول */}
            <div className="hidden overflow-x-auto sm:block">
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
                          {VOUCHER_TYPE_LABEL[v.type]}
                        </span>
                      </td>
                      <td className="px-2 py-2">{partyName(v)}</td>
                      <td className="px-2 py-2 text-end font-semibold">
                        {formatCurrency(v.amount)}
                      </td>
                      <td className="px-2 py-2">{formatDate(v.date)}</td>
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
          </>
        )}
      </Card>
      {confirmDialog}
      {openNew && <VoucherFormDialog onClose={() => setOpenNew(false)} />}
    </div>
  );
}
