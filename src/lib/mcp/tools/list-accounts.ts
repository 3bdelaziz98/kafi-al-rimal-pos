import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SEED_ACCOUNTS } from "@/data/accounts";

export default defineTool({
  name: "list_accounts",
  title: "دليل الحسابات",
  description:
    "List the café's default chart of accounts (رقم الحساب، الاسم العربي، النوع، الحساب الأب). Optionally filter by account type or search text.",
  inputSchema: {
    type: z
      .enum(["asset", "liability", "equity", "revenue", "expense"])
      .nullable()
      .describe("Filter by account type, or null for all types."),
    search: z.string().nullable().describe("Filter by Arabic name or code substring, or null."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ type, search }) => {
    const q = search?.trim();
    const rows = SEED_ACCOUNTS.filter(
      (a) =>
        (!type || a.type === type) && (!q || a.nameAr.includes(q) || a.code.includes(q)),
    ).map((a) => ({
      code: a.code,
      nameAr: a.nameAr,
      type: a.type,
      normalBalance: a.normalBalance,
      parentCode: a.parentId,
      isParent: Boolean(a.isParent),
    }));

    return {
      content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      structuredContent: { count: rows.length, accounts: rows },
    };
  },
});