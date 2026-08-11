import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Card, PageHeader, Empty } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { InvoiceListTable } from "@/features/invoices/components/InvoiceListTable";
import { useSales } from "./hooks/useSales";
import { SaleFormDialog } from "./components/SaleFormDialog";
import { SaleDetailDialog } from "./components/SaleDetailDialog";
import type { SalesInvoice } from "@/lib/types";

export function SalesPage() {
  const { sales, customers, products, deleteSale } = useSales();
  const user = useCurrentUser();
  const { confirm, confirmDialog } = useConfirm();
  const [search, setSearch] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [detail, setDetail] = useState<SalesInvoice | null>(null);
  const [editFrom, setEditFrom] = useState<SalesInvoice | null>(null);
  const canAdd = can(user?.role, "sales.add");
  const canDel = can(user?.role, "sales.editDelete");

  const filtered = sales
    .filter((s) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const cName = customers.find((c) => c.id === s.customerId)?.name.toLowerCase() || "";
      return s.reference.toLowerCase().includes(q) || cName.includes(q);
    })
    .sort((a, b) => b.reference.localeCompare(a.reference));

  const handleDelete = (s: SalesInvoice) =>
    confirm({
      title: `حذف الفاتورة ${s.reference}؟`,
      description: "سيُحذف قيدها من دفتر اليومية أيضاً، ولا يمكن التراجع.",
      onConfirm: () => {
        deleteSale(s);
        toast.success("تم حذف الفاتورة");
        setDetail(null);
      },
    });

  const handleEdit = (s: SalesInvoice) => {
    // يفتح النموذج مملوءاً؛ الأصل يُستبدل فقط بعد نجاح الحفظ
    setDetail(null);
    setEditFrom(s);
  };

  return (
    <div>
      <PageHeader
        title="المبيعات"
        action={
          canAdd && (
            <Button
              onClick={() => setOpenNew(true)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="ms-1 h-4 w-4" /> فاتورة جديدة
            </Button>
          )
        }
      />

      <Card>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ابحث بالعميل أو رقم الفاتورة"
          className="mb-3"
        />

        {filtered.length === 0 ? (
          <Empty>لا توجد فواتير بعد</Empty>
        ) : (
          <InvoiceListTable
            rows={filtered.map((s) => ({
              id: s.id,
              reference: s.reference,
              date: s.date,
              partyName: s.customerId
                ? customers.find((c) => c.id === s.customerId)?.name || "-"
                : "نقدي",
              total: s.total,
              paymentType: s.paymentType,
            }))}
            partyHeader="الجهة"
            coloredPayBadge
            showDelete={canDel}
            onRowClick={(id) => setDetail(sales.find((s) => s.id === id) ?? null)}
            onDelete={(id) => {
              const s = sales.find((x) => x.id === id);
              if (s) handleDelete(s);
            }}
          />
        )}
      </Card>

      {confirmDialog}
      {openNew && <SaleFormDialog onClose={() => setOpenNew(false)} />}
      {editFrom && <SaleFormDialog prefill={editFrom} onClose={() => setEditFrom(null)} />}
      {detail && (
        <SaleDetailDialog
          invoice={detail}
          products={products}
          customers={customers}
          canEdit={canDel}
          onClose={() => setDetail(null)}
          onEdit={() => handleEdit(detail)}
          onDelete={() => handleDelete(detail)}
        />
      )}
    </div>
  );
}
