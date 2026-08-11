import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { FieldError } from "@/components/common/FieldError";
import { productDraftSchema } from "@/lib/schemas";
import { useInventory } from "../hooks/useInventory";
import type { ProductDraft } from "../inventoryService";
import type { Product } from "@/lib/types";

export function ProductFormDialog({
  product,
  onClose,
}: {
  product?: Product;
  onClose: () => void;
}) {
  const { categories, saveProduct } = useInventory();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductDraft>({
    resolver: zodResolver(productDraftSchema),
    defaultValues: {
      name: product?.name ?? "",
      categoryId: product?.categoryId ?? categories[0]?.id ?? "",
      unit: product?.unit ?? "كوب",
      cost: product?.cost ?? 0,
      price: product?.price ?? 0,
      openingQty: product?.openingQty ?? 0,
    },
  });

  const onSubmit = (draft: ProductDraft) => {
    const result = saveProduct(draft, product);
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div>
            <Label className="text-xs">الاسم</Label>
            <Input {...register("name")} />
            <FieldError message={errors.name?.message} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">الفئة</Label>
              <select
                {...register("categoryId")}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <FieldError message={errors.categoryId?.message} />
            </div>
            <div>
              <Label className="text-xs">الوحدة</Label>
              <Input {...register("unit")} />
              <FieldError message={errors.unit?.message} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">سعر التكلفة</Label>
              <Input
                type="number"
                step="any"
                placeholder="0.00"
                {...register("cost", { valueAsNumber: true })}
              />
              <FieldError message={errors.cost?.message} />
            </div>
            <div>
              <Label className="text-xs">سعر البيع</Label>
              <Input
                type="number"
                step="any"
                placeholder="0.00"
                {...register("price", { valueAsNumber: true })}
              />
              <FieldError message={errors.price?.message} />
            </div>
          </div>
          <div>
            <Label className="text-xs">كمية افتتاحية</Label>
            <Input
              type="number"
              step="any"
              placeholder="0"
              {...register("openingQty", { valueAsNumber: true })}
            />
            <FieldError message={errors.openingQty?.message} />
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={onClose}>
              إلغاء
            </Button>
            <Button type="submit" className="bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light">
              حفظ
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
