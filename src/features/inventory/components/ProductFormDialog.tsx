import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useInventory } from "../hooks/useInventory";
import type { Product } from "@/lib/types";

export function ProductFormDialog({
  product,
  onClose,
}: {
  product?: Product;
  onClose: () => void;
}) {
  const { categories, saveProduct } = useInventory();
  const [name, setName] = useState(product?.name || "");
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || "");
  const [unit, setUnit] = useState(product?.unit || "كوب");
  const [cost, setCost] = useState(product?.cost || 0);
  const [price, setPrice] = useState(product?.price || 0);
  const [openingQty, setOpeningQty] = useState(product?.openingQty || 0);

  const onSave = () => {
    const result = saveProduct({ name, categoryId, unit, cost, price, openingQty }, product);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("تم الحفظ");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{product ? "تعديل منتج" : "منتج جديد"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">الفئة</Label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">الوحدة</Label>
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">سعر التكلفة</Label>
              <Input
                type="number"
                value={cost || ""}
                onChange={(e) => setCost(Number(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label className="text-xs">سعر البيع</Label>
              <Input
                type="number"
                value={price || ""}
                onChange={(e) => setPrice(Number(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">كمية افتتاحية</Label>
            <Input
              type="number"
              value={openingQty || ""}
              onChange={(e) => setOpeningQty(Number(e.target.value) || 0)}
              placeholder="0"
            />
          </div>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>
            إلغاء
          </Button>
          <Button onClick={onSave} className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
