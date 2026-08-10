import { useStore } from "@/lib/storage";
import {
  productsStore,
  categoriesStore,
  settingsStore,
  salesStore,
  purchasesStore,
} from "@/lib/appStore";
import { getStockQty } from "@/lib/journalEngine";
import { saveProduct, deleteProduct, getProductMovements } from "../inventoryService";

/** الواجهة الوحيدة لمكونات المخزون نحو طبقة البيانات. */
export function useInventory() {
  const products = useStore(productsStore);
  const categories = useStore(categoriesStore);
  const settings = useStore(settingsStore);
  // الكميات مشتقة من المبيعات والمشتريات — نعيد التصيير عند تغيّرها
  useStore(salesStore);
  useStore(purchasesStore);

  return {
    products,
    categories,
    lowStockThreshold: settings.lowStockThreshold,
    stockQty: getStockQty,
    saveProduct,
    deleteProduct,
    getProductMovements,
  };
}
