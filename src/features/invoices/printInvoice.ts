import { printHtml, escapeHtml } from "@/lib/print";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { settingsStore } from "@/lib/appStore";
import { payTypeLabel } from "./labels";
import type { InvoiceItem, PaymentType, Product } from "@/lib/types";

export interface PrintInvoiceInput {
  kind: "sale" | "purchase";
  reference: string;
  date: string;
  partyName: string;
  items: InvoiceItem[];
  products: Product[];
  subtotal: number;
  discount: number;
  total: number;
  paymentType: PaymentType;
  cashAmount: number;
  creditAmount: number;
  tableNo?: number;
}

/** يبني إيصالاً بعرض 80مم (مناسب للطابعات الحرارية) ويفتح حوار الطباعة. */
export function printInvoice(inv: PrintInvoiceInput): boolean {
  const cafeName = settingsStore.get().cafeName;
  const title = inv.kind === "sale" ? "فاتورة بيع" : "فاتورة شراء";
  const amountOf = (it: InvoiceItem) => (inv.kind === "sale" ? it.price : it.cost);

  const rows = inv.items
    .map((it) => {
      const name = inv.products.find((p) => p.id === it.productId)?.name ?? it.productId;
      return `<tr>
        <td>${escapeHtml(name)}</td>
        <td class="num">${it.qty}</td>
        <td class="num">${escapeHtml(formatCurrency(amountOf(it)))}</td>
        <td class="num">${escapeHtml(formatCurrency(it.qty * amountOf(it)))}</td>
      </tr>`;
    })
    .join("");

  const body = `
  <div class="center">
    <div class="bold" style="font-size:16px">${escapeHtml(cafeName)}</div>
    <div class="muted">${title}</div>
  </div>
  <div class="sep"></div>
  <div class="row"><span class="muted">رقم</span><span>${escapeHtml(inv.reference)}</span></div>
  <div class="row"><span class="muted">التاريخ</span><span>${escapeHtml(formatDate(inv.date))}</span></div>
  <div class="row"><span class="muted">${inv.kind === "sale" ? "العميل" : "المورد"}</span><span>${escapeHtml(inv.partyName)}</span></div>
  ${inv.tableNo != null ? `<div class="row"><span class="muted">الطاولة</span><span>${inv.tableNo}</span></div>` : ""}
  <div class="sep"></div>
  <table>
    <thead>
      <tr><th>الصنف</th><th class="num">كمية</th><th class="num">سعر</th><th class="num">إجمالي</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="sep"></div>
  <div class="row"><span class="muted">المجموع الفرعي</span><span>${escapeHtml(formatCurrency(inv.subtotal))}</span></div>
  ${inv.discount > 0 ? `<div class="row"><span class="muted">الخصم</span><span>${escapeHtml(formatCurrency(inv.discount))}</span></div>` : ""}
  <div class="row total"><span>الإجمالي</span><span>${escapeHtml(formatCurrency(inv.total))}</span></div>
  <div class="sep"></div>
  <div class="row"><span class="muted">الدفع</span><span>${payTypeLabel(inv.paymentType)}</span></div>
  ${
    inv.paymentType === "mixed"
      ? `<div class="row"><span class="muted">نقد</span><span>${escapeHtml(formatCurrency(inv.cashAmount))}</span></div>
         <div class="row"><span class="muted">آجل</span><span>${escapeHtml(formatCurrency(inv.creditAmount))}</span></div>`
      : ""
  }
  <div class="sep"></div>
  <div class="center muted">شكراً لزيارتكم</div>`;

  return printHtml(`${title} ${inv.reference}`, body);
}
