"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

const BENEFITS = [
  "Auto subject detection",
  "Editable text & styles",
  "Works on any photo",
] as const;

function ComparisonFrame({
  mode,
}: {
  mode: "before" | "after";
}) {
  return (
    <div className="ff-tb-shot">
      <span className={`ff-tb-badge${mode === "after" ? " is-after" : ""}`}>
        {mode === "before" ? "Before" : "After"}
      </span>
      <div className={`ff-tb-frame${mode === "after" ? " ff-tb-frame-after" : ""}`}>
        <Image
          src="/demos/portrait-olive.jpg"
          alt={
            mode === "before"
              ? "Original portrait before typography"
              : ""
          }
          fill
          unoptimized
          className="object-cover object-[center_20%]"
          sizes="(max-width: 768px) 90vw, 420px"
          priority={mode === "before"}
        />
        {mode === "after" && (
          <>
            <p className="ff-tb-type" aria-hidden>
              CREATE
            </p>
            <Image
              src="/demos/portrait-olive-cutout.png"
              alt="Portrait with CREATE typography behind the subject"
              fill
              unoptimized
              className="object-cover object-[center_20%]"
              sizes="(max-width: 768px) 90vw, 420px"
              priority
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function TextBehindShowcase() {
  const [mobileMode, setMobileMode] = useState<"before" | "after">("after");

  return (
    <section className="ff-tb-showcase-wrap" aria-labelledby="tb-showcase-heading">
      <div className="ff-tb-showcase">
        <div className="ff-tb-copy">
          <p className="ff-kicker">Text Behind Image</p>
          <h2 id="tb-showcase-heading" className="ff-tb-title">
            See it in action
          </h2>
          <p className="ff-tb-desc">
            Place bold text behind your subject for stunning, professional
            compositions.
          </p>
          <ul className="ff-tb-benefits">
            {BENEFITS.map((item) => (
              <li key={item}>
                <Check className="ff-tb-check" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Button asChild className="ff-tb-cta min-h-11 rounded-full px-6">
            <Link href="/studio">Try Text Behind Image →</Link>
          </Button>
        </div>

        {/* Desktop: side-by-side */}
        <div className="ff-tb-compare ff-tb-compare-desktop" aria-hidden={false}>
          <ComparisonFrame mode="before" />
          <ComparisonFrame mode="after" />
        </div>

        {/* Mobile: single card + toggle */}
        <div className="ff-tb-compare-mobile">
          <div
            className="ff-tb-toggle"
            role="tablist"
            aria-label="Before and after comparison"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileMode === "before"}
              className={mobileMode === "before" ? "is-active" : undefined}
              onClick={() => setMobileMode("before")}
            >
              Before
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileMode === "after"}
              className={mobileMode === "after" ? "is-active" : undefined}
              onClick={() => setMobileMode("after")}
            >
              After
            </button>
          </div>
          <ComparisonFrame mode={mobileMode} />
        </div>
      </div>
    </section>
  );
}
