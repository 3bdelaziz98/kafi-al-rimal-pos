import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Unlock, Plus, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  settingsStore,
  walletsStore,
  customersStore,
  suppliersStore,
  productsStore,
} from "@/lib/appStore";
import { Card, PageHeader, NoAccess } from "@/components/common/PageHeader";
import { useConfirm } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, todayISO } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getErrorMessage } from "@/lib/errors";
import { postOpeningBalances } from "@/lib/journalEngine";

export const Route = createFileRoute("/_app/opening-balances")({
  component: OpeningBalancesPage,
});

function OpeningBalancesPage() {
  const user = useCurrentUser();
  const settings = useStore(settingsStore);
  const wallets = useStore(walletsStore);
  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const products = useStore(productsStore);

  const [sessionUnlock, setSessionUnlock] = useState(false);
  const locked = settings.openingBalancesLocked && !sessionUnlock;

  const [capital, setCapital] = useState(0);
  const [walletRows, setWalletRows] = useState<{ id: string; amount: number }[]>([]);
  const [customerRows, setCustomerRows] = useState<{ id: string; amount: number }[]>([]);
  const [supplierRows, setSupplierRows] = useState<{ id: string; amount: number }[]>([]);
  const [inventoryRows, setInventoryRows] = useState<{ id: string; qty: number; cost: number }[]>(
    [],
  );
  const { confirm, confirmDialog } = useConfirm();

  if (!can(user?.role, "opening.edit")) return <NoAccess />;

  const assetTotal =
    capital * 0 +
    walletRows.reduce((s, w) => s + w.amount, 0) +
    customerRows.reduce((s, c) => s + c.amount, 0) +
    inventoryRows.reduce((s, i) => s + i.qty * i.cost, 0);
  const liabEqTotal = capital + supplierRows.reduce((s, x) => s + x.amount, 0);
  const diff = Math.round((assetTotal - liabEqTotal) * 100) / 100;

  const handleSave = (force = false) => {
    if (Math.abs(diff) > 0.01 && !force) {
      confirm({
        title: "الأرصدة غير متوازنة",
        description: `الفرق: ${formatCurrency(diff)} — سيوازَن تلقائياً عبر حساب الأرصدة الافتتاحية. هل تريد الحفظ على أي حال؟`,
        confirmLabel: "حفظ على أي حال",
        destructive: false,
        onConfirm: () => handleSave(true),
      });
      return;
    }
    try {
      postOpeningBalances({
        date: todayISO(),
        capital,
        wallets: walletRows.map((w) => ({
          accountId: wallets.find((x) => x.id === w.id)!.accountId,
          amount: w.amount,
        })),
        customers: customerRows.map((c) => ({
          accountId: customers.find((x) => x.id === c.id)!.accountId,
          amount: c.amount,
        })),
        suppliers: supplierRows.map((s) => ({
          accountId: suppliers.find((x) => x.id === s.id)!.accountId,
          amount: s.amount,
        })),
        inventory: inventoryRows.map((i) => ({ productId: i.id, qty: i.qty, cost: i.cost })),
      });
      // also reset product opening qty to match
      for (const i of inventoryRows) {
        productsStore.set((prev) =>
          prev.map((p) => (p.id === i.id ? { ...p, openingQty: i.qty, cost: i.cost } : p)),
        );
      }
      settingsStore.set((s) => ({ ...s, openingBalancesLocked: true }));
      toast.success("تم حفظ الأرصدة الافتتاحية");
    } catch (e) {
      toast.error(getErrorMessage(e, "فشل حفظ الأرصدة الافتتاحية"));
    }
  };

  return (
    <div>
      {confirmDialog}
      <PageHeader
        title="الأرصدة الافتتاحية"
        subtitle={locked ? "محفوظ" : "إدخال جديد"}
        action={
          locked ? (
            user?.role === "Admin" && (
              <Button onClick={() => setSessionUnlock(true)} variant="outline">
                <Unlock className="ms-1 h-4 w-4" /> فتح للتعديل (للجلسة)
              </Button>
            )
          ) : (
            <Button
              onClick={() => handleSave(false)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              حفظ الأرصدة
            </Button>
          )
        }
      />

      {locked && (
        <Card className="mb-4 border-cafe-success/30 bg-cafe-success/5">
          <div className="flex items-center gap-2 text-sm text-cafe-success">
            <Lock className="h-4 w-4" /> الأرصدة الافتتاحية محفوظة ومقفلة.
          </div>
        </Card>
      )}

      <fieldset disabled={locked} className={locked ? "opacity-60 pointer-events-none" : ""}>
        <Card className="mb-4">
          <h3 className="mb-3 text-base font-semibold">رأس المال</h3>
          <Input
            type="number"
            value={capital || ""}
            onChange={(e) => setCapital(Number(e.target.value) || 0)}
            placeholder="0.00"
          />
        </Card>

        <PickerSection
          title="المحافظ والصناديق"
          available={wallets}
          selected={walletRows.map((w) => w.id)}
          onAdd={(id) => setWalletRows((p) => [...p, { id, amount: 0 }])}
          onRemove={(id) => setWalletRows((p) => p.filter((x) => x.id !== id))}
        >
          {walletRows.map((r) => (
            <Row
              key={r.id}
              label={wallets.find((w) => w.id === r.id)?.name || ""}
              amount={r.amount}
              onChange={(v) =>
                setWalletRows((p) => p.map((x) => (x.id === r.id ? { ...x, amount: v } : x)))
              }
            />
          ))}
        </PickerSection>

        <PickerSection
          title="ذمم العملاء (مدينة)"
          available={customers}
          selected={customerRows.map((c) => c.id)}
          onAdd={(id) => setCustomerRows((p) => [...p, { id, amount: 0 }])}
          onRemove={(id) => setCustomerRows((p) => p.filter((x) => x.id !== id))}
        >
          {customerRows.map((r) => (
            <Row
              key={r.id}
              label={customers.find((c) => c.id === r.id)?.name || ""}
              amount={r.amount}
              onChange={(v) =>
                setCustomerRows((p) => p.map((x) => (x.id === r.id ? { ...x, amount: v } : x)))
              }
            />
          ))}
        </PickerSection>

        <PickerSection
          title="ذمم الموردين (دائنة)"
          available={suppliers}
          selected={supplierRows.map((s) => s.id)}
          onAdd={(id) => setSupplierRows((p) => [...p, { id, amount: 0 }])}
          onRemove={(id) => setSupplierRows((p) => p.filter((x) => x.id !== id))}
        >
          {supplierRows.map((r) => (
            <Row
              key={r.id}
              label={suppliers.find((s) => s.id === r.id)?.name || ""}
              amount={r.amount}
              onChange={(v) =>
                setSupplierRows((p) => p.map((x) => (x.id === r.id ? { ...x, amount: v } : x)))
              }
            />
          ))}
        </PickerSection>

        <PickerSection
          title="المخزون الافتتاحي"
          available={products}
          selected={inventoryRows.map((i) => i.id)}
          onAdd={(id) => {
            const p = products.find((x) => x.id === id)!;
            setInventoryRows((prev) => [...prev, { id, qty: 0, cost: p.cost }]);
          }}
          onRemove={(id) => setInventoryRows((p) => p.filter((x) => x.id !== id))}
        >
          {inventoryRows.map((r) => {
            const p = products.find((x) => x.id === r.id)!;
            return (
              <div key={r.id} className="flex items-center gap-2 border-b border-border/40 py-2">
                <div className="flex-1 text-sm">{p.name}</div>
                <Input
                  type="number"
                  value={r.qty || ""}
                  onChange={(e) =>
                    setInventoryRows((prev) =>
                      prev.map((x) =>
                        x.id === r.id ? { ...x, qty: Number(e.target.value) || 0 } : x,
                      ),
                    )
                  }
                  placeholder="0"
                  className="w-24"
                />
                <Input
                  type="number"
                  value={r.cost || ""}
                  onChange={(e) =>
                    setInventoryRows((prev) =>
                      prev.map((x) =>
                        x.id === r.id ? { ...x, cost: Number(e.target.value) || 0 } : x,
                      ),
                    )
                  }
                  placeholder="0.00"
                  className="w-24"
                />
                <button
                  onClick={() => setInventoryRows((p) => p.filter((x) => x.id !== r.id))}
                  className="text-cafe-danger"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </PickerSection>

        <Card
          className={`flex items-center justify-between ${Math.abs(diff) > 0.01 ? "border-cafe-danger/40 bg-cafe-danger/5" : "border-cafe-success/40 bg-cafe-success/5"}`}
        >
          <div className="text-sm">
            <div>
              إجمالي الأصول: <span className="font-semibold">{formatCurrency(assetTotal)}</span>
            </div>
            <div>
              إجمالي الالتزامات+حقوق:{" "}
              <span className="font-semibold">{formatCurrency(liabEqTotal)}</span>
            </div>
          </div>
          <div
            className={`text-end ${Math.abs(diff) > 0.01 ? "text-cafe-danger" : "text-cafe-success"}`}
          >
            <div className="text-xs flex items-center gap-1 justify-end">
              {Math.abs(diff) > 0.01 && <AlertTriangle className="h-3 w-3" />} الفرق
            </div>
            <div className="text-lg font-bold">{formatCurrency(diff)}</div>
          </div>
        </Card>
      </fieldset>
    </div>
  );
}

function Row({
  label,
  amount,
  onChange,
}: {
  label: string;
  amount: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-border/40 py-2">
      <div className="flex-1 text-sm">{label}</div>
      <Input
        type="number"
        value={amount || ""}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="w-32"
        placeholder="0.00"
      />
    </div>
  );
}

function PickerSection<T extends { id: string; name: string }>({
  title,
  available,
  selected,
  onAdd,
  onRemove,
  children,
}: {
  title: string;
  available: T[];
  selected: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const remaining = available.filter((x) => !selected.includes(x.id));
  return (
    <Card className="mb-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">{title}</h3>
        <Button
          size="sm"
          onClick={() => setOpen(true)}
          disabled={remaining.length === 0}
          className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
        >
          <Plus className="h-3.5 w-3.5" /> إضافة
        </Button>
      </div>
      <div>{children}</div>
      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
          <DialogContent dir="rtl" className="max-w-sm">
            <DialogHeader>
              <DialogTitle>اختر</DialogTitle>
            </DialogHeader>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {remaining.map((x) => (
                <button
                  key={x.id}
                  onClick={() => {
                    onAdd(x.id);
                    setOpen(false);
                  }}
                  className="block w-full rounded-md px-3 py-2 text-start text-sm hover:bg-muted"
                >
                  {x.name}
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
