import { useCallback, useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface ConfirmOptions {
  title: string;
  description?: string;
  /** نص زر التأكيد — الافتراضي "حذف" */
  confirmLabel?: string;
  /** false لعمليات غير تدميرية (زر ذهبي بدل الأحمر) */
  destructive?: boolean;
  onConfirm: () => void;
}

/**
 * بديل موحد لـ confirm() المتصفحية: نافذة تأكيد عربية RTL.
 * الاستخدام: const { confirm, confirmDialog } = useConfirm();
 * ثم استدعاء confirm({...}) وتضمين {confirmDialog} في الشجرة.
 */
export function useConfirm(): {
  confirm: (opts: ConfirmOptions) => void;
  confirmDialog: ReactNode;
} {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const confirm = useCallback((o: ConfirmOptions) => setOpts(o), []);

  const confirmDialog = (
    <AlertDialog open={!!opts} onOpenChange={(open) => !open && setOpts(null)}>
      {opts && (
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>{opts.title}</AlertDialogTitle>
            {opts.description && (
              <AlertDialogDescription>{opts.description}</AlertDialogDescription>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={opts.onConfirm}
              className={
                opts.destructive === false
                  ? "bg-cafe-gold text-cafe-ink hover:bg-cafe-gold-light"
                  : "bg-cafe-danger text-white hover:bg-cafe-danger/90"
              }
            >
              {opts.confirmLabel ?? "حذف"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );

  return { confirm, confirmDialog };
}
