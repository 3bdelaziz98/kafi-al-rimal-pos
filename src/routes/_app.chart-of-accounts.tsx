import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import { accountsStore, journalStore } from "@/lib/appStore";
import { Card, PageHeader, Empty, NoAccess } from "@/components/common/PageHeader";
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
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import type { Account, AccountType, NormalBalance } from "@/lib/types";
import { getAccountStatement } from "@/lib/journalEngine";
import { formatCurrency, formatDate, uid } from "@/lib/formatters";

export const Route = createFileRoute("/_app/chart-of-accounts")({
  component: ChartPage,
});

const TYPE_BADGE: Record<AccountType, { label: string; cls: string }> = {
  asset: { label: "أصول", cls: "bg-blue-100 text-blue-700" },
  liability: { label: "التزامات", cls: "bg-orange-100 text-orange-700" },
  equity: { label: "حقوق ملكية", cls: "bg-purple-100 text-purple-700" },
  revenue: { label: "إيرادات", cls: "bg-green-100 text-green-700" },
  expense: { label: "مصروفات", cls: "bg-red-100 text-red-700" },
};

function ChartPage() {
  const user = useCurrentUser();
  const accounts = useStore(accountsStore);
  useStore(journalStore);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | AccountType>("all");
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Account | null>(null);
  const [view, setView] = useState<Account | null>(null);
  const { confirm, confirmDialog } = useConfirm();

  if (!can(user?.role, "chart.manage")) return <NoAccess />;

  const handleDelete = (a: Account) => {
    if (a.isParent) {
      toast.error("احذف الحسابات الفرعية أولاً");
      return;
    }
    const hasMovements = journalStore
      .get()
      .some((e) => e.lines.some((l) => l.accountId === a.id));
    if (hasMovements) {
      toast.error("احذف حركات الحساب أولاً");
      return;
    }
    confirm({
      title: `حذف الحساب ${a.nameAr}؟`,
      description: "لا يمكن التراجع عن حذف الحساب.",
      onConfirm: () => {
        accountsStore.set((p) => p.filter((x) => x.id !== a.id));
        toast.success("تم الحذف");
      },
    });
  };

  const filtered = accounts
    .filter(
      (a) =>
        (typeFilter === "all" || a.type === typeFilter) &&
        (!search || a.nameAr.includes(search) || a.code.includes(search)),
    )
    .sort((a, b) => a.code.localeCompare(b.code));

  return (
    <div>
      <PageHeader
        title="دليل الحسابات"
        action={
          <Button
            onClick={() => setOpen(true)}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
          >
            <Plus className="ms-1 h-4 w-4" /> إضافة حساب
          </Button>
        }
      />
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث"
              className="w-48"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | AccountType)}
            className="rounded-md border border-input bg-background p-2 text-sm"
          >
            <option value="all">كل الأنواع</option>
            <option value="asset">أصول</option>
            <option value="liability">التزامات</option>
            <option value="equity">حقوق ملكية</option>
            <option value="revenue">إيرادات</option>
            <option value="expense">مصروفات</option>
          </select>
        </div>
        <div className="overflow-x-auto" dir="ltr">
          <table className="w-full text-sm" dir="rtl">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-2 py-2 text-start">الرمز</th>
                <th className="px-2 py-2 text-start">الاسم</th>
                <th className="px-2 py-2 text-start">النوع</th>
                <th className="px-2 py-2 text-start">الطبيعة</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const isChild = !!a.parentId && !a.isParent;
                const badge = TYPE_BADGE[a.type];
                return (
                  <tr
                    key={a.id}
                    className={`border-b border-border/60 ${a.isParent ? "bg-cafe-gold/5" : ""}`}
                  >
                    <td
                      className={`px-2 py-2 font-mono text-xs ${a.isParent ? "font-bold" : ""}`}
                      style={isChild ? { paddingInlineStart: 24 } : undefined}
                    >
                      {a.code}
                    </td>
                    <td className={`px-2 py-2 ${a.isParent ? "font-bold" : ""}`}>
                      <button onClick={() => setView(a)} className="hover:text-cafe-gold">
                        {a.nameAr}
                      </button>
                    </td>
                    <td className="px-2 py-2">
                      <span className={`rounded-md px-2 py-0.5 text-xs ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-xs text-muted-foreground">
                      {a.normalBalance === "debit" ? "مدين" : "دائن"}
                    </td>
                    <td className="px-2 py-2 text-end">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          onClick={() => setEdit(a)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-cafe-navy hover:bg-cafe-navy/10"
                          aria-label="تعديل"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(a)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-cafe-danger hover:bg-cafe-danger/10"
                          aria-label="حذف"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {confirmDialog}
      {open && <AccountDialog onClose={() => setOpen(false)} />}
      {edit && <AccountDialog account={edit} onClose={() => setEdit(null)} />}
      {view && <AccountStatementDialog account={view} onClose={() => setView(null)} />}
    </div>
  );
}

function AccountDialog({ account, onClose }: { account?: Account; onClose: () => void }) {
  const accounts = useStore(accountsStore);
  const [code, setCode] = useState(account?.code || "");
  const [nameAr, setNameAr] = useState(account?.nameAr || "");
  const [type, setType] = useState<AccountType>(account?.type || "asset");
  const [normalBalance, setNormalBalance] = useState<NormalBalance>(
    account?.normalBalance || "debit",
  );
  const [parentId, setParentId] = useState(account?.parentId || "");

  const onSave = () => {
    if (!code.trim() || !nameAr.trim()) {
      toast.error("أكمل الحقول");
      return;
    }
    if (account) {
      accountsStore.set((p) => p.map((a) => (a.id === account.id ? { ...a, nameAr } : a)));
    } else {
      if (accounts.some((a) => a.code === code)) {
        toast.error("الرمز موجود مسبقاً");
        return;
      }
      accountsStore.set((p) => [
        ...p,
        { id: uid("acc-"), code, nameAr, type, normalBalance, parentId: parentId || null },
      ]);
    }
    toast.success("تم الحفظ");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{account ? "تعديل حساب" : "حساب جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">الرمز</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} disabled={!!account} />
          </div>
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
          </div>
          {!account && (
            <>
              <div>
                <Label className="text-xs">النوع</Label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as AccountType)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  <option value="asset">أصول</option>
                  <option value="liability">التزامات</option>
                  <option value="equity">حقوق ملكية</option>
                  <option value="revenue">إيرادات</option>
                  <option value="expense">مصروفات</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">الطبيعة</Label>
                <select
                  value={normalBalance}
                  onChange={(e) => setNormalBalance(e.target.value as NormalBalance)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  <option value="debit">مدين</option>
                  <option value="credit">دائن</option>
                </select>
              </div>
              <div>
                <Label className="text-xs">الحساب الأب</Label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
                >
                  <option value="">— بدون —</option>
                  {accounts
                    .filter((a) => a.isParent || !a.parentId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} - {a.nameAr}
                      </option>
                    ))}
                </select>
              </div>
            </>
          )}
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

function AccountStatementDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const stmt = getAccountStatement(account.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {account.code} — {account.nameAr}
          </DialogTitle>
        </DialogHeader>
        {stmt.length === 0 ? (
          <Empty>لا حركات</Empty>
        ) : (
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
              {stmt.map((s, i) => (
                <tr key={i} className="border-b border-border/40">
                  <td className="px-2 py-2">{formatDate(s.date)}</td>
                  <td className="px-2 py-2 font-mono">{s.reference}</td>
                  <td className="px-2 py-2 text-muted-foreground">{s.description}</td>
                  <td className="px-2 py-2 text-end">{s.debit ? formatCurrency(s.debit) : "—"}</td>
                  <td className="px-2 py-2 text-end">
                    {s.credit ? formatCurrency(s.credit) : "—"}
                  </td>
                  <td className="px-2 py-2 text-end font-semibold">{formatCurrency(s.running)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DialogContent>
    </Dialog>
  );
}
