import Link from "next/link";
import { FaLinkedin, FaXTwitter } from "react-icons/fa6";
import BrandLogo from "@/components/site/brand-logo";
import CookiePreferencesLink from "@/components/site/cookie-preferences-link";

const FOUNDER_LINKS = [
  {
    href: "https://www.linkedin.com/in/kartik-singh-879b6b288/",
    label: "Kartik Singh on LinkedIn",
    short: "LinkedIn",
    Icon: FaLinkedin,
  },
  {
    href: "https://x.com/kartik_singhhh",
    label: "Kartik Singh on X",
    short: "X",
    Icon: FaXTwitter,
  },
] as const;

export default function SiteFooter() {
  return (
    <footer className="border-t border-border px-5 py-10 text-sm text-muted-foreground md:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <BrandLogo variant="dark" size="sm" className="text-foreground" />
          <p>
            © {new Date().getFullYear()} Fayframe — text behind image &amp;
            background remover.
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm leading-relaxed">
            <span>
              Built by{" "}
              <span className="text-foreground">Kartik Singh</span>
            </span>
            <span className="flex items-center gap-2" aria-label="Social links">
              {FOUNDER_LINKS.map(({ href, label, short, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={short}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-forest transition hover:bg-surface-sage"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </a>
              ))}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/text-behind-image">Text Behind</Link>
          <Link href="/remove-background">Remove BG</Link>
          <Link href="/transparent-background">Transparent PNG</Link>
          <Link href="/how-to-use-text-behind-image">Guides</Link>
          <Link href="/advertise">Advertise</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <CookiePreferencesLink />
          <Link href="/account">Account</Link>
        </div>
      </div>
    </footer>
  );
}
