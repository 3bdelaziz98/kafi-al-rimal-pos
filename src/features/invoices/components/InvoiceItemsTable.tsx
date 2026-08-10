import { formatCurrency } from "@/lib/formatters";
import type { InvoiceItem, Product } from "@/lib/types";

/** Items table inside invoice detail dialogs. Sales show unit price; purchases show unit cost. */
export function InvoiceItemsTable({
  items,
  products,
  amountField,
}: {
  items: InvoiceItem[];
  products: Product[];
  amountField: "price" | "cost";
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-xs">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th className="px-2 py-2 text-start">المنتج</th>
            <th className="px-2 py-2 text-end">الكمية</th>
            <th className="px-2 py-2 text-end">
              {amountField === "price" ? "سعر الوحدة" : "سعر التكلفة"}
            </th>
            <th className="px-2 py-2 text-end">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-t border-border/60">
              <td className="px-2 py-2">
                {products.find((p) => p.id === it.productId)?.name || it.productId}
              </td>
              <td className="px-2 py-2 text-end">{it.qty}</td>
              <td className="px-2 py-2 text-end">{formatCurrency(it[amountField])}</td>
              <td className="px-2 py-2 text-end font-semibold">
                {formatCurrency(it.qty * it[amountField])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
