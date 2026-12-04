import { Suspense } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminHousePromotionsClient from "@/components/admin/admin-house-promotions-client";

export default function AdminHousePromotionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <SiteHeader />
          <p className="ff-section text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <AdminHousePromotionsClient />
    </Suspense>
  );
}
