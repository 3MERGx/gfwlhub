"use client";

import Link from "next/link";
import { useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import GameSearch from "@/components/GameSearch";

const GFWL_CLIENT_URL =
  "https://community.pcgamingwiki.com/files/file/1012-microsoft-games-for-windows-live/?do=download&r=3736&confirm=1&t=1&csrfKey=72a35fbfd8ae582fe891f867e376ddcc";
const DISCORD_INVITE = "https://discord.gg/PR75T8xMWS";

const SECTION_CLASS =
  "grid gap-4 md:grid-cols-[14rem_1fr] md:gap-10 border-t border-[rgb(var(--border-color))] py-10";
const HEADING_CLASS = "text-2xl font-bold text-[rgb(var(--text-primary))]";
const LINK_CLASS =
  "text-link font-semibold underline underline-offset-4 hover:text-link-hover focus:outline-none focus:ring-2 focus:ring-link rounded";

function HomeContent() {
  const router = useRouter();
  const { status, data: session } = useSession();
  const isStaff =
    session?.user?.role === "reviewer" || session?.user?.role === "admin";

  useEffect(() => {
    if (status === "authenticated") {
      const storedCallbackUrl = localStorage.getItem("gfwl_callback_url");
      if (storedCallbackUrl && storedCallbackUrl !== "/") {
        localStorage.removeItem("gfwl_callback_url");
        router.replace(storedCallbackUrl);
        return;
      }
    }
  }, [status, router]);

  const contributeHref =
    status === "authenticated"
      ? isStaff
        ? "/dashboard"
        : "/supported-games"
      : "/auth/signin";
  const contributeLabel =
    status === "authenticated"
      ? isStaff
        ? "Go to Dashboard"
        : "Browse Games to Contribute"
      : "Get Started";

  return (
    <div className="container mx-auto px-4 py-8">
      <section
        className="bg-[rgb(var(--bg-card))] border border-[rgb(var(--border-color))] border-t-4 border-t-link rounded-lg shadow-2xl p-8 md:p-12 mb-12 text-[rgb(var(--text-primary))] relative z-20 overflow-visible"
        aria-labelledby="hero-heading"
      >
        <div
          className="absolute inset-0 overflow-hidden rounded-lg bg-[url('/pattern.svg')] opacity-10 pointer-events-none"
          aria-hidden
        />
        <div className="relative max-w-4xl mx-auto text-center">
          <h1
            id="hero-heading"
            className="text-4xl md:text-6xl font-bold mb-6 leading-tight"
          >
            Welcome to the GFWL Hub
          </h1>
          <p className="text-xl md:text-2xl mb-8 text-[rgb(var(--text-secondary))]">
            A community-driven resource for keeping Games for Windows LIVE games
            playable. Find fixes, support, and connect with fellow gamers.
          </p>

          <GameSearch
            variant="hero"
            id="home-game-search"
            className="max-w-xl mx-auto mb-6"
          />

          <p className="text-sm text-[rgb(var(--text-secondary))] flex flex-wrap justify-center items-center gap-x-6 gap-y-2">
            <Link
              href={GFWL_CLIENT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-link focus:outline-none focus:ring-2 focus:ring-link rounded"
              aria-label="Get the GFWL client from PCGamingWiki (opens in new tab)"
              title="Install the Games for Windows LIVE client required by many titles"
            >
              Get the GFWL client
            </Link>
            <Link
              href="/download"
              className="underline underline-offset-4 hover:text-link focus:outline-none focus:ring-2 focus:ring-link rounded"
              title="Activate legacy 5x5 GFWL titles"
            >
              5x5 activation tool
            </Link>
            <Link
              href="/supported-games"
              className="underline underline-offset-4 hover:text-link focus:outline-none focus:ring-2 focus:ring-link rounded"
            >
              Browse all games
            </Link>
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto">
        <section
          className={SECTION_CLASS}
          aria-labelledby="start-heading"
        >
          <h2 id="start-heading" className={HEADING_CLASS}>
            Start here
          </h2>
          <ul className="space-y-6">
            <li>
              <Link href="/supported-games" className={LINK_CLASS}>
                Games
              </Link>
              <p className="mt-1 text-[rgb(var(--text-secondary))]">
                Browse our comprehensive list of supported games. Find
                installation guides, fixes, and community resources for your
                favorite GFWL titles.
              </p>
            </li>
            <li>
              <Link href="/faq" className={LINK_CLASS}>
                FAQ
              </Link>
              <p className="mt-1 text-[rgb(var(--text-secondary))]">
                Get answers to common questions about GFWL issues, activation
                problems, and troubleshooting.
              </p>
            </li>
            <li>
              <Link
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
                aria-label="Join the GFWL Hub Discord (opens in new tab)"
              >
                Community Discord
              </Link>
              <p className="mt-1 text-[rgb(var(--text-secondary))]">
                Connect with other GFWL enthusiasts. Share tips, get help, and
                contribute to the community.
              </p>
            </li>
          </ul>
        </section>

        <section
          className={SECTION_CLASS}
          aria-labelledby="how-it-works-heading"
        >
          <h2 id="how-it-works-heading" className={HEADING_CLASS}>
            How it works
          </h2>
          <ol className="list-decimal pl-5 space-y-3 text-[rgb(var(--text-secondary))]">
            <li>
              Find your game in our list of supported games.
            </li>
            <li>
              Download the necessary files and follow our step-by-step
              installation guides.
            </li>
            <li>
              Launch your game. Join our community for support and updates.
            </li>
          </ol>
        </section>

        <section
          className={SECTION_CLASS}
          aria-labelledby="contribute-heading"
        >
          <h2 id="contribute-heading" className={HEADING_CLASS}>
            Help improve GFWL Hub
          </h2>
          <div className="space-y-4 text-[rgb(var(--text-secondary))]">
            <p>
              This is a community-driven project. Your contributions help keep
              these games playable for everyone.
            </p>
            <p>
              Found an error or have updated information? Submit a correction.
              You can also add details for games that are still missing them.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
              <Link
                href={contributeHref}
                className="bg-olive hover:bg-olive-hover text-white px-6 py-3 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-link focus:ring-offset-2 focus:ring-offset-[rgb(var(--bg-primary))]"
              >
                {contributeLabel}
              </Link>
              <Link href="/leaderboard" className={LINK_CLASS}>
                See top contributors
              </Link>
            </div>
          </div>
        </section>

        <section className={SECTION_CLASS} aria-labelledby="about-heading">
          <h2 id="about-heading" className={HEADING_CLASS}>
            About GFWL Hub
          </h2>
          <div className="space-y-4 text-[rgb(var(--text-secondary))] leading-relaxed">
            <p>
              Games for Windows LIVE (GFWL) was Microsoft&apos;s gaming service
              that connected PC games to Xbox Live. Although Microsoft has
              discontinued the service, many games still require it to function
              properly.
            </p>
            <p>
              Our community-driven project aims to keep these games playable by
              providing fixes, workarounds, and a place for gamers to connect
              and share solutions. We maintain a comprehensive database of
              supported games, installation guides, and community resources.
            </p>
            <p>
              We are not affiliated with Microsoft or any other company. We are
              just a group of gamers who want to keep these classic titles alive
              and accessible for future generations.
            </p>
            <p>
              <Link
                href="https://www.pcgamingwiki.com/wiki/Games_for_Windows_-_LIVE"
                className={LINK_CLASS}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Learn more on PCGamingWiki (opens in new tab)"
              >
                Learn more on PCGamingWiki
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-8 flex items-center justify-center min-h-[60vh]">
          <div
            className="animate-pulse rounded-lg bg-[rgb(var(--bg-card))] border border-[rgb(var(--border-color))] w-full max-w-4xl h-64"
            aria-hidden
          />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
