import {
  accountsStore,
  categoriesStore,
  productsStore,
  customersStore,
  suppliersStore,
  walletsStore,
  usersStore,
  settingsStore,
  journalStore,
  salesStore,
  purchasesStore,
  vouchersStore,
} from "@/lib/appStore";
import { SEED_ACCOUNTS } from "@/data/accounts";
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_CUSTOMERS,
  SEED_SUPPLIERS,
  SEED_WALLETS,
  SEED_USERS,
  SEED_SETTINGS,
} from "@/data/mockData";

/**
 * Restores every store to its seed state. Stores are module-level singletons,
 * so tests must call this in beforeEach to stay isolated from each other.
 */
export function resetStores() {
  accountsStore.set(structuredClone(SEED_ACCOUNTS));
  categoriesStore.set(structuredClone(SEED_CATEGORIES));
  productsStore.set(structuredClone(SEED_PRODUCTS));
  customersStore.set(structuredClone(SEED_CUSTOMERS));
  suppliersStore.set(structuredClone(SEED_SUPPLIERS));
  walletsStore.set(structuredClone(SEED_WALLETS));
  usersStore.set(structuredClone(SEED_USERS));
  settingsStore.set(structuredClone(SEED_SETTINGS));
  journalStore.set([]);
  salesStore.set([]);
  purchasesStore.set([]);
  vouchersStore.set([]);
}
