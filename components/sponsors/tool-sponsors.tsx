import SponsorCard from "@/components/sponsors/sponsor-card";
import {
  listActiveCreatives,
  pickToolSponsors,
} from "@/lib/sponsors/service";
import type { SponsorPlacement } from "@/lib/sponsors/types";
import Link from "next/link";

export default async function ToolSponsors({
  placement,
}: {
  placement: Extract<SponsorPlacement, "studio" | "remove_background">;
}) {
  let creatives: Awaited<ReturnType<typeof listActiveCreatives>> = [];
  try {
    creatives = await listActiveCreatives();
  } catch {
    creatives = [];
  }
  if (!creatives.length) return null;

  const seed = Math.floor(Date.now() / (1000 * 60 * 30)); // rotate ~30m
  const picked = pickToolSponsors(creatives, seed, 2);

  return (
    <aside
      className="mx-auto mt-6 w-full max-w-6xl px-5 md:px-10"
      aria-label="Sponsored"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Sponsored
        </p>
        <Link
          href="/advertise"
          className="text-[11px] text-forest underline-offset-2 hover:underline"
        >
          Advertise
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {picked.map((s) => (
          <SponsorCard
            key={`${placement}-${s.id}`}
            sponsor={{
              id: s.id,
              slotNumber: s.slotNumber,
              brandName: s.brandName,
              tagline: s.tagline,
              logoUrl: s.logoUrl,
            }}
            variant="mobile"
            placement={placement}
          />
        ))}
      </div>
    </aside>
  );
}
