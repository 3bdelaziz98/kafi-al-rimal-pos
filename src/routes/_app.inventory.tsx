import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, Search, Pencil, AlertTriangle, Settings as Cog } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  productsStore,
  categoriesStore,
  journalStore,
  settingsStore,
  salesStore,
  purchasesStore,
  customersStore,
  suppliersStore,
} from "@/lib/appStore";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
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
import { formatCurrency, uid } from "@/lib/formatters";
import { getStockQty } from "@/lib/journalEngine";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_app/inventory")({
  component: InventoryPage,
});

function InventoryPage() {
  const user = useCurrentUser();
  const products = useStore(productsStore);
  const categories = useStore(categoriesStore);
  const settings = useStore(settingsStore);
  useStore(journalStore);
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
          <div className="ms-auto flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث"
              className="w-44"
            />
          </div>
        </div>
        <div className="mb-3 text-xs text-muted-foreground">
          حد التنبيه:{" "}
          <span className="font-semibold text-cafe-gold">{settings.lowStockThreshold}</span> —
          يُعدَّل من الإعدادات
        </div>

        {filtered.length === 0 ? (
          <Empty>لا منتجات</Empty>
        ) : (
          <div className="grid gap-2 sm:hidden">
            {filtered.map((p) => {
              const qty = getStockQty(p.id);
              const low = qty <= settings.lowStockThreshold;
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
                        deleteProduct(p);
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
                  const qty = getStockQty(p.id);
                  const low = qty <= settings.lowStockThreshold;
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
                            deleteProduct(p);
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

      {openNew && <ProductDialog onClose={() => setOpenNew(false)} />}
      {editing && <ProductDialog product={editing} onClose={() => setEditing(null)} />}
      {catManage && <CatDialog onClose={() => setCatManage(false)} />}
      {movement && <MovementDialog product={movement} onClose={() => setMovement(null)} />}
    </div>
  );
}

function deleteProduct(p: Product) {
  // block if any journal references inventory (cant tell per-product); use sales/purchase as proxy
  if (!confirm(`حذف ${p.name}؟`)) return;
  productsStore.set((prev) => prev.filter((x) => x.id !== p.id));
  toast.success("تم الحذف");
}

function ProductDialog({ product, onClose }: { product?: Product; onClose: () => void }) {
  const categories = useStore(categoriesStore);
  const [name, setName] = useState(product?.name || "");
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || "");
  const [unit, setUnit] = useState(product?.unit || "كوب");
  const [cost, setCost] = useState(product?.cost || 0);
  const [price, setPrice] = useState(product?.price || 0);
  const [openingQty, setOpeningQty] = useState(product?.openingQty || 0);

  const onSave = () => {
    if (!name.trim()) {
      toast.error("أدخل اسم المنتج");
      return;
    }
    if (product) {
      productsStore.set((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, name, categoryId, unit, cost, price, openingQty } : p,
        ),
      );
    } else {
      productsStore.set((prev) => [
        ...prev,
        { id: uid("p-"), name, categoryId, unit, cost, price, openingQty },
      ]);
    }
    toast.success("تم الحفظ");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{product ? "تعديل منتج" : "منتج جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">الفئة</Label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">الوحدة</Label>
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">سعر التكلفة</Label>
              <Input
                type="number"
                value={cost || ""}
                onChange={(e) => setCost(Number(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label className="text-xs">سعر البيع</Label>
              <Input
                type="number"
                value={price || ""}
                onChange={(e) => setPrice(Number(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">كمية افتتاحية</Label>
            <Input
              type="number"
              value={openingQty || ""}
              onChange={(e) => setOpeningQty(Number(e.target.value) || 0)}
              placeholder="0"
            />
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={onSave} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CatDialog({ onClose }: { onClose: () => void }) {
  const cats = useStore(categoriesStore);
  const [name, setName] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>الفئات</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {cats.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <Input
                value={c.name}
                onChange={(e) =>
                  categoriesStore.set((p) =>
                    p.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)),
                  )
                }
              />
              <button
                onClick={() => categoriesStore.set((p) => p.filter((x) => x.id !== c.id))}
                className="text-cafe-danger"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="فئة جديدة" />
            <Button
              onClick={() => {
                if (name.trim()) {
                  categoriesStore.set((p) => [...p, { id: uid("cat-"), name: name.trim() }]);
                  setName("");
                }
              }}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>تم</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MovementDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  useStore(journalStore);
  const sales = useStore(salesStore);
  const purchases = useStore(purchasesStore);
  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const settings = useStore(settingsStore);

  type Row = {
    date: string;
    reference: string;
    party: string;
    in: number;
    out: number;
    ts: number;
  };
  const rows: Row[] = [];

  // Opening row
  if (product.openingQty > 0) {
    rows.push({
      date: settings.fiscalStart,
      reference: "OPN-001",
      party: "أرصدة افتتاحية",
      in: product.openingQty,
      out: 0,
      ts: 0,
    });
  }

  // Purchases (incoming)
  for (const pu of purchases) {
    const qty = pu.items.filter((i) => i.productId === product.id).reduce((s, i) => s + i.qty, 0);
    if (qty > 0) {
      const sName = suppliers.find((x) => x.id === pu.supplierId)?.name || "-";
      rows.push({
        date: pu.date,
        reference: pu.reference,
        party: sName,
        in: qty,
        out: 0,
        ts: parseDateTs(pu.date),
      });
    }
  }

  // Sales (outgoing)
  for (const s of sales) {
    const qty = s.items
      .filter((i) => i.productId === product.id)
      .reduce((sum, i) => sum + i.qty, 0);
    if (qty > 0) {
      const cName = s.customerId
        ? customers.find((x) => x.id === s.customerId)?.name || "-"
        : "نقدي";
      rows.push({
        date: s.date,
        reference: s.reference,
        party: cName,
        in: 0,
        out: qty,
        ts: parseDateTs(s.date),
      });
    }
  }

  rows.sort((a, b) => a.ts - b.ts);

  let running = 0;
  const computed = rows.map((r) => {
    running += r.in - r.out;
    return { ...r, balance: running };
  });

  const currentStock = getStockQty(product.id);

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
        {computed.length === 0 ? (
          <Empty>لا توجد حركات لهذا الصنف</Empty>
        ) : (
          <>
            {/* Mobile */}
            <div className="space-y-2 sm:hidden">
              {computed.map((r, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span>{r.date}</span>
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
            {/* Desktop */}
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
                  {computed.map((r, i) => (
                    <tr key={i} className="border-b border-border/60">
                      <td className="px-2 py-2">{r.date}</td>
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

function parseDateTs(d: string): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
}
