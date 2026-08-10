import { defineMcp } from "@lovable.dev/mcp-js";
import listAccountsTool from "./tools/list-accounts";
import listProductsTool from "./tools/list-products";
import validateJournalEntryTool from "./tools/validate-journal-entry";
import buildSaleEntryTool from "./tools/build-sale-entry";

export default defineMcp({
  name: "kafi-al-rimal-pos",
  title: "Kafi Al Rimal POS",
  version: "0.1.0",
  instructions:
    "أدوات مرجعية لتطبيق «كافي الرمال» للمبيعات والمحاسبة. استخدم list_accounts لدليل الحسابات الافتراضي، list_products لقائمة المنتجات والأسعار والتكاليف، build_sale_entry لمعاينة قيد مبيعات نقدي، وvalidate_journal_entry لتدقيق توازن قيد يومية. البيانات التشغيلية (الفواتير والقيود الفعلية) مخزّنة داخل متصفح كل مستخدم ولا تتوفر عبر هذه الأدوات.",
  tools: [listAccountsTool, listProductsTool, buildSaleEntryTool, validateJournalEntryTool],
});
