import { Suspense } from "react";
import AdminSponsorsClient from "@/components/sponsors/admin-sponsors-client";
import SiteHeader from "@/components/site/site-header";

export default function AdminSponsorsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <SiteHeader />
          <p className="ff-section text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <AdminSponsorsClient />
    </Suspense>
  );
}
