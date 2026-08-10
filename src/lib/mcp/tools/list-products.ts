import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from "@/data/mockData";

export default defineTool({
  name: "list_products",
  title: "قائمة المنتجات",
  description:
    "List the café's default menu/inventory items with category, unit, cost, selling price and opening quantity.",
  inputSchema: {
    categoryName: z
      .string()
      .nullable()
      .describe("Filter by Arabic category name (e.g. مشروبات ساخنة), or null for all."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ categoryName }) => {
    const catById = new Map(SEED_CATEGORIES.map((c) => [c.id, c.name]));
    const q = categoryName?.trim();
    const rows = SEED_PRODUCTS.filter(
      (p) => !q || (catById.get(p.categoryId) ?? "").includes(q),
    ).map((p) => ({
      name: p.name,
      category: catById.get(p.categoryId) ?? "",
      unit: p.unit,
      cost: p.cost,
      price: p.price,
      margin: Number((p.price - p.cost).toFixed(2)),
      openingQty: p.openingQty,
      currency: SEED_SETTINGS.currency,
    }));

    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { count: rows.length, products: rows },
    };
  },
});
