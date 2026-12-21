import Link from "next/link";
import { FaDiscord, FaReddit } from "react-icons/fa";
import SupportStatusBar from "@/components/footer/SupportStatusBar";
import { CookieSettingsButton } from "@/components/CookieConsent";

const FOOTER_LINKS = [
  { href: "/supported-games", label: "Games" },
  { href: "/download", label: "Activation tool" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Communities" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
] as const;

const linkClass =
  "rounded text-sm text-[rgb(var(--text-primary))] hover:text-link transition-colors focus:outline-none focus:ring-2 focus:ring-link/40";

const socialClass =
  "rounded-md p-2 text-[rgb(var(--text-secondary))] transition-colors focus:outline-none focus:ring-2 focus:ring-link/40";

const Footer = () => {
  return (
    <footer className="border-t border-[rgb(var(--border-color))] text-[rgb(var(--text-primary))]">
      <SupportStatusBar />

      <div className="bg-[rgb(var(--bg-sidebar))] border-t border-[rgb(var(--border-color))]">
        <div className="container mx-auto px-4 py-6">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Link
                  href="/"
                  className="rounded font-bold hover:text-link transition-colors focus:outline-none focus:ring-2 focus:ring-link/40"
                >
                  GFWL Hub
                </Link>
                <p className="mt-0.5 text-sm text-[rgb(var(--text-secondary))]">
                  Keeping Games for Windows LIVE playable.
                </p>
              </div>
              <div className="flex gap-1">
                <Link
                  href="https://discord.gg/PR75T8xMWS"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${socialClass} hover:text-[#5865F2]`}
                  aria-label="Discord (opens in new tab)"
                  title="Discord"
                >
                  <FaDiscord size={20} aria-hidden />
                </Link>
                <Link
                  href="https://www.reddit.com/r/GFWLive/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${socialClass} hover:text-[#FF4500]`}
                  aria-label="Reddit (opens in new tab)"
                  title="Reddit"
                >
                  <FaReddit size={20} aria-hidden />
                </Link>
              </div>
            </div>

            <nav aria-label="Footer" className="mt-4">
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <CookieSettingsButton className={linkClass} />
                </li>
              </ul>
            </nav>

            <p className="mt-4 border-t border-[rgb(var(--border-color))] pt-3 text-xs text-[rgb(var(--text-muted))]">
              Fan-made and not affiliated with Microsoft.{" "}
              <span className="whitespace-nowrap">
                © {new Date().getFullYear()} GFWL Hub
              </span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
