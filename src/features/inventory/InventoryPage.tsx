import { useState } from "react";
import { Plus, Trash2, Pencil, AlertTriangle, Settings as Cog } from "lucide-react";
import { toast } from "sonner";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { useInventory } from "./hooks/useInventory";
import { ProductFormDialog } from "./components/ProductFormDialog";
import { ProductMovementsDialog } from "./components/ProductMovementsDialog";
import { CategoryManageDialog } from "./components/CategoryManageDialog";
import type { Product } from "@/lib/types";

export function InventoryPage() {
  const user = useCurrentUser();
  const { products, categories, lowStockThreshold, stockQty, deleteProduct } = useInventory();
  const { confirm, confirmDialog } = useConfirm();
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState("all");
  const [editing, setEditing] = useState<Product | null>(null);
  const [openNew, setOpenNew] = useState(false);
  const [catManage, setCatManage] = useState(false);
  const [movement, setMovement] = useState<Product | null>(null);

  if (!can(user?.role, "inventory.manage")) return <NoAccess />;

  const filtered = products.filter((p) => {
    if (activeCat !== "all" && p.categoryId !== activeCat) return false;
    if (search && !p.name.includes(search)) return false;
    return true;
  });

  const handleDelete = (p: Product) =>
    confirm({
      title: `حذف ${p.name}؟`,
      description: "لا يمكن التراجع عن حذف المنتج.",
      onConfirm: () => {
        deleteProduct(p.id);
        toast.success("تم الحذف");
      },
    });

  return (
    <div>
      <PageHeader
        title="المخزون"
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCatManage(true)}>
              <Cog className="h-4 w-4" />
            </Button>
            <Button
              onClick={() => setOpenNew(true)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="ms-1 h-4 w-4" /> منتج جديد
            </Button>
          </div>
        }
      />

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveCat("all")}
            className={`rounded-full px-3 py-1.5 text-xs ${activeCat === "all" ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
          >
            الكل
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={`rounded-full px-3 py-1.5 text-xs ${activeCat === c.id ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
            >
              {c.name}
            </button>
          ))}
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ابحث"
            className="ms-auto w-52"
          />
        </div>
        <div className="mb-3 text-xs text-muted-foreground">
          حد التنبيه: <span className="font-semibold text-cafe-gold">{lowStockThreshold}</span> —
          يُعدَّل من الإعدادات
        </div>

        {filtered.length === 0 ? (
          <Empty>لا منتجات</Empty>
        ) : (
          <div className="grid gap-2 sm:hidden">
            {filtered.map((p) => {
              const qty = stockQty(p.id);
              const low = qty <= lowStockThreshold;
              return (
                <div
                  key={p.id}
                  onClick={() => setMovement(p)}
                  className="cursor-pointer rounded-xl border border-border bg-card p-3 transition hover:border-cafe-gold/60"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold">{p.name}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {categories.find((c) => c.id === p.categoryId)?.name} · {p.unit}
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs ${low ? "bg-cafe-danger/15 text-cafe-danger" : "bg-cafe-success/15 text-cafe-success"}`}
                    >
                      {low && <AlertTriangle className="inline h-3 w-3" />} {qty}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-muted-foreground">تكلفة</div>
                      <div className="font-semibold">{formatCurrency(p.cost)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">بيع</div>
                      <div className="font-semibold">{formatCurrency(p.price)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">قيمة</div>
                      <div className="font-semibold text-cafe-gold">
                        {formatCurrency(qty * p.cost)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex justify-end gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditing(p);
                      }}
                      className="rounded-md p-1.5 text-cafe-navy hover:bg-cafe-navy/10"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(p);
                      }}
                      className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {filtered.length > 0 && (
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-2 py-2 text-start">المنتج</th>
                  <th className="px-2 py-2 text-start">الفئة</th>
                  <th className="px-2 py-2 text-start">الوحدة</th>
                  <th className="px-2 py-2 text-end">تكلفة</th>
                  <th className="px-2 py-2 text-end">بيع</th>
                  <th className="px-2 py-2 text-end">الكمية</th>
                  <th className="px-2 py-2 text-end">القيمة</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const qty = stockQty(p.id);
                  const low = qty <= lowStockThreshold;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setMovement(p)}
                      className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                    >
                      <td className="px-2 py-2 font-medium">{p.name}</td>
                      <td className="px-2 py-2 text-muted-foreground">
                        {categories.find((c) => c.id === p.categoryId)?.name}
                      </td>
                      <td className="px-2 py-2">{p.unit}</td>
                      <td className="px-2 py-2 text-end">{formatCurrency(p.cost)}</td>
                      <td className="px-2 py-2 text-end">{formatCurrency(p.price)}</td>
                      <td
                        className={`px-2 py-2 text-end ${low ? "text-cafe-danger font-semibold" : ""}`}
                      >
                        {low && "🔴 "}
                        {qty}
                      </td>
                      <td className="px-2 py-2 text-end font-semibold text-cafe-gold">
                        {formatCurrency(qty * p.cost)}
                      </td>
                      <td className="px-2 py-2 text-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(p);
                          }}
                          className="rounded-md p-1.5 text-cafe-navy hover:bg-cafe-navy/10"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(p);
                          }}
                          className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {confirmDialog}
      {openNew && <ProductFormDialog onClose={() => setOpenNew(false)} />}
      {editing && <ProductFormDialog product={editing} onClose={() => setEditing(null)} />}
      {catManage && <CategoryManageDialog onClose={() => setCatManage(false)} />}
      {movement && <ProductMovementsDialog product={movement} onClose={() => setMovement(null)} />}
    </div>
  );
}
