import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Empty } from "@/components/common/PageHeader";
import { formatDate } from "@/lib/formatters";
import { useInventory } from "../hooks/useInventory";
import type { Product } from "@/lib/types";

export function ProductMovementsDialog({
  product,
  onClose,
}: {
  product: Product;
  onClose: () => void;
}) {
  const { stockQty, getProductMovements } = useInventory();
  const movements = getProductMovements(product);
  const currentStock = stockQty(product.id);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>حركات المخزون — {product.name}</DialogTitle>
          <DialogDescription>
            <span className="inline-block rounded-md bg-cafe-gold/15 px-2 py-0.5 text-xs font-semibold text-cafe-ink">
              الرصيد الحالي: {currentStock} {product.unit}
            </span>
          </DialogDescription>
        </DialogHeader>
        {movements.length === 0 ? (
          <Empty>لا توجد حركات لهذا الصنف</Empty>
        ) : (
          <>
            {/* جوال */}
            <div className="space-y-2 sm:hidden">
              {movements.map((r, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span>{formatDate(r.date)}</span>
                    <span className="font-mono text-muted-foreground">{r.reference}</span>
                  </div>
                  <div className="mt-1 text-sm">{r.party}</div>
                  <div className="mt-1 flex items-center justify-between">
                    {r.in > 0 && <span className="text-cafe-success">وارد ▲ {r.in}</span>}
                    {r.out > 0 && <span className="text-cafe-danger">صادر ▼ {r.out}</span>}
                    <span className="font-semibold">الرصيد: {r.balance}</span>
                  </div>
                </div>
              ))}
            </div>
            {/* سطح المكتب */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-2 py-2 text-start">التاريخ</th>
                    <th className="px-2 py-2 text-start">المرجع</th>
                    <th className="px-2 py-2 text-start">الجهة</th>
                    <th className="px-2 py-2 text-end">وارد</th>
                    <th className="px-2 py-2 text-end">صادر</th>
                    <th className="px-2 py-2 text-end">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((r, i) => (
                    <tr key={i} className="border-b border-border/60">
                      <td className="px-2 py-2">{formatDate(r.date)}</td>
                      <td className="px-2 py-2 font-mono text-xs">{r.reference}</td>
                      <td className="px-2 py-2">{r.party}</td>
                      <td className="px-2 py-2 text-end text-cafe-success">{r.in || "—"}</td>
                      <td className="px-2 py-2 text-end text-cafe-danger">{r.out || "—"}</td>
                      <td className="px-2 py-2 text-end font-semibold">{r.balance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <DialogFooter>
          <Button onClick={onClose}>إغلاق</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
