import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCategories } from "../hooks/useCategories";

/** إدارة الفئات — مشتركة بين شاشة المخزون ونقطة البيع. */
export function CategoryManageDialog({ onClose }: { onClose: () => void }) {
  const { categories, addCategory, renameCategory, deleteCategory } = useCategories();
  const [name, setName] = useState("");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>إدارة الفئات</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <Input value={c.name} onChange={(e) => renameCategory(c.id, e.target.value)} />
              <button onClick={() => deleteCategory(c.id)} className="text-cafe-danger">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="فئة جديدة" />
            <Button
              onClick={() => {
                if (name.trim()) {
                  addCategory(name);
                  setName("");
                }
              }}
              className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>تم</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
