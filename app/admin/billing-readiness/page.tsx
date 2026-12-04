import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import AdminBillingReadinessClient from "@/components/admin/admin-billing-readiness-client";

export const dynamic = "force-dynamic";

export default function AdminBillingReadinessPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="ff-section mx-auto max-w-4xl">
        <AdminNav />
        <p className="ff-kicker">Admin</p>
        <h1 className="text-3xl md:text-4xl leading-tight">
          Billing readiness
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground leading-relaxed">
          Safe checklist for Pro and sponsorship checkout gates. No secrets or
          product IDs are shown.
        </p>
        <AdminBillingReadinessClient />
      </main>
    </div>
  );
}
