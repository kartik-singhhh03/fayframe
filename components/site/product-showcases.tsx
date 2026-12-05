import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { TRUE_DEPTH_DEMO } from "@/lib/demos/gallery-manifest";

const DEPTH_POINTS = [
  "Subject mask layered over type",
  "Editable after the preset loads",
  "Exports stay sharp on phones",
] as const;

const REMOVE_POINTS = [
  "On-device subject detection",
  "Checkerboard transparency preview",
  "PNG / WebP alpha export",
] as const;

export function TrueDepthShowcase() {
  return (
    <section
      className="ff-product-section border-t border-border"
      aria-labelledby="true-depth-heading"
    >
      <div className="ff-product-grid">
        <div className="ff-product-visual">
          <p className="ff-demo-label">Finished composition</p>
          <div className="ff-product-frame-natural ff-demo-result">
            <Image
              src={TRUE_DEPTH_DEMO.src}
              alt={TRUE_DEPTH_DEMO.alt}
              width={TRUE_DEPTH_DEMO.width}
              height={TRUE_DEPTH_DEMO.height}
              className="ff-product-natural-img"
              sizes="(max-width: 900px) 92vw, 48vw"
              loading="lazy"
              draggable={false}
            />
          </div>
        </div>

        <div className="ff-product-copy">
          <p className="ff-kicker">Text Behind Image</p>
          <h2 id="true-depth-heading" className="ff-product-title">
            Typography that sits in true depth.
          </h2>
          <p className="ff-product-desc">
            The subject overlaps your type because the cutout is layered on top —
            not a flat sticker effect.
          </p>
          <ul className="ff-product-points">
            {DEPTH_POINTS.map((item) => (
              <li key={item}>
                <Check className="ff-tb-check" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Button asChild className="mt-4 min-h-12 rounded-full px-6">
            <Link href="/studio">Open Text Behind Image</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function RemoveBgShowcase() {
  return (
    <section
      className="ff-product-section border-t border-border"
      aria-labelledby="remove-bg-heading"
    >
      <div className="ff-product-grid ff-product-grid-reverse">
        <div className="ff-product-copy">
          <p className="ff-kicker">Remove Background</p>
          <h2 id="remove-bg-heading" className="ff-product-title">
            Transparent cutouts you can trust.
          </h2>
          <p className="ff-product-desc">
            Detect a subject, preview transparency on a neutral checkerboard, then
            export PNG or WebP with alpha intact. Results vary by photo — refine
            edges when you need more control.
          </p>
          <ul className="ff-product-points">
            {REMOVE_POINTS.map((item) => (
              <li key={item}>
                <Check className="ff-tb-check" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Button asChild className="mt-4 min-h-12 rounded-full px-6">
            <Link href="/remove-background">Remove Background</Link>
          </Button>
        </div>

        <div className="ff-rbg-compare" aria-label="Before and after background removal">
          <div className="ff-product-visual">
            <p className="ff-demo-label">Original</p>
            <div className="ff-product-frame">
              <Image
                src="/demos/portrait-olive.jpg"
                alt="Original outdoor portrait before background removal, person standing against a soft blurred backdrop"
                fill
                className="object-cover object-[center_18%]"
                sizes="(max-width: 900px) 45vw, 28vw"
                loading="lazy"
              />
            </div>
          </div>
          <div className="ff-product-visual">
            <p className="ff-demo-label">Transparent result</p>
            <div
              className="ff-product-frame"
              style={{
                backgroundImage:
                  "linear-gradient(45deg,#d8d8d8 25%,transparent 25%),linear-gradient(-45deg,#d8d8d8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d8d8d8 75%),linear-gradient(-45deg,transparent 75%,#d8d8d8 75%)",
                backgroundSize: "14px 14px",
                backgroundPosition: "0 0,0 7px,7px -7px,-7px 0",
                backgroundColor: "#f5f5f5",
              }}
            >
              <Image
                src="/demos/portrait-olive-cutout.webp"
                alt="Portrait subject isolated on a transparent checkerboard background after Fayframe background removal"
                fill
                className="object-contain p-3"
                sizes="(max-width: 900px) 45vw, 28vw"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
