import { useStore } from "@/lib/storage";
import {
  salesStore,
  customersStore,
  productsStore,
  categoriesStore,
  walletsStore,
  purchasesStore,
} from "@/lib/appStore";
import { getStockQty, nextReference } from "@/lib/journalEngine";
import { saveSale, deleteSale, computeSaleTotals } from "../salesService";

/**
 * الواجهة الوحيدة لمكونات المبيعات نحو طبقة البيانات.
 * عند الانتقال إلى API تُعاد كتابة هذا الملف فوق useQuery/useMutation دون لمس المكونات.
 */
export function useSales() {
  const sales = useStore(salesStore);
  const customers = useStore(customersStore);
  const products = useStore(productsStore);
  const categories = useStore(categoriesStore);
  const wallets = useStore(walletsStore);
  // إعادة التصيير عند تغيّر المشتريات كي تتحدث كميات المخزون المعروضة
  useStore(purchasesStore);

  return {
    sales,
    customers,
    products,
    categories,
    wallets,
    stockQty: getStockQty,
    previewReference: (date: string) => nextReference("sale", date),
    computeSaleTotals,
    saveSale,
    deleteSale,
  };
}
