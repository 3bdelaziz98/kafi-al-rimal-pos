import { useStore } from "@/lib/storage";
import {
  vouchersStore,
  customersStore,
  suppliersStore,
  walletsStore,
  accountsStore,
} from "@/lib/appStore";
import { nextReference } from "@/lib/journalEngine";
import { saveVoucher, deleteVoucher } from "../vouchersService";

/** الواجهة الوحيدة لمكونات السندات نحو طبقة البيانات. */
export function useVouchers() {
  const vouchers = useStore(vouchersStore);
  const customers = useStore(customersStore);
  const suppliers = useStore(suppliersStore);
  const wallets = useStore(walletsStore);
  const accounts = useStore(accountsStore);

  const expenseAccounts = accounts.filter((a) => a.type === "expense" && !a.isParent);

  return {
    vouchers,
    customers,
    suppliers,
    wallets,
    expenseAccounts,
    previewReference: (date: string) => nextReference("voucher", date),
    saveVoucher,
    deleteVoucher,
  };
}
