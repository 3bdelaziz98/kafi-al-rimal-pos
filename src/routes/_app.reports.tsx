import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useStore } from "@/lib/storage";
import {
  accountsStore,
  customersStore,
  suppliersStore,
  walletsStore,
  journalStore,
  productsStore,
} from "@/lib/appStore";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
import { ExportCsvButton } from "@/components/common/ExportCsvButton";
import { trialBalance, balanceSheet, incomeStatement, inventoryReport } from "@/lib/reportService";
import { getAccountStatement, getBalance } from "@/lib/journalEngine";
import { formatCurrency, formatDate, todayISO } from "@/lib/formatters";
import { downloadCSV } from "@/lib/csv";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";

type StatementRow = {
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  running: number;
};

function exportStatement(name: string, rows: StatementRow[]) {
  downloadCSV(
    `${name}-${todayISO()}`,
    ["التاريخ", "المرجع", "البيان", "مدين", "دائن", "الرصيد"],
    rows.map((s) => [formatDate(s.date), s.reference, s.description, s.debit, s.credit, s.running]),
  );
}

export const Route = createFileRoute("/_app/reports")({
  component: ReportsPage,
});

const TABS = [
  { id: "trial", label: "ميزان المراجعة" },
  { id: "balance", label: "الميزانية العمومية" },
  { id: "income", label: "قائمة الدخل" },
  { id: "ledger", label: "دفتر الأستاذ" },
  { id: "customer", label: "كشف عميل" },
  { id: "supplier", label: "كشف مورد" },
  { id: "wallet", label: "حركة محفظة" },
  { id: "inventory", label: "تقرير المخزون" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function ReportsPage() {
  const user = useCurrentUser();
  useStore(journalStore);
  const [tab, setTab] = useState<TabId>("trial");

  if (!can(user?.role, "reports.view")) return <NoAccess />;

  return (
    <div>
      <PageHeader title="التقارير" />
      <div className="mb-4 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-xs ${tab === t.id ? "bg-cafe-gold text-cafe-ink" : "bg-card border border-border text-muted-foreground"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "trial" && <TrialReport />}
      {tab === "balance" && <BalanceReport />}
      {tab === "income" && <IncomeReport />}
      {tab === "ledger" && <LedgerReport />}
      {tab === "customer" && <PartyStatement kind="customer" />}
      {tab === "supplier" && <PartyStatement kind="supplier" />}
      {tab === "wallet" && <WalletReport />}
      {tab === "inventory" && <InventoryReport />}
    </div>
  );
}

function TrialReport() {
  const r = trialBalance();
  const handleExport = () =>
    downloadCSV(
      `ميزان-المراجعة-${todayISO()}`,
      ["الرمز", "الحساب", "مدين", "دائن"],
      [
        ...r.rows.map((row) => [
          row.account.code,
          row.account.nameAr,
          row.debit,
          row.credit,
        ]),
        ["", "الإجمالي", r.totalDebit, r.totalCredit],
      ],
    );
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">ميزان المراجعة</h3>
        <div className="flex items-center gap-2">
          <ExportCsvButton onExport={handleExport} />
          <span
            className={`rounded-md px-2 py-0.5 text-xs ${r.balanced ? "bg-cafe-success/15 text-cafe-success" : "bg-cafe-danger/15 text-cafe-danger"}`}
          >
            {r.balanced ? "✅ متوازن" : "❌ غير متوازن"}
          </span>
        </div>
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-start">الرمز</th>
            <th className="px-2 py-2 text-start">الحساب</th>
            <th className="px-2 py-2 text-end">مدين</th>
            <th className="px-2 py-2 text-end">دائن</th>
          </tr>
        </thead>
        <tbody>
          {r.rows.map((row) => (
            <tr key={row.account.id} className="border-b border-border/60">
              <td className="px-2 py-2 font-mono text-xs">{row.account.code}</td>
              <td className="px-2 py-2">{row.account.nameAr}</td>
              <td className="px-2 py-2 text-end">{row.debit ? formatCurrency(row.debit) : "—"}</td>
              <td className="px-2 py-2 text-end">
                {row.credit ? formatCurrency(row.credit) : "—"}
              </td>
            </tr>
          ))}
          <tr className="font-bold">
            <td colSpan={2} className="px-2 py-2">
              الإجمالي
            </td>
            <td className="px-2 py-2 text-end text-cafe-gold">{formatCurrency(r.totalDebit)}</td>
            <td className="px-2 py-2 text-end text-cafe-gold">{formatCurrency(r.totalCredit)}</td>
          </tr>
        </tbody>
      </table>
    </Card>
  );
}

function BalanceReport() {
  const b = balanceSheet();
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">الميزانية العمومية</h3>
        <span
          className={`rounded-md px-2 py-0.5 text-xs ${b.balanced ? "bg-cafe-success/15 text-cafe-success" : "bg-cafe-danger/15 text-cafe-danger"}`}
        >
          {b.balanced ? "✅ متوازنة" : "❌ غير متوازنة"}
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <section>
          <h4 className="mb-2 text-sm font-semibold text-cafe-gold">الأصول</h4>
          {b.assets.map((r) => (
            <Row key={r.account.id} label={r.account.nameAr} value={r.balance} />
          ))}
          <Row label="إجمالي الأصول" value={b.totalAssets} bold />
        </section>
        <section>
          <h4 className="mb-2 text-sm font-semibold text-cafe-gold">الالتزامات وحقوق الملكية</h4>
          {b.liabs.map((r) => (
            <Row key={r.account.id} label={r.account.nameAr} value={r.balance} />
          ))}
          {b.equity.map((r) => (
            <Row key={r.account.id} label={r.account.nameAr} value={r.balance} />
          ))}
          <Row label="صافي الربح/الخسارة" value={b.net} />
          <Row label="الإجمالي" value={b.totalLiabs + b.totalEquity} bold />
        </section>
      </div>
    </Card>
  );
}

function IncomeReport() {
  const i = incomeStatement();
  const net = i.net;
  const handleExport = () =>
    downloadCSV(
      `قائمة-الدخل-${todayISO()}`,
      ["البند", "المبلغ"],
      [
        ...i.revRows.map((r) => [r.account.nameAr, r.balance]),
        ["إجمالي الإيرادات", i.totalRev],
        ...i.expRows.map((r) => [r.account.nameAr, r.balance]),
        ["إجمالي المصروفات", i.totalExp],
        [net >= 0 ? "صافي الربح" : "صافي الخسارة", net],
      ],
    );
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">قائمة الدخل</h3>
        <ExportCsvButton onExport={handleExport} />
      </div>
      <section className="mb-4">
        <h4 className="mb-2 text-sm font-semibold text-cafe-success">الإيرادات</h4>
        {i.revRows.map((r) => (
          <Row key={r.account.id} label={r.account.nameAr} value={r.balance} />
        ))}
        <Row label="إجمالي الإيرادات" value={i.totalRev} bold />
      </section>
      <section>
        <h4 className="mb-2 text-sm font-semibold text-cafe-danger">المصروفات</h4>
        {i.expRows.map((r) => (
          <Row key={r.account.id} label={r.account.nameAr} value={r.balance} />
        ))}
        <Row label="إجمالي المصروفات" value={i.totalExp} bold />
      </section>
      <div
        className={`mt-4 flex items-center justify-between rounded-xl border-2 px-4 py-3 text-lg font-bold ${net >= 0 ? "border-cafe-success/40 bg-cafe-success/10 text-cafe-success" : "border-cafe-danger/40 bg-cafe-danger/10 text-cafe-danger"}`}
      >
        <span>{net >= 0 ? "صافي الربح" : "صافي الخسارة"}</span>
        <span>{formatCurrency(Math.abs(net))}</span>
      </div>
    </Card>
  );
}

function Row({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between border-b border-border/60 py-1.5 text-sm ${bold ? "font-bold" : ""}`}
    >
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span className={bold ? "text-cafe-gold" : ""}>{formatCurrency(value)}</span>
    </div>
  );
}

function LedgerReport() {
  const accounts = useStore(accountsStore);
  const [id, setId] = useState(accounts.find((a) => !a.isParent)?.id || "");
  const stmt = id ? getAccountStatement(id) : [];
  const account = accounts.find((a) => a.id === id);
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="w-full max-w-md rounded-md border border-input bg-background p-2 text-sm"
        >
          {accounts
            .filter((a) => !a.isParent)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} - {a.nameAr}
              </option>
            ))}
        </select>
        <ExportCsvButton
          onExport={() => exportStatement(`دفتر-الأستاذ-${account?.nameAr ?? id}`, stmt)}
        />
      </div>
      <StatementTable rows={stmt} />
    </Card>
  );
}

function PartyStatement({ kind }: { kind: "customer" | "supplier" }) {
  const list = useStore(kind === "customer" ? customersStore : suppliersStore);
  const [id, setId] = useState(list[0]?.id || "");
  const party = list.find((p) => p.id === id);
  const stmt = party ? getAccountStatement(party.accountId) : [];
  const balance = party ? getBalance(party.accountId) : 0;

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="w-full max-w-md rounded-md border border-input bg-background p-2 text-sm"
        >
          {list.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            onExport={() =>
              exportStatement(
                `${kind === "customer" ? "كشف-عميل" : "كشف-مورد"}-${party?.name ?? ""}`,
                stmt,
              )
            }
          />
          <div className="text-end">
            <div className="text-xs text-muted-foreground">الرصيد الحالي</div>
            <div className="text-lg font-bold text-cafe-gold">{formatCurrency(balance)}</div>
          </div>
        </div>
      </div>
      <StatementTable rows={stmt} />
    </Card>
  );
}

function WalletReport() {
  const wallets = useStore(walletsStore);
  const [id, setId] = useState(wallets[0]?.id || "");
  const w = wallets.find((x) => x.id === id);
  const stmt = w ? getAccountStatement(w.accountId) : [];
  const balance = w ? getBalance(w.accountId) : 0;
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="w-full max-w-md rounded-md border border-input bg-background p-2 text-sm"
        >
          {wallets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-3">
          <ExportCsvButton
            onExport={() => exportStatement(`حركة-محفظة-${w?.name ?? ""}`, stmt)}
          />
          <div className="text-end">
            <div className="text-xs text-muted-foreground">الرصيد</div>
            <div className="text-lg font-bold text-cafe-gold">{formatCurrency(balance)}</div>
          </div>
        </div>
      </div>
      <StatementTable rows={stmt} />
    </Card>
  );
}

function InventoryReport() {
  useStore(productsStore);
  useStore(journalStore);
  const r = inventoryReport();
  const handleExport = () =>
    downloadCSV(
      `تقرير-المخزون-${todayISO()}`,
      ["المنتج", "الكمية", "التكلفة", "القيمة"],
      [
        ...r.rows.map((row) => [row.product.name, row.qty, row.product.cost, row.value]),
        ["إجمالي قيمة المخزون", "", "", r.total],
      ],
    );
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">تقرير المخزون</h3>
        <ExportCsvButton onExport={handleExport} />
      </div>
      {r.rows.length === 0 ? (
        <Empty>لا منتجات</Empty>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-2 py-2 text-start">المنتج</th>
              <th className="px-2 py-2 text-end">الكمية</th>
              <th className="px-2 py-2 text-end">تكلفة</th>
              <th className="px-2 py-2 text-end">القيمة</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr
                key={row.product.id}
                className={`border-b border-border/60 ${row.qty <= 5 ? "bg-cafe-danger/5" : ""}`}
              >
                <td className="px-2 py-2">{row.product.name}</td>
                <td
                  className={`px-2 py-2 text-end ${row.qty <= 5 ? "text-cafe-danger font-semibold" : ""}`}
                >
                  {row.qty}
                </td>
                <td className="px-2 py-2 text-end">{formatCurrency(row.product.cost)}</td>
                <td className="px-2 py-2 text-end font-semibold">{formatCurrency(row.value)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td colSpan={3} className="px-2 py-2">
                إجمالي قيمة المخزون
              </td>
              <td className="px-2 py-2 text-end text-cafe-gold">{formatCurrency(r.total)}</td>
            </tr>
          </tbody>
        </table>
      )}
    </Card>
  );
}

function StatementTable({
  rows,
}: {
  rows: {
    date: string;
    reference: string;
    description: string;
    debit: number;
    credit: number;
    running: number;
  }[];
}) {
  if (rows.length === 0) return <Empty>لا حركات</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-start">التاريخ</th>
            <th className="px-2 py-2 text-start">المرجع</th>
            <th className="px-2 py-2 text-start">البيان</th>
            <th className="px-2 py-2 text-end">مدين</th>
            <th className="px-2 py-2 text-end">دائن</th>
            <th className="px-2 py-2 text-end">الرصيد</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s, i) => (
            <tr key={i} className="border-b border-border/60">
              <td className="px-2 py-2">{formatDate(s.date)}</td>
              <td className="px-2 py-2 font-mono">{s.reference}</td>
              <td className="px-2 py-2 text-muted-foreground">{s.description}</td>
              <td className="px-2 py-2 text-end">{s.debit ? formatCurrency(s.debit) : "—"}</td>
              <td className="px-2 py-2 text-end">{s.credit ? formatCurrency(s.credit) : "—"}</td>
              <td className="px-2 py-2 text-end font-semibold">{formatCurrency(s.running)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
