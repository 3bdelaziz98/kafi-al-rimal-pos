import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  Users,
  Boxes,
  BookOpen,
  BarChart3,
  Wallet,
  ListTree,
  Settings as SettingsIcon,
  LogOut,
  X,
  Coffee,
} from "lucide-react";
import { useCurrentUser, logout } from "@/lib/auth";
import { useStore } from "@/lib/storage";
import { settingsStore } from "@/lib/appStore";
import { cn } from "@/lib/utils";
import { ROLE_AR, can, type Capability } from "@/lib/permissions";

type NavItem = { to: string; label: string; icon: typeof Coffee; cap?: Capability };

// items with `cap` are hidden for roles lacking it (matching each page's own guard)
const ITEMS: NavItem[] = [
  { to: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { to: "/sales", label: "المبيعات", icon: ShoppingCart },
  { to: "/purchases", label: "المشتريات", icon: Package, cap: "purchases.all" },
  { to: "/vouchers", label: "السندات", icon: Receipt },
  { to: "/parties", label: "العملاء والموردين", icon: Users, cap: "parties.manage" },
  { to: "/inventory", label: "المخزون", icon: Boxes, cap: "inventory.manage" },
  { to: "/journal", label: "اليومية", icon: BookOpen, cap: "journal.read" },
  { to: "/reports", label: "التقارير", icon: BarChart3, cap: "reports.view" },
  { to: "/opening-balances", label: "الأرصدة الافتتاحية", icon: Wallet, cap: "opening.edit" },
  { to: "/chart-of-accounts", label: "دليل الحسابات", icon: ListTree, cap: "chart.manage" },
  { to: "/settings", label: "الإعدادات", icon: SettingsIcon, cap: "settings.manage" },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const user = useCurrentUser();
  const settings = useStore(settingsStore);
  const navigate = useNavigate();

  const visible = ITEMS.filter((it) => !it.cap || can(user?.role, it.cap));

  const handleLogout = () => {
    logout();
    navigate({ to: "/login" });
  };

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-[270px] flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:relative lg:translate-x-0",
          open ? "translate-x-0" : "translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-cafe-gold text-cafe-ink shadow-sm">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold text-white">{settings.cafeName}</div>
              <div className="text-xs text-cafe-gold-light">
                {user ? ROLE_AR[user.role] : "ضيف"}
              </div>
            </div>
          </div>
          <button
            className="lg:hidden text-white/70 hover:text-white"
            onClick={onClose}
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          {visible.map((it) => {
            const active = path === it.to || path.startsWith(it.to + "/");
            const Icon = it.icon;
            return (
              <Link
                key={it.to}
                to={it.to}
                onClick={onClose}
                className={cn(
                  "mx-2 my-0.5 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-cafe-gold text-cafe-ink shadow-sm"
                    : "text-white/85 hover:bg-cafe-navy hover:text-white",
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{it.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-white/70 transition-colors hover:bg-cafe-danger/15 hover:text-cafe-danger"
          >
            <LogOut className="h-4 w-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>
    </>
  );
}
