import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Coffee } from "lucide-react";
import { login, useCurrentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useStore } from "@/lib/storage";
import { settingsStore } from "@/lib/appStore";

export const Route = createFileRoute("/login")({
  ssr: false,
  component: LoginPage,
});

const TEST_ACCOUNTS = [
  { email: "admin@cafe.ps", pw: "admin123", role: "مدير" },
  { email: "accountant@cafe.ps", pw: "acc123", role: "محاسب" },
  { email: "cashier@cafe.ps", pw: "cash123", role: "كاشير" },
  { email: "viewer@cafe.ps", pw: "view123", role: "مشاهد" },
];

function LoginPage() {
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [email, setEmail] = useState("admin@cafe.ps");
  const [password, setPassword] = useState("admin123");
  const settings = useStore(settingsStore);

  useEffect(() => {
    if (typeof document !== "undefined" && settings.cafeName) {
      document.title = `${settings.cafeName} — نظام نقاط البيع والمحاسبة`;
    }
  }, [settings.cafeName]);

  useEffect(() => {
    if (user) navigate({ to: "/dashboard" });
  }, [user, navigate]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const u = login(email, password);
    if (!u) {
      toast.error("بيانات الدخول غير صحيحة");
      return;
    }
    toast.success(`مرحباً، ${u.name}`);
    navigate({ to: "/dashboard" });
  };

  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-background px-4 py-10"
    >
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-border bg-card p-7 shadow-lg">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-cafe-gold text-cafe-ink shadow-sm">
              <Coffee className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold">{settings.cafeName}</h1>
            <p className="mt-1 text-sm text-muted-foreground">نظام نقاط البيع والمحاسبة</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                dir="ltr"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="password">كلمة المرور</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
                className="mt-1"
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              تسجيل الدخول
            </Button>
          </form>

          <div className="mt-6 rounded-lg border border-border bg-muted/40 p-3">
            <div className="mb-2 text-xs font-semibold text-muted-foreground">حسابات تجريبية:</div>
            <div className="space-y-1.5 text-xs">
              {TEST_ACCOUNTS.map((a) => (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.pw);
                  }}
                  className="flex w-full items-center justify-between rounded-md bg-card px-2.5 py-1.5 text-start hover:bg-accent"
                >
                  <span dir="ltr" className="font-mono text-[11px] text-foreground">
                    {a.email}
                  </span>
                  <span className="text-cafe-gold">{a.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
