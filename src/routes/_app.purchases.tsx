import { createFileRoute } from "@tanstack/react-router";
import { PurchasesPage } from "@/features/purchases/PurchasesPage";

export const Route = createFileRoute("/_app/purchases")({
  component: PurchasesPage,
});
