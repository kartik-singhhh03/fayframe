/**
 * Full-width cinematic brand wordmark above the footer.
 */
export default function BrandSignature() {
  return (
    <section
      className="brand-signature"
      aria-label="Fayframe brand signature"
    >
      <p className="brand-signature__eyebrow">Make every frame stand out.</p>
      <p className="brand-signature__wordmark" aria-hidden="true">
        FAYFRAME
      </p>
      <p className="brand-signature__tagline">Create. Cut out. Make it yours.</p>
      <span className="sr-only">Fayframe</span>
    </section>
  );
}
