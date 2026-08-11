import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Plus, Trash2, Pencil, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import {
  settingsStore,
  usersStore,
  walletsStore,
  journalStore,
  syncDynamicAccounts,
  accountsStore,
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
import { uid, formatCurrency } from "@/lib/formatters";
import { useCurrentUser } from "@/lib/auth";
import { getBalance } from "@/lib/journalEngine";
import { downloadBackup, restoreBackup } from "@/lib/backup";
import type { Role, User, Wallet } from "@/lib/types";
import { ROLE_AR, can } from "@/lib/permissions";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const user = useCurrentUser();
  if (!can(user?.role, "settings.manage")) return <NoAccess />;
  return (
    <div>
      <PageHeader title="الإعدادات" />
      <BusinessCard />
      <UsersCard />
      <WalletsCard />
      <LowStockCard />
      <BackupCard />
    </div>
  );
}

function BackupCard() {
  const fileRef = useRef<HTMLInputElement>(null);
  const { confirm, confirmDialog } = useConfirm();

  const handleImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      confirm({
        title: "استيراد النسخة الاحتياطية؟",
        description:
          "سيستبدل الاستيراد كل البيانات الحالية (الفواتير، القيود، المنتجات…) ولا يمكن التراجع.",
        confirmLabel: "استيراد واستبدال",
        onConfirm: () => {
          const result = restoreBackup(raw);
          if (result.ok) {
            toast.success("تم استيراد النسخة الاحتياطية بنجاح");
          } else {
            toast.error(result.error);
          }
        },
      });
    };
    reader.onerror = () => toast.error("تعذّرت قراءة الملف");
    reader.readAsText(file);
  };

  return (
    <Card className="mt-4">
      {confirmDialog}
      <h3 className="mb-1 text-base font-semibold">النسخ الاحتياطي</h3>
      <p className="mb-3 text-xs text-muted-foreground">
        البيانات محفوظة على هذا الجهاز فقط. صدّر نسخة احتياطية بشكل دوري لحمايتها من الفقدان.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            downloadBackup();
            toast.success("تم تنزيل النسخة الاحتياطية");
          }}
          className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
        >
          <Download className="ms-1 h-4 w-4" /> تصدير نسخة احتياطية
        </Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload className="ms-1 h-4 w-4" /> استيراد نسخة احتياطية
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
            e.target.value = "";
          }}
        />
      </div>
    </Card>
  );
}

function BusinessCard() {
  const s = useStore(settingsStore);
  const [name, setName] = useState(s.cafeName);
  const [currency, setCurrency] = useState(s.currency);
  const [fiscal, setFiscal] = useState(s.fiscalStart);
  return (
    <Card className="mb-4">
      <h3 className="mb-3 text-base font-semibold">بيانات المنشأة</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label className="text-xs">اسم الكافي</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">العملة</Label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
          >
            <option value="ILS">شيكل (₪)</option>
            <option value="USD">دولار ($)</option>
            <option value="JOD">دينار (د.أ)</option>
          </select>
        </div>
        <div>
          <Label className="text-xs">بداية السنة المالية</Label>
          <Input type="date" value={fiscal} onChange={(e) => setFiscal(e.target.value)} dir="ltr" />
        </div>
      </div>
      <div className="mt-3 text-end">
        <Button
          onClick={() => {
            settingsStore.set((p) => ({ ...p, cafeName: name, currency, fiscalStart: fiscal }));
            toast.success("تم الحفظ");
          }}
          className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
        >
          حفظ
        </Button>
      </div>
    </Card>
  );
}

function UsersCard() {
  const users = useStore(usersStore);
  const [edit, setEdit] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const { confirm, confirmDialog } = useConfirm();

  const handleDelete = (u: User) => {
    const admins = users.filter((x) => x.role === "Admin");
    if (u.role === "Admin" && admins.length === 1) {
      toast.error("لا يمكن حذف آخر مدير");
      return;
    }
    confirm({
      title: `حذف المستخدم ${u.name}؟`,
      description: "لا يمكن التراجع عن حذف المستخدم.",
      onConfirm: () => {
        usersStore.set((p) => p.filter((x) => x.id !== u.id));
        toast.success("تم");
      },
    });
  };

  return (
    <Card className="mb-4">
      {confirmDialog}
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">إدارة المستخدمين</h3>
        <Button
          onClick={() => setOpen(true)}
          className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
        >
          <Plus className="ms-1 h-4 w-4" /> مستخدم
        </Button>
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-start">الاسم</th>
            <th className="px-2 py-2 text-start">البريد</th>
            <th className="px-2 py-2 text-start">الدور</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-border/60">
              <td className="px-2 py-2">{u.name}</td>
              <td className="px-2 py-2 font-mono text-xs">{u.email}</td>
              <td className="px-2 py-2">
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{ROLE_AR[u.role]}</span>
              </td>
              <td className="px-2 py-2 text-end">
                <button
                  onClick={() => setEdit(u)}
                  className="rounded-md p-1.5 text-cafe-navy hover:bg-cafe-navy/10"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(u)}
                  className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && <UserDialog onClose={() => setOpen(false)} />}
      {edit && <UserDialog user={edit} onClose={() => setEdit(null)} />}
    </Card>
  );
}

function UserDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(user?.role || "Cashier");

  const onSave = () => {
    if (!name.trim() || !email.trim()) {
      toast.error("أكمل الحقول");
      return;
    }
    if (user) {
      usersStore.set((p) =>
        p.map((u) =>
          u.id === user.id ? { ...u, name, role, password: password || u.password } : u,
        ),
      );
    } else {
      if (!password) {
        toast.error("كلمة المرور مطلوبة");
        return;
      }
      usersStore.set((p) => [...p, { id: uid("u-"), name, email, password, role }]);
    }
    toast.success("تم");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{user ? "تعديل مستخدم" : "مستخدم جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">البريد</Label>
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              dir="ltr"
              disabled={!!user}
            />
          </div>
          <div>
            <Label className="text-xs">{user ? "كلمة مرور جديدة (اختياري)" : "كلمة المرور"}</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              dir="ltr"
            />
          </div>
          <div>
            <Label className="text-xs">الدور</Label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
            >
              <option value="Admin">مدير</option>
              <option value="Accountant">محاسب</option>
              <option value="Cashier">كاشير</option>
              <option value="Viewer">مشاهد</option>
            </select>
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

function WalletsCard() {
  const wallets = useStore(walletsStore);
  useStore(journalStore);
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<Wallet | null>(null);
  const { confirm, confirmDialog } = useConfirm();

  const handleAdd = () => {
    if (!name.trim()) return;
    const id = uid("w-");
    // sequential code under 1200 (e.g. 1200-w1, 1200-w2…)
    const used = new Set(
      walletsStore
        .get()
        .map((w) => w.accountId)
        .filter((a) => /^1200-w\d+$/.test(a)),
    );
    let n = 1;
    while (used.has(`1200-w${n}`)) n++;
    const accountId = `1200-w${n}`;
    walletsStore.set((p) => [...p, { id, name: name.trim(), accountId, openingBalance: 0 }]);
    syncDynamicAccounts();
    setName("");
    toast.success("تمت الإضافة");
  };

  const handleDelete = (w: Wallet) => {
    const used = journalStore.get().some((e) => e.lines.some((l) => l.accountId === w.accountId));
    if (used) {
      toast.error("لا يمكن حذف محفظة لها حركات");
      return;
    }
    confirm({
      title: `حذف المحفظة ${w.name}؟`,
      description: "سيُحذف حسابها من دليل الحسابات أيضاً.",
      onConfirm: () => {
        walletsStore.set((p) => p.filter((x) => x.id !== w.id));
        accountsStore.set((p) => p.filter((a) => a.id !== w.accountId));
        toast.success("تم");
      },
    });
  };

  return (
    <Card className="mb-4">
      {confirmDialog}
      <h3 className="mb-3 text-base font-semibold">المحافظ والصناديق</h3>
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-start">الاسم</th>
            <th className="px-2 py-2 text-start">الرمز</th>
            <th className="px-2 py-2 text-end">الرصيد</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {wallets.map((w) => (
            <tr key={w.id} className="border-b border-border/60">
              <td className="px-2 py-2">
                {edit?.id === w.id ? (
                  <Input
                    value={edit.name}
                    onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                    onBlur={() => {
                      walletsStore.set((p) =>
                        p.map((x) => (x.id === w.id ? { ...x, name: edit.name } : x)),
                      );
                      syncDynamicAccounts();
                      setEdit(null);
                    }}
                    autoFocus
                  />
                ) : (
                  <button onClick={() => setEdit(w)} className="hover:text-cafe-gold">
                    {w.name}
                  </button>
                )}
              </td>
              <td className="px-2 py-2 font-mono text-xs">{w.accountId}</td>
              <td className="px-2 py-2 text-end font-semibold text-cafe-gold">
                {formatCurrency(getBalance(w.accountId))}
              </td>
              <td className="px-2 py-2 text-end">
                <button
                  onClick={() => handleDelete(w)}
                  className="rounded-md p-1.5 text-cafe-danger hover:bg-cafe-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اسم محفظة جديدة"
        />
        <Button onClick={handleAdd} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
          <Plus className="ms-1 h-4 w-4" /> إضافة
        </Button>
      </div>
    </Card>
  );
}

function LowStockCard() {
  const s = useStore(settingsStore);
  const [val, setVal] = useState(s.lowStockThreshold);
  return (
    <Card>
      <h3 className="mb-3 text-base font-semibold">حد المخزون المنخفض</h3>
      <div className="flex items-end gap-2">
        <div className="flex-1 max-w-xs">
          <Label className="text-xs">تظهر تحذيرات المخزون عند الوصول إلى</Label>
          <Input type="number" value={val} onChange={(e) => setVal(Number(e.target.value) || 0)} />
        </div>
        <Button
          onClick={() => {
            settingsStore.set((p) => ({ ...p, lowStockThreshold: val }));
            toast.success("تم");
          }}
          className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
        >
          حفظ
        </Button>
      </div>
    </Card>
  );
}
