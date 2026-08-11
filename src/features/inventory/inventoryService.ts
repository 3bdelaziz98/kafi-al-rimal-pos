import {
  productsStore,
  categoriesStore,
  salesStore,
  purchasesStore,
  customersStore,
  suppliersStore,
  settingsStore,
} from "@/lib/appStore";
import { uid } from "@/lib/formatters";
import { productDraftSchema, firstIssueMessage } from "@/lib/schemas";
import type { Product } from "@/lib/types";

/** طبقة الوصول لبيانات المخزون والفئات — تُستبدل بـ API لاحقاً دون تغيير المكونات. */

export interface ProductDraft {
  name: string;
  categoryId: string;
  unit: string;
  cost: number;
  price: number;
  openingQty: number;
}

export type SaveProductResult = { ok: true; product: Product } | { ok: false; error: string };

export function saveProduct(draft: ProductDraft, existing?: Product): SaveProductResult {
  const parsed = productDraftSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: firstIssueMessage(parsed.error) };
  if (existing) {
    const product = { ...existing, ...draft };
    productsStore.set((prev) => prev.map((p) => (p.id === existing.id ? product : p)));
    return { ok: true, product };
  }
  const product: Product = { id: uid("p-"), ...draft };
  productsStore.set((prev) => [...prev, product]);
  return { ok: true, product };
}

export function deleteProduct(id: string) {
  productsStore.set((prev) => prev.filter((x) => x.id !== id));
}

/* ===== الفئات ===== */

export function addCategory(name: string) {
  if (!name.trim()) return;
  categoriesStore.set((p) => [...p, { id: uid("cat-"), name: name.trim() }]);
}

export function renameCategory(id: string, name: string) {
  categoriesStore.set((p) => p.map((x) => (x.id === id ? { ...x, name } : x)));
}

export function deleteCategory(id: string) {
  categoriesStore.set((p) => p.filter((x) => x.id !== id));
}

/* ===== حركات الصنف ===== */

export interface MovementRow {
  date: string;
  reference: string;
  party: string;
  in: number;
  out: number;
  balance: number;
}

function parseDateTs(d: string): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
}

/** يبني كشف حركة صنف (افتتاحي + مشتريات واردة + مبيعات صادرة) برصيد تراكمي. */
export function getProductMovements(product: Product): MovementRow[] {
  const rows: Array<Omit<MovementRow, "balance"> & { ts: number }> = [];

  if (product.openingQty > 0) {
    rows.push({
      date: settingsStore.get().fiscalStart,
      reference: "OPN-001",
      party: "أرصدة افتتاحية",
      in: product.openingQty,
      out: 0,
      ts: 0,
    });
  }

  const suppliers = suppliersStore.get();
  for (const pu of purchasesStore.get()) {
    const qty = pu.items.filter((i) => i.productId === product.id).reduce((s, i) => s + i.qty, 0);
    if (qty > 0) {
      rows.push({
        date: pu.date,
        reference: pu.reference,
        party: suppliers.find((x) => x.id === pu.supplierId)?.name || "-",
        in: qty,
        out: 0,
        ts: parseDateTs(pu.date),
      });
    }
  }

  const customers = customersStore.get();
  for (const s of salesStore.get()) {
    const qty = s.items
      .filter((i) => i.productId === product.id)
      .reduce((sum, i) => sum + i.qty, 0);
    if (qty > 0) {
      rows.push({
        date: s.date,
        reference: s.reference,
        party: s.customerId ? customers.find((x) => x.id === s.customerId)?.name || "-" : "نقدي",
        in: 0,
        out: qty,
        ts: parseDateTs(s.date),
      });
    }
  }

  rows.sort((a, b) => a.ts - b.ts);

  let running = 0;
  return rows.map(({ ts: _ts, ...r }) => {
    running += r.in - r.out;
    return { ...r, balance: running };
  });
}
