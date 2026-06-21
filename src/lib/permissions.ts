import type { Role } from "./types";

export const ROLE_AR: Record<Role, string> = {
  Admin: "مدير",
  Accountant: "محاسب",
  Cashier: "كاشير",
  Viewer: "مشاهد",
};

export type Capability =
  | "sales.add"
  | "sales.editDelete"
  | "purchases.all"
  | "vouchers.add"
  | "vouchers.editDelete"
  | "journal.read"
  | "journal.write"
  | "reports.view"
  | "opening.edit"
  | "opening.unlock"
  | "chart.manage"
  | "settings.manage"
  | "inventory.manage"
  | "parties.manage";

const MATRIX: Record<Role, Capability[]> = {
  Admin: [
    "sales.add",
    "sales.editDelete",
    "purchases.all",
    "vouchers.add",
    "vouchers.editDelete",
    "journal.read",
    "journal.write",
    "reports.view",
    "opening.edit",
    "opening.unlock",
    "chart.manage",
    "settings.manage",
    "inventory.manage",
    "parties.manage",
  ],
  Accountant: [
    "sales.add",
    "sales.editDelete",
    "purchases.all",
    "vouchers.add",
    "vouchers.editDelete",
    "journal.read",
    "journal.write",
    "reports.view",
    "opening.edit",
    "inventory.manage",
    "parties.manage",
  ],
  Cashier: ["sales.add", "vouchers.add"],
  Viewer: ["journal.read", "reports.view"],
};

export function can(role: Role | undefined | null, cap: Capability): boolean {
  if (!role) return false;
  return MATRIX[role].includes(cap);
}
