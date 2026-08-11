import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ExportCsvButton({ onExport }: { onExport: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onExport}>
      <Download className="ms-1 h-3.5 w-3.5" /> تصدير CSV
    </Button>
  );
}
