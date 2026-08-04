import { useEffect, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Sidebar } from "./Sidebar";
import { useCurrentUser } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { useStore } from "@/lib/storage";
import { settingsStore } from "@/lib/appStore";

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const user = useCurrentUser();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const settings = useStore(settingsStore);

  useEffect(() => {
    if (typeof document !== "undefined" && settings.cafeName) {
      document.title = `${settings.cafeName} — نظام نقاط البيع والمحاسبة`;
    }
  }, [settings.cafeName]);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready && !user) navigate({ to: "/login" });
  }, [ready, user, navigate]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        جارٍ التحميل…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-background" dir="rtl">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-md p-2 text-foreground hover:bg-muted"
            aria-label="فتح القائمة"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="text-sm font-semibold">{settings.cafeName}</div>
          <div className="w-9" />
        </header>
        <main key={pathname} className="route-fade flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
      <Toaster richColors position="top-center" />
    </div>
  );
}
