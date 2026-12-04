import { Suspense } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminLiveActivityClient from "@/components/admin/admin-live-activity-client";

export default function AdminLiveActivityPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <SiteHeader />
          <p className="ff-section text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <AdminLiveActivityClient />
    </Suspense>
  );
}
