import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, Search, Phone, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import { customersStore, suppliersStore, journalStore, syncDynamicAccounts } from "@/lib/appStore";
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
import { formatCurrency, formatDate, uid } from "@/lib/formatters";
import { getAccountStatement, getBalance } from "@/lib/journalEngine";
import { useCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import type { Party } from "@/lib/types";

export const Route = createFileRoute("/_app/parties")({
  component: PartiesPage,
});

function PartiesPage() {
  const user = useCurrentUser();
  const [tab, setTab] = useState<"customers" | "suppliers">("customers");
  const [search, setSearch] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const list = tab === "customers" ? customers : suppliers;
  const filtered = list.filter(
    (p) => !search || p.name.includes(search) || p.phone.includes(search),
  );

  if (!can(user?.role, "parties.manage")) return <NoAccess />;

  return (
    <div>
      <PageHeader
        title="العملاء والموردين"
        action={
          <Button
            onClick={() => setOpenNew(true)}
            className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
          >
            <Plus className="ms-1 h-4 w-4" /> إضافة
          </Button>
        }
      />
      <Card>
        <div className="mb-3 flex gap-2">
          {(["customers", "suppliers"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-4 py-1.5 text-xs ${tab === k ? "bg-cafe-gold text-cafe-ink" : "bg-muted text-muted-foreground"}`}
            >
              {k === "customers" ? "عملاء" : "موردين"}
            </button>
          ))}
        </div>
        <div className="mb-3 flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو الهاتف"
          />
        </div>
        {filtered.length === 0 ? (
          <Empty>لا توجد جهات</Empty>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => (
              <PartyCard
                key={p.id}
                party={p}
                kind={tab}
                expanded={expanded === p.id}
                onToggle={() => setExpanded(expanded === p.id ? null : p.id)}
              />
            ))}
          </div>
        )}
      </Card>
      {openNew && <NewPartyDialog kind={tab} onClose={() => setOpenNew(false)} />}
    </div>
  );
}

function PartyCard({
  party,
  kind,
  expanded,
  onToggle,
}: {
  party: Party;
  kind: "customers" | "suppliers";
  expanded: boolean;
  onToggle: () => void;
}) {
  const entries = useStore(journalStore);
  const bal = getBalance(party.accountId);
  const stmt = getAccountStatement(party.accountId);
  const { confirm, confirmDialog } = useConfirm();

  const handleDelete = () => {
    const has = entries.some((e) => e.lines.some((l) => l.accountId === party.accountId));
    if (has) {
      toast.error("لا يمكن حذف جهة لها حركات مالية");
      return;
    }
    confirm({
      title: `حذف ${party.name}؟`,
      description: "لا يمكن التراجع عن حذف الجهة.",
      onConfirm: () => {
        if (kind === "customers") customersStore.set((p) => p.filter((x) => x.id !== party.id));
        else suppliersStore.set((p) => p.filter((x) => x.id !== party.id));
        toast.success("تم الحذف");
      },
    });
  };

  return (
    <div className="rounded-xl border border-border bg-card">
      {confirmDialog}
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between p-3 text-start"
      >
        <div className="min-w-0">
          <div className="font-semibold">{party.name}</div>
          <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="h-3 w-3" />
            {party.phone}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-end">
            <div className="text-xs text-muted-foreground">الرصيد</div>
            <div className={`text-sm font-bold ${bal < 0 ? "text-cafe-danger" : "text-cafe-gold"}`}>
              {formatCurrency(bal)}
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </button>
      {expanded && (
        <div className="border-t border-border p-3">
          <div className="mb-2 flex justify-end">
            <button
              onClick={handleDelete}
              className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {stmt.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">لا حركات</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-2 py-1.5 text-start">التاريخ</th>
                    <th className="px-2 py-1.5 text-start">المرجع</th>
                    <th className="px-2 py-1.5 text-start">البيان</th>
                    <th className="px-2 py-1.5 text-end">مدين</th>
                    <th className="px-2 py-1.5 text-end">دائن</th>
                    <th className="px-2 py-1.5 text-end">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {stmt.map((s, i) => (
                    <tr key={i} className="border-b border-border/60">
                      <td className="px-2 py-1.5">{formatDate(s.date)}</td>
                      <td className="px-2 py-1.5 font-mono">{s.reference}</td>
                      <td className="px-2 py-1.5 text-muted-foreground">{s.description}</td>
                      <td className="px-2 py-1.5 text-end">
                        {s.debit ? formatCurrency(s.debit) : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-end">
                        {s.credit ? formatCurrency(s.credit) : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-end font-semibold">
                        {formatCurrency(s.running)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NewPartyDialog({
  kind,
  onClose,
}: {
  kind: "customers" | "suppliers";
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [opening, setOpening] = useState(0);

  const onSave = () => {
    if (!name.trim()) {
      toast.error("أدخل الاسم");
      return;
    }
    const id = uid(kind === "customers" ? "c-" : "s-");
    const prefix = kind === "customers" ? "1300" : "2100";
    const accountId = `${prefix}-${id}`;
    const p: Party = {
      id,
      name: name.trim(),
      phone: phone.trim(),
      accountId,
      openingBalance: opening,
    };
    if (kind === "customers") customersStore.set((prev) => [...prev, p]);
    else suppliersStore.set((prev) => [...prev, p]);
    syncDynamicAccounts();
    toast.success("تمت الإضافة. تذكّر تحديث الأرصدة الافتتاحية إن لزم.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{kind === "customers" ? "عميل جديد" : "مورد جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">الهاتف</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
          </div>
          <div>
            <Label className="text-xs">رصيد افتتاحي</Label>
            <Input
              type="number"
              value={opening}
              onChange={(e) => setOpening(Number(e.target.value) || 0)}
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
