import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { InvoiceListTable } from "@/features/invoices/components/InvoiceListTable";
import { usePurchases } from "./hooks/usePurchases";
import { PurchaseFormDialog } from "./components/PurchaseFormDialog";
import { PurchaseDetailDialog } from "./components/PurchaseDetailDialog";
import type { PurchaseInvoice } from "@/lib/types";

export function PurchasesPage() {
  const user = useCurrentUser();
  const { purchases, suppliers, products, wallets, deletePurchase } = usePurchases();
  const { confirm, confirmDialog } = useConfirm();
  const [search, setSearch] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [detail, setDetail] = useState<PurchaseInvoice | null>(null);
  const [editFrom, setEditFrom] = useState<PurchaseInvoice | null>(null);

  if (!can(user?.role, "purchases.all")) return <NoAccess />;

  const filtered = purchases
    .filter((p) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const sName = suppliers.find((s) => s.id === p.supplierId)?.name.toLowerCase() || "";
      return p.reference.toLowerCase().includes(q) || sName.includes(q);
    })
    .sort((a, b) => b.reference.localeCompare(a.reference));

  const handleDelete = (p: PurchaseInvoice) =>
    confirm({
      title: `حذف الفاتورة ${p.reference}؟`,
      description: "سيُحذف قيدها من دفتر اليومية أيضاً، ولا يمكن التراجع.",
      onConfirm: () => {
        deletePurchase(p);
        toast.success("تم الحذف");
        setDetail(null);
      },
    });

  const handleEdit = (p: PurchaseInvoice) => {
    // يفتح النموذج مملوءاً؛ الأصل يُستبدل فقط بعد نجاح الحفظ
    setDetail(null);
    setEditFrom(p);
  };

  const canEditDel = user?.role === "Admin" || user?.role === "Accountant";

  return (
    <div>
      <PageHeader
        title="المشتريات"
        action={
          <Button
            onClick={() => setOpenNew(true)}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
          >
            <Plus className="ms-1 h-4 w-4" /> فاتورة جديدة
          </Button>
        }
      />
      <Card>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ابحث بالمورد أو رقم الفاتورة"
          className="mb-3"
        />
        {filtered.length === 0 ? (
          <Empty>لا توجد فواتير شراء</Empty>
        ) : (
          <InvoiceListTable
            rows={filtered.map((p) => ({
              id: p.id,
              reference: p.reference,
              date: p.date,
              partyName: suppliers.find((x) => x.id === p.supplierId)?.name || "-",
              total: p.total,
              paymentType: p.paymentType,
            }))}
            partyHeader="المورد"
            showDelete
            onRowClick={(id) => setDetail(purchases.find((p) => p.id === id) ?? null)}
            onDelete={(id) => {
              const p = purchases.find((x) => x.id === id);
              if (p) handleDelete(p);
            }}
          />
        )}
      </Card>
      {confirmDialog}
      {openNew && <PurchaseFormDialog onClose={() => setOpenNew(false)} />}
      {editFrom && <PurchaseFormDialog prefill={editFrom} onClose={() => setEditFrom(null)} />}
      {detail && (
        <PurchaseDetailDialog
          invoice={detail}
          products={products}
          suppliers={suppliers}
          wallets={wallets}
          canEdit={canEditDel}
          onClose={() => setDetail(null)}
          onEdit={() => handleEdit(detail)}
          onDelete={() => handleDelete(detail)}
        />
      )}
    </div>
  );
}
