import { Trash2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { payTypeLabel, payTypeBadgeClass } from "../labels";
import type { PaymentType } from "@/lib/types";

export interface InvoiceListRow {
  id: string;
  reference: string;
  date: string;
  partyName: string;
  total: number;
  paymentType: PaymentType;
}

/** Shared invoices table used by the sales and purchases lists. */
export function InvoiceListTable({
  rows,
  partyHeader,
  coloredPayBadge = false,
  showDelete,
  onRowClick,
  onDelete,
}: {
  rows: InvoiceListRow[];
  partyHeader: string;
  coloredPayBadge?: boolean;
  showDelete: boolean;
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-start">رقم</th>
            <th className="px-2 py-2 text-start">التاريخ</th>
            <th className="px-2 py-2 text-start">{partyHeader}</th>
            <th className="px-2 py-2 text-end">الإجمالي</th>
            <th className="px-2 py-2 text-start">الدفع</th>
            {showDelete && <th className="px-2 py-2" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={() => onRowClick(r.id)}
              className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
            >
              <td className="px-2 py-2 font-mono">{r.reference}</td>
              <td className="px-2 py-2">{formatDate(r.date)}</td>
              <td className="px-2 py-2">{r.partyName}</td>
              <td className="px-2 py-2 text-end font-semibold text-cafe-gold">
                {formatCurrency(r.total)}
              </td>
              <td className="px-2 py-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-xs ${
                    coloredPayBadge ? payTypeBadgeClass(r.paymentType) : "bg-muted"
                  }`}
                >
                  {payTypeLabel(r.paymentType)}
                </span>
              </td>
              {showDelete && (
                <td className="px-2 py-2 text-end">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(r.id);
                    }}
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
  );
}
