import { Pencil, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { InvoiceItemsTable } from "@/features/invoices/components/InvoiceItemsTable";
import { InvoiceTotals } from "@/features/invoices/components/InvoiceTotals";
import { payTypeLabel } from "@/features/invoices/labels";
import { printInvoice } from "@/features/invoices/printInvoice";
import type { Party, Product, SalesInvoice } from "@/lib/types";

export function SaleDetailDialog({
  invoice,
  products,
  customers,
  canEdit,
  onClose,
  onEdit,
  onDelete,
}: {
  invoice: SalesInvoice;
  products: Product[];
  customers: Party[];
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const party = invoice.customerId
    ? customers.find((c) => c.id === invoice.customerId)?.name
    : "نقدي";

  const handlePrint = () => {
    const ok = printInvoice({
      kind: "sale",
      reference: invoice.reference,
      date: invoice.date,
      partyName: party || "-",
      items: invoice.items,
      products,
      subtotal: invoice.subtotal,
      discount: invoice.discount,
      total: invoice.total,
      paymentType: invoice.paymentType,
      cashAmount: invoice.cashAmount,
      creditAmount: invoice.creditAmount,
      tableNo: invoice.tableNo,
    });
    if (!ok) toast.error("اسمح للنوافذ المنبثقة بالفتح لتتمكن من الطباعة");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="font-mono text-sm">{invoice.reference}</span>
          </DialogTitle>
          <DialogDescription>
            {formatDate(invoice.date)} — {party}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <InvoiceItemsTable items={invoice.items} products={products} amountField="price" />

          <div className="rounded-xl border border-border p-3">
            <InvoiceTotals
              subtotal={invoice.subtotal}
              discount={invoice.discount}
              total={invoice.total}
            />
          </div>

          <div className="space-y-1 rounded-xl border border-border p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">طريقة الدفع</span>
              <span>{payTypeLabel(invoice.paymentType)}</span>
            </div>
            {invoice.paymentType === "mixed" && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>نقد {formatCurrency(invoice.cashAmount)}</span>
                <span>آجل {formatCurrency(invoice.creditAmount)}</span>
              </div>
            )}
            {invoice.tableNo != null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">رقم الطاولة</span>
                <span>{invoice.tableNo}</span>
              </div>
            )}
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إغلاق
          </Button>
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="ms-1 h-4 w-4" /> طباعة
          </Button>
          {canEdit && (
            <>
              <Button variant="outline" onClick={onEdit}>
                <Pencil className="ms-1 h-4 w-4" /> تعديل
              </Button>
              <Button
                onClick={onDelete}
                className="bg-cafe-danger text-white hover:bg-cafe-danger/90"
              >
                <Trash2 className="ms-1 h-4 w-4" /> حذف
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
