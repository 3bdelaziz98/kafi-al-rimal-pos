import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-5 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

/** Unified "not authorized" screen shown when the current role lacks a page-level capability. */
export function NoAccess() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-cafe-danger/10">
        <ShieldAlert className="h-7 w-7 text-cafe-danger" />
      </div>
      <h2 className="text-lg font-bold text-foreground">غير مصرّح بالوصول</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        ليس لديك صلاحية لعرض هذه الصفحة. تواصل مع المدير إذا كنت بحاجة إلى هذا الوصول.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex items-center justify-center rounded-md bg-cafe-gold px-4 py-2 text-sm font-medium text-cafe-ink transition-colors hover:bg-cafe-gold-light"
      >
        العودة إلى لوحة التحكم
      </Link>
    </div>
  );
}
