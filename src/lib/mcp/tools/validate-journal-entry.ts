import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SEED_ACCOUNTS } from "@/data/accounts";

export default defineTool({
  name: "validate_journal_entry",
  title: "تدقيق قيد يومية",
  description:
    "Validate a double-entry journal entry: checks that debits equal credits, that each line has exactly one side, and that every account code exists in the default chart of accounts.",
  inputSchema: {
    lines: z
      .array(
        z.object({
          accountCode: z.string().describe("Account code, e.g. 1110."),
          debit: z.number().describe("Debit amount, 0 if none."),
          credit: z.number().describe("Credit amount, 0 if none."),
        }),
      )
      .describe("The journal entry lines (at least two)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ lines }) => {
    if (lines.length < 2) throw new ToolError("القيد يحتاج سطرين على الأقل.");

    const known = new Map(SEED_ACCOUNTS.map((a) => [a.code, a.nameAr]));
    const errors: string[] = [];
    let totalDebit = 0;
    let totalCredit = 0;

    lines.forEach((l, i) => {
      const debit = Number(l.debit) || 0;
      const credit = Number(l.credit) || 0;
      totalDebit += debit;
      totalCredit += credit;
      if (debit < 0 || credit < 0) errors.push(`السطر ${i + 1}: لا يُسمح بمبالغ سالبة.`);
      if (debit > 0 && credit > 0)
        errors.push(`السطر ${i + 1}: لا يمكن أن يكون مديناً ودائناً معاً.`);
      if (debit === 0 && credit === 0) errors.push(`السطر ${i + 1}: المبلغ صفر.`);
      if (!known.has(l.accountCode))
        errors.push(`السطر ${i + 1}: الحساب ${l.accountCode} غير موجود في الدليل الافتراضي.`);
    });

    const balanced = Math.abs(totalDebit - totalCredit) < 0.005;
    if (!balanced)
      errors.push(
        `القيد غير متوازن: مجموع المدين ${totalDebit.toFixed(2)} مقابل الدائن ${totalCredit.toFixed(2)}.`,
      );

    const result = {
      valid: errors.length === 0,
      totalDebit: Number(totalDebit.toFixed(2)),
      totalCredit: Number(totalCredit.toFixed(2)),
      errors,
      lines: lines.map((l) => ({ ...l, accountName: known.get(l.accountCode) ?? null })),
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  },
});
