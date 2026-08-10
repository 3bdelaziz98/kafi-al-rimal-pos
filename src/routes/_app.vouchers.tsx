import { createFileRoute } from "@tanstack/react-router";
import { VouchersPage } from "@/features/vouchers/VouchersPage";

export const Route = createFileRoute("/_app/vouchers")({
  component: VouchersPage,
});
