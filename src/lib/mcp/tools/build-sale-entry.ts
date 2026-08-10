import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { ACCOUNT_CODES, SEED_ACCOUNTS } from "@/data/accounts";
import { SEED_PRODUCTS, SEED_SETTINGS } from "@/data/mockData";

export default defineTool({
  name: "build_sale_entry",
  title: "بناء قيد مبيعات",
  description:
    "Build the double-entry journal lines for a cash café sale from a list of menu items and quantities, including revenue and cost-of-goods-sold lines. Returns a preview only; nothing is saved.",
  inputSchema: {
    items: z
      .array(
        z.object({
          productName: z.string().describe("Arabic product name from list_products."),
          qty: z.number().describe("Quantity sold."),
        }),
      )
      .describe("Sold items."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ items }) => {
    if (items.length === 0) throw new ToolError("لا توجد أصناف في الفاتورة.");
    const nameOf = (code: string) => SEED_ACCOUNTS.find((a) => a.code === code)?.nameAr ?? code;

    let revenue = 0;
    let cogs = 0;
    const detail = items.map((it) => {
      const p = SEED_PRODUCTS.find((x) => x.name === it.productName.trim());
      if (!p) throw new ToolError(`المنتج «${it.productName}» غير موجود في القائمة الافتراضية.`);
      if (!(it.qty > 0)) throw new ToolError(`الكمية غير صالحة للمنتج «${p.name}».`);
      revenue += p.price * it.qty;
      cogs += p.cost * it.qty;
      return { product: p.name, qty: it.qty, unitPrice: p.price, lineTotal: p.price * it.qty };
    });

    const r2 = (n: number) => Number(n.toFixed(2));
    const lines = [
      {
        accountCode: ACCOUNT_CODES.SALES_CASH,
        accountName: nameOf(ACCOUNT_CODES.SALES_CASH),
        debit: r2(revenue),
        credit: 0,
      },
      {
        accountCode: ACCOUNT_CODES.SALES_REV,
        accountName: nameOf(ACCOUNT_CODES.SALES_REV),
        debit: 0,
        credit: r2(revenue),
      },
      {
        accountCode: ACCOUNT_CODES.COGS,
        accountName: nameOf(ACCOUNT_CODES.COGS),
        debit: r2(cogs),
        credit: 0,
      },
      {
        accountCode: ACCOUNT_CODES.INVENTORY,
        accountName: nameOf(ACCOUNT_CODES.INVENTORY),
        debit: 0,
        credit: r2(cogs),
      },
    ];

    const result = {
      currency: SEED_SETTINGS.currency,
      items: detail,
      totalSale: r2(revenue),
      totalCost: r2(cogs),
      grossProfit: r2(revenue - cogs),
      lines,
      note: "معاينة فقط — لا يتم حفظ القيد؛ أدخله من شاشة المبيعات أو اليومية في التطبيق.",
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  },
});
