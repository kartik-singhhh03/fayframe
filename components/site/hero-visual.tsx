import Image from "next/image";

/**
 * Static marketing hero composition.
 * Subject: optimized WebP derived from hero-source-cream.png (LCP candidate).
 * Decorative type is aria-hidden; SEO headline stays in the left column.
 */
export default function HeroVisual() {
  return (
    <div className="ff-hero-visual" aria-hidden="true">
      <div className="ff-hero-visual-glow" />

      <div className="ff-hero-decorations">
        <svg
          className="ff-hero-orbit"
          viewBox="0 0 400 480"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <ellipse
            cx="200"
            cy="215"
            rx="178"
            ry="210"
            stroke="currentColor"
            strokeWidth="1.1"
            opacity="0.45"
          />
          <ellipse
            cx="200"
            cy="215"
            rx="156"
            ry="188"
            stroke="currentColor"
            strokeWidth="0.65"
            opacity="0.28"
          />
        </svg>
        <span className="ff-hero-spark ff-hero-spark-a" />
        <span className="ff-hero-spark ff-hero-spark-b" />
        <span className="ff-hero-spark ff-hero-spark-c" />
      </div>

      <p className="ff-hero-display-type">
        Behind
        <br />
        you.
      </p>

      <div className="ff-hero-subject">
        <Image
          src="/demos/hero-source-cream.webp"
          alt=""
          width={1024}
          height={1200}
          priority
          fetchPriority="high"
          sizes="(max-width: 768px) 94vw, (max-width: 1280px) 48vw, 720px"
          className="ff-hero-subject-img"
        />
      </div>

      <div className="ff-hero-foreground-details">
        <span className="ff-hero-spark ff-hero-spark-d" />
      </div>
    </div>
  );
}
