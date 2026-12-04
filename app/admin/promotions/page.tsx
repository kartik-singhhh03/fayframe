import { Suspense } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminPromotionsClient from "@/components/admin/admin-promotions-client";

export default function AdminPromotionsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <SiteHeader />
          <p className="ff-section text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <AdminPromotionsClient />
    </Suspense>
  );
}
