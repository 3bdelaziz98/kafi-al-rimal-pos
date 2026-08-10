import { useStore } from "@/lib/storage";
import { purchasesStore, suppliersStore, productsStore, walletsStore } from "@/lib/appStore";
import { nextReference } from "@/lib/journalEngine";
import { savePurchase, deletePurchase, computePurchaseTotals } from "../purchasesService";

/** الواجهة الوحيدة لمكونات المشتريات نحو طبقة البيانات. */
export function usePurchases() {
  const purchases = useStore(purchasesStore);
  const suppliers = useStore(suppliersStore);
  const products = useStore(productsStore);
  const wallets = useStore(walletsStore);

  return {
    purchases,
    suppliers,
    products,
    wallets,
    previewReference: (date: string) => nextReference("purchase", date),
    computePurchaseTotals,
    savePurchase,
    deletePurchase,
  };
}
