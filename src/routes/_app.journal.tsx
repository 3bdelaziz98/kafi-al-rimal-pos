import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2, ChevronDown, Link as LinkIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import { journalStore, accountsStore } from "@/lib/appStore";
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
import { formatCurrency, formatDate, todayISO } from "@/lib/formatters";
import { createEntry, deleteEntry, validateJournalEntry } from "@/lib/journalEngine";
import { filterByDateRange } from "@/lib/reportService";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getErrorMessage } from "@/lib/errors";
import type { JournalLine, JournalSource } from "@/lib/types";

export const Route = createFileRoute("/_app/journal")({
  component: JournalPage,
});

const TYPE_LABEL: Record<JournalSource, { label: string; color: string }> = {
  sale: { label: "بيع", color: "bg-cafe-success/15 text-cafe-success" },
  purchase: { label: "شراء", color: "bg-cafe-navy/15 text-cafe-navy" },
  voucher: { label: "سند", color: "bg-cafe-gold/20 text-cafe-ink" },
  opening: { label: "افتتاحي", color: "bg-muted text-foreground" },
  manual: { label: "يدوي", color: "bg-accent text-accent-foreground" },
};

const SOURCE_TO_ROUTE: Partial<Record<JournalSource, string>> = {
  sale: "/sales",
  purchase: "/purchases",
  voucher: "/vouchers",
};

function JournalPage() {
  const user = useCurrentUser();
  const entries = useStore(journalStore);
  const accounts = useStore(accountsStore);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [type, setType] = useState<"all" | JournalSource>("all");
  const [accountFilter, setAccountFilter] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { confirm, confirmDialog } = useConfirm();

  const filtered = useMemo(() => {
    let res = entries;
    if (dateFrom || dateTo)
      res = filterByDateRange(res, dateFrom || undefined, dateTo || undefined);
    if (type !== "all") res = res.filter((e) => e.source === type);
    if (accountFilter) res = res.filter((e) => e.lines.some((l) => l.accountId === accountFilter));
    return [...res].sort((a, b) => b.createdAt - a.createdAt);
  }, [entries, dateFrom, dateTo, type, accountFilter]);

  if (!can(user?.role, "journal.read")) return <NoAccess />;

  const canWrite = can(user?.role, "journal.write");

  return (
    <div>
      <PageHeader
        title="دفتر اليومية"
        action={
          canWrite && (
            <Button
              onClick={() => setOpenNew(true)}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="ms-1 h-4 w-4" /> قيد يدوي
            </Button>
          )
        }
      />

      <Card className="mb-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <div>
            <Label className="text-xs">من</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">إلى</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">النوع</Label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "all" | JournalSource)}
              className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
            >
              <option value="all">كل الأنواع</option>
              <option value="sale">مبيعات</option>
              <option value="purchase">مشتريات</option>
              <option value="voucher">سند</option>
              <option value="opening">افتتاحي</option>
              <option value="manual">يدوي</option>
            </select>
          </div>
          <div>
            <Label className="text-xs">الحساب</Label>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
            >
              <option value="">— الكل —</option>
              {accounts
                .filter((a) => !a.isParent)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} - {a.nameAr}
                  </option>
                ))}
            </select>
          </div>
        </div>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <Empty>لا توجد قيود</Empty>
        ) : (
          <div className="space-y-2">
            {filtered.map((e) => {
              const total = e.lines.reduce((s, l) => s + l.debit, 0);
              const t = TYPE_LABEL[e.source];
              const isOpen = expanded === e.id;
              return (
                <div key={e.id} className="rounded-xl border border-border bg-card">
                  <button
                    onClick={() => setExpanded(isOpen ? null : e.id)}
                    className="flex w-full items-center justify-between gap-2 p-3 text-start"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {e.reference}
                        </span>
                        <span className={`rounded-md px-2 py-0.5 text-xs ${t.color}`}>
                          {t.label}
                        </span>
                        <span className="text-xs text-muted-foreground">{formatDate(e.date)}</span>
                      </div>
                      <div className="mt-1 truncate text-sm">{e.description}</div>
                    </div>
                    <div className="text-end">
                      <div className="text-xs text-muted-foreground">مدين</div>
                      <div className="font-bold text-cafe-gold">{formatCurrency(total)}</div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border p-3">
                      <table className="w-full text-xs">
                        <thead className="text-muted-foreground">
                          <tr className="border-b border-border">
                            <th className="px-2 py-1 text-start">الحساب</th>
                            <th className="px-2 py-1 text-end">مدين</th>
                            <th className="px-2 py-1 text-end">دائن</th>
                          </tr>
                        </thead>
                        <tbody>
                          {e.lines.map((l, i) => (
                            <tr key={i} className="border-b border-border/40">
                              <td className="px-2 py-1">
                                {accounts.find((a) => a.id === l.accountId)?.nameAr || l.accountId}
                              </td>
                              <td className="px-2 py-1 text-end">
                                {l.debit ? formatCurrency(l.debit) : "—"}
                              </td>
                              <td className="px-2 py-1 text-end">
                                {l.credit ? formatCurrency(l.credit) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="mt-2 flex justify-end gap-2">
                        {SOURCE_TO_ROUTE[e.source] && (
                          <Link
                            to={SOURCE_TO_ROUTE[e.source]!}
                            className="inline-flex items-center gap-1 rounded-md bg-cafe-navy/10 px-2 py-1 text-xs text-cafe-navy"
                          >
                            <LinkIcon className="h-3 w-3" /> فتح المصدر
                          </Link>
                        )}
                        {e.source === "manual" && canWrite && (
                          <button
                            onClick={() =>
                              confirm({
                                title: `حذف القيد ${e.reference}؟`,
                                description: "لا يمكن التراجع عن حذف القيد.",
                                onConfirm: () => {
                                  deleteEntry(e.id);
                                  toast.success("تم الحذف");
                                },
                              })
                            }
                            className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {confirmDialog}
      {openNew && <ManualEntryDialog onClose={() => setOpenNew(false)} />}
    </div>
  );
}

function ManualEntryDialog({ onClose }: { onClose: () => void }) {
  const accounts = useStore(accountsStore);
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<JournalLine[]>([
    { accountId: "", debit: 0, credit: 0 },
    { accountId: "", debit: 0, credit: 0 },
  ]);

  const td = lines.reduce((s, l) => s + (l.debit || 0), 0);
  const tc = lines.reduce((s, l) => s + (l.credit || 0), 0);
  const diff = Math.round((td - tc) * 100) / 100;

  const update = (idx: number, patch: Partial<JournalLine>) =>
    setLines((p) => p.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const onSave = () => {
    if (!description.trim()) {
      toast.error("أدخل البيان");
      return;
    }
    const v = validateJournalEntry(lines);
    if (!v.valid) {
      toast.error(v.error || "قيد غير صالح");
      return;
    }
    try {
      createEntry({ date, source: "manual", description, lines });
      toast.success("تم حفظ القيد");
      onClose();
    } catch (e) {
      toast.error(getErrorMessage(e, "فشل حفظ القيد"));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>قيد محاسبي يدوي</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">التاريخ</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">البيان</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>

          <div className="rounded-xl border border-border p-3">
            <div className="space-y-2">
              {lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                  <select
                    value={l.accountId}
                    onChange={(e) => update(idx, { accountId: e.target.value })}
                    className="col-span-5 rounded-md border border-input bg-background p-1.5"
                  >
                    <option value="">— اختر —</option>
                    {accounts
                      .filter((a) => !a.isParent)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} - {a.nameAr}
                        </option>
                      ))}
                  </select>
                  <Input
                    type="number"
                    value={l.debit || ""}
                    onChange={(e) => update(idx, { debit: Number(e.target.value) || 0, credit: 0 })}
                    className="col-span-3 text-xs"
                    placeholder="0.00"
                  />
                  <Input
                    type="number"
                    value={l.credit || ""}
                    onChange={(e) => update(idx, { credit: Number(e.target.value) || 0, debit: 0 })}
                    className="col-span-3 text-xs"
                    placeholder="0.00"
                  />
                  <button
                    onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                    className="col-span-1 text-cafe-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              onClick={() => setLines((p) => [...p, { accountId: "", debit: 0, credit: 0 }])}
              className="mt-2 bg-cafe-navy text-white hover:bg-cafe-navy/90"
            >
              <Plus className="h-3.5 w-3.5" /> سطر
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-border p-3 text-sm">
            <div className="text-center">
              <div className="text-xs text-muted-foreground">مدين</div>
              <div className="font-bold">{formatCurrency(td)}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-muted-foreground">دائن</div>
              <div className="font-bold">{formatCurrency(tc)}</div>
            </div>
            <div className="text-center">
              <div className="text-xs text-muted-foreground">الفرق</div>
              <div className={`font-bold ${diff === 0 ? "text-cafe-success" : "text-cafe-danger"}`}>
                {formatCurrency(diff)}
              </div>
            </div>
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button
            onClick={onSave}
            disabled={diff !== 0}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
          >
            حفظ القيد
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
