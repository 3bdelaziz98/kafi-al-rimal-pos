import { createFileRoute, Link } from "@tanstack/react-router";
import { useStore } from "@/lib/storage";
import {
  walletsStore,
  journalStore,
  productsStore,
  settingsStore,
  customersStore,
  suppliersStore,
} from "@/lib/appStore";
import { getBalance, getStockQty } from "@/lib/journalEngine";
import { incomeStatement } from "@/lib/reportService";
import { ACCOUNT_CODES } from "@/data/accounts";
import { formatCurrency, formatDate, todayISO } from "@/lib/formatters";
import { PageHeader, Card } from "@/components/common/PageHeader";
import {
  TrendingUp,
  Wallet,
  Boxes,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const wallets = useStore(walletsStore);
  const entries = useStore(journalStore);
  const products = useStore(productsStore);
  const settings = useStore(settingsStore);
  useStore(customersStore);
  useStore(suppliersStore);

  const today = todayISO();
  const todaySales = entries
    .filter((e) => e.source === "sale" && e.date === today)
    .reduce(
      (s, e) =>
        s +
        e.lines
          .filter((l) => l.accountId === ACCOUNT_CODES.SALES_REV)
          .reduce((x, l) => x + l.credit, 0),
      0,
    );

  const walletsTotal = wallets.reduce((s, w) => s + getBalance(w.accountId), 0);
  const inventoryValue = getBalance(ACCOUNT_CODES.INVENTORY);
  const receivables = getBalance(ACCOUNT_CODES.CUSTOMERS_PARENT);
  const payables = getBalance(ACCOUNT_CODES.SUPPLIERS_PARENT);
  const inc = incomeStatement();

  const lowStock = products.filter((p) => getStockQty(p.id) <= settings.lowStockThreshold);
  const last5 = [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);

  const TYPE_LABEL: Record<string, { label: string; color: string }> = {
    sale: { label: "بيع", color: "bg-cafe-success/15 text-cafe-success" },
    purchase: { label: "شراء", color: "bg-cafe-navy/15 text-cafe-navy" },
    voucher: { label: "سند", color: "bg-cafe-gold/20 text-cafe-ink" },
    opening: { label: "افتتاحي", color: "bg-muted text-muted-foreground" },
    manual: { label: "يدوي", color: "bg-accent text-accent-foreground" },
  };

  return (
    <div>
      <PageHeader title="لوحة التحكم" subtitle={`اليوم: ${formatDate(today)}`} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="مبيعات اليوم"
          value={formatCurrency(todaySales)}
          accent="gold"
        />
        <StatCard
          icon={<Wallet className="h-5 w-5" />}
          label="رصيد الصناديق"
          value={formatCurrency(walletsTotal)}
          accent="navy"
        />
        <StatCard
          icon={<Boxes className="h-5 w-5" />}
          label="قيمة المخزون"
          value={formatCurrency(inventoryValue)}
        />
        <StatCard
          icon={<ArrowDownLeft className="h-5 w-5" />}
          label="ذمم مدينة"
          value={formatCurrency(receivables)}
        />
        <StatCard
          icon={<ArrowUpRight className="h-5 w-5" />}
          label="ذمم دائنة"
          value={formatCurrency(payables)}
          accent="danger"
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="صافي الربح / الخسارة"
          value={formatCurrency(inc.net)}
          accent={inc.net >= 0 ? "success" : "danger"}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 text-base font-semibold">المحافظ والصناديق</h3>
          <ul className="space-y-2 text-sm">
            {wallets.map((w) => (
              <li
                key={w.id}
                className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2"
              >
                <span>{w.name}</span>
                <span className="font-semibold text-cafe-gold">
                  {formatCurrency(getBalance(w.accountId))}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h3 className="mb-3 text-base font-semibold">ملخص الفترة</h3>
          <div className="space-y-2 text-sm">
            <Row
              label="إجمالي الإيرادات"
              value={formatCurrency(inc.totalRev)}
              color="text-cafe-success"
            />
            <Row
              label="إجمالي المصروفات"
              value={formatCurrency(inc.totalExp)}
              color="text-cafe-danger"
            />
            <Row label="عدد القيود" value={String(entries.length)} />
          </div>
        </Card>
      </div>

      {lowStock.length > 0 && (
        <Link to="/inventory" className="mt-6 block">
          <div className="flex items-center gap-3 rounded-2xl border border-cafe-danger/30 bg-cafe-danger/5 p-4 text-sm">
            <AlertTriangle className="h-5 w-5 text-cafe-danger" />
            <span className="font-medium text-cafe-danger">
              {lowStock.length} منتجات تحتاج تعبئة
            </span>
            <span className="text-muted-foreground">— اضغط للمراجعة</span>
          </div>
        </Link>
      )}

      <Card className="mt-6">
        <h3 className="mb-3 text-base font-semibold">آخر 5 حركات</h3>
        {last5.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">لا توجد حركات بعد</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-2 px-2 text-start">التاريخ</th>
                  <th className="py-2 px-2 text-start">النوع</th>
                  <th className="py-2 px-2 text-start">البيان</th>
                  <th className="py-2 px-2 text-end">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {last5.map((e) => {
                  const total = e.lines.reduce((s, l) => s + l.debit, 0);
                  const t = TYPE_LABEL[e.source];
                  return (
                    <tr key={e.id} className="border-b border-border/60">
                      <td className="py-2 px-2">{formatDate(e.date)}</td>
                      <td className="py-2 px-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs ${t.color}`}>
                          {t.label}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-muted-foreground">{e.description}</td>
                      <td className="py-2 px-2 text-end font-semibold">{formatCurrency(total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${color || ""}`}>{value}</span>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent?: "gold" | "navy" | "success" | "danger";
}) {
  const accentClass: Record<string, string> = {
    gold: "text-cafe-gold",
    navy: "text-cafe-navy",
    success: "text-cafe-success",
    danger: "text-cafe-danger",
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={accent ? accentClass[accent] : "text-cafe-gold"}>{icon}</span>
        <span>{label}</span>
      </div>
      <div className={`mt-2 text-xl font-bold ${accent ? accentClass[accent] : ""}`}>{value}</div>
    </div>
  );
}
