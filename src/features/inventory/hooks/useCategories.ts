import { useStore } from "@/lib/storage";
import { categoriesStore } from "@/lib/appStore";
import { addCategory, renameCategory, deleteCategory } from "../inventoryService";

export function useCategories() {
  const categories = useStore(categoriesStore);
  return { categories, addCategory, renameCategory, deleteCategory };
}
