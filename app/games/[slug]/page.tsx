import Link from "next/link";
import { notFound } from "next/navigation";
import { FaDiscord, FaReddit, FaBookOpen, FaDatabase } from "react-icons/fa";
import { GamePageParams } from "@/types/routes";
import { Metadata } from "next";
import { getAllGames, getGameBySlug } from "@/lib/games-service";
import { games as staticGames, type Game } from "@/data/games";
import MakeCorrectionButton from "./MakeCorrectionButton";
import { safeLog } from "@/lib/security";
import GameDownloadsPanel from "@/components/GameDownloadsPanel";
import BackToGames from "@/components/BackToGames";
import {
  ActivationBadge,
  PlayabilityBadge,
  StatusBadge,
} from "@/components/GameBadges";
import TextWithLinks from "@/components/TextWithLinks";
import GameImage from "@/components/GameImage";
import HelpLink from "./HelpLink";
import AboutThisGame from "@/components/AboutThisGame";
import { getGameVerdict } from "@/lib/game-verdict";
import { getOpenLiveEntry } from "@/lib/openlive";
import OpenLiveBoard from "@/components/openlive/OpenLiveBoard";
import GamePageRealtime from "./GamePageRealtime";
import NeedsDetails from "./NeedsDetails";
import { HowToActivate, VerdictBox } from "./GameOverview";

/** ISR fallback when no on-demand revalidation runs (see `revalidateGameDerivedPaths`). */
export const revalidate = 3600;

/** A game has a full page when it's enabled in the data or by env flag. */
const isPageEnabled = (game: Game): boolean =>
  !!game.featureEnabled ||
  process.env[`FEATURE_GAME_${game.slug.replace(/-/g, "_").toUpperCase()}`] ===
    "true";

export async function generateStaticParams() {
  try {
    // Try to get games from MongoDB
    const games = await getAllGames();
    return games.map((game) => ({
      slug: game.slug,
    }));
  } catch (error) {
    // Fall back to static games array if MongoDB is unavailable during build
    // This allows the build to succeed even if MongoDB connection fails
    safeLog.warn(
      "MongoDB unavailable during build, using static games array:",
      error
    );
    return staticGames.map((game) => ({
      slug: game.slug,
    }));
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<GamePageParams>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;
  const game = await getGameBySlug(slug);

  if (!game) {
    return {
      title: "Game Not Found",
      description: "The requested game could not be found.",
    };
  }

  // Convert imageUrl to absolute URL if it's relative
  const getAbsoluteImageUrl = (
    imageUrl: string | undefined
  ): string | undefined => {
    if (!imageUrl) return undefined;
    // If it's already an absolute URL (starts with http:// or https://), return as-is
    if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
      return imageUrl;
    }
    // If it's a relative URL, convert to absolute
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL || "https://gfwl-hub.vercel.app";
    return `${baseUrl}${imageUrl.startsWith("/") ? imageUrl : `/${imageUrl}`}`;
  };

  const absoluteImageUrl = getAbsoluteImageUrl(game.imageUrl);

  // Get playability status badge for social cards
  const getPlayabilityBadge = (): string => {
    if (game.isUnplayable) {
      return "⚠️ Unplayable";
    }
    switch (game.playabilityStatus) {
      case "unplayable":
        return "⚠️ Unplayable";
      case "community_alternative":
        return "✓ Community Alternative Available";
      case "remastered_available":
        return "✓ Remastered Available";
      case "playable":
      default:
        return "✓ Playable";
    }
  };

  const playabilityBadge = getPlayabilityBadge();
  const descriptionWithBadge = `${game.description} • ${playabilityBadge}`;

  const metadata: Metadata = {
    // Root layout template appends "| GFWL Hub" — do not include it here
    title: game.title,
    description: descriptionWithBadge,
    ...(!isPageEnabled(game) && { robots: { index: false } }),
    openGraph: {
      title: `${game.title} | GFWL Hub`,
      description: descriptionWithBadge,
      type: "article",
      url: `${
        process.env.NEXT_PUBLIC_SITE_URL || "https://gfwl-hub.vercel.app"
      }/games/${slug}`,
      siteName: "GFWL Hub",
      ...(absoluteImageUrl && {
        images: [
          {
            url: absoluteImageUrl,
            alt: `${game.title} box art`,
          },
        ],
      }),
    },
    twitter: {
      card: "summary_large_image",
      title: `${game.title} | GFWL Hub`,
      description: descriptionWithBadge,
      ...(absoluteImageUrl && {
        images: [absoluteImageUrl],
      }),
    },
  };

  return metadata;
}

const DISCLAIMER_TITLE = "Important Notice Regarding Downloads";
const DISCLAIMER_CONTENT = `You are downloading files from third-party, external sources. While GFWL Hub may scan links using tools such as VirusTotal, we do not host, control, or guarantee the safety of any files linked through our platform. GFWL Hub makes no warranties—express or implied—regarding the safety, reliability, or performance of these files.

By proceeding, you acknowledge and accept that all downloads are done at your own risk. GFWL Hub is not responsible for any harm to your device, data loss, or other consequences resulting from the use of downloaded files. We strongly advise keeping your antivirus software up-to-date and exercising caution.`;

const SECTION_HEADING = "text-xl font-bold text-[rgb(var(--text-primary))]";
const REFERENCE_LINK =
  "inline-flex items-center gap-1.5 rounded-md border border-[rgb(var(--border-color))] px-2.5 py-1.5 text-xs font-medium text-[rgb(var(--text-primary))] hover:border-link hover:text-link transition-colors";
const HELP_LINK =
  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white transition-colors";

function TextSection({
  id,
  title,
  game,
  field,
  items,
  ordered = false,
}: {
  id: string;
  title: string;
  game: Game;
  field: "instructions" | "knownIssues" | "communityTips";
  items: string[];
  ordered?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className={SECTION_HEADING}>{title}</h2>
        <MakeCorrectionButton game={game} variant="link" initialField={field} />
      </div>
      {ordered ? (
        <ol className="space-y-4 rounded-lg bg-[rgb(var(--bg-card))] p-4 text-[rgb(var(--text-secondary))]">
          {items.map((item, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-olive text-sm font-bold text-white">
                {index + 1}
              </span>
              <div className="min-w-0 break-words pt-0.5">
                <TextWithLinks text={item} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="list-disc space-y-3 break-words rounded-lg bg-[rgb(var(--bg-card))] p-4 pl-9 text-[rgb(var(--text-secondary))]">
          {items.map((item, index) => (
            <li key={index}>
              <TextWithLinks text={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function GamePage({
  params: paramsPromise,
}: {
  params: Promise<GamePageParams>;
}) {
  const { slug } = await paramsPromise;
  const game = await getGameBySlug(slug);

  if (!game) {
    notFound();
  }

  // Only games the OpenLIVE developer has listed have an entry
  const openLive = await getOpenLiveEntry(game.slug);

  if (!isPageEnabled(game)) {
    return (
      <div className="container mx-auto px-4 py-6 md:py-8">
        <GamePageRealtime slug={slug} />
        <NeedsDetails game={game}>
          {openLive && <OpenLiveBoard entry={openLive} />}
        </NeedsDetails>
      </div>
    );
  }

  const hasDownloadSection = !!(
    game.downloadLink ||
    game.purchaseLink ||
    game.communityAlternativeDownloadLink ||
    game.communityAlternativeUrl ||
    game.communityAlternativeName
  );

  const sections = [
    {
      id: "instructions",
      field: "instructions" as const,
      title: "Installation Instructions",
      nav: "Instructions",
      empty: "No install steps yet",
      add: "Add steps",
      items: game.instructions ?? [],
      ordered: true,
    },
    {
      id: "known-issues",
      field: "knownIssues" as const,
      title: "Known Issues",
      nav: "Known issues",
      empty: "No known issues listed yet",
      add: "Report one",
      items: game.knownIssues ?? [],
      ordered: false,
    },
    {
      id: "community-tips",
      field: "communityTips" as const,
      title: "Community Tips",
      nav: "Tips",
      empty: "No community tips yet",
      add: "Share a tip",
      items: game.communityTips ?? [],
      ordered: false,
    },
  ];
  const written = sections.filter((section) => section.items.length > 0);
  const missing = sections.filter((section) => section.items.length === 0);

  return (
    <div className="container mx-auto px-4 py-6 md:py-8">
      <GamePageRealtime slug={slug} />
      <div className="mx-auto max-w-5xl">
        <BackToGames />

        {/* Phones: cover beside the title, release details last.
            Desktop: cover and release details form the left column. */}
        <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-6 md:grid-cols-[15rem_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8">
          <div className="contents md:col-start-1 md:row-span-2 md:row-start-1 md:flex md:flex-col md:gap-5">
            <div className="relative col-start-1 row-start-1 aspect-[3/4] w-full self-start overflow-hidden rounded-lg bg-[rgb(var(--bg-card-alt))] shadow-lg">
              <GameImage
                src={game.imageUrl}
                alt={`${game.title} cover art`}
                fill
                className="object-contain"
                priority
              />
            </div>

            <aside className="col-span-2 row-start-3 space-y-4 border-t border-[rgb(var(--border-color))] pt-5 md:border-t-0 md:pt-0">
              <AboutThisGame
                releaseDate={game.releaseDate}
                developer={game.developer}
                publisher={game.publisher}
                genres={game.genres}
                platforms={game.platforms}
                additionalDRM={game.additionalDRM}
              />
              {(game.wikiLink || game.steamDBLink) && (
                <div className="flex flex-wrap gap-2">
                  {game.wikiLink && (
                    <Link href={game.wikiLink} target="_blank" rel="noopener noreferrer" className={REFERENCE_LINK}>
                      <FaBookOpen size={14} aria-hidden />
                      Wiki
                    </Link>
                  )}
                  {game.steamDBLink && (
                    <Link href={game.steamDBLink} target="_blank" rel="noopener noreferrer" className={REFERENCE_LINK}>
                      <FaDatabase size={14} aria-hidden />
                      SteamDB
                    </Link>
                  )}
                </div>
              )}
              <MakeCorrectionButton game={game} variant="link" label="Suggest a change" />
            </aside>
          </div>

          <header className="col-start-2 row-start-1 min-w-0 self-start">
            <h1 className="mb-2 text-2xl font-bold text-[rgb(var(--text-primary))] md:text-4xl">
              {game.title}
            </h1>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <ActivationBadge type={game.activationType} />
              <StatusBadge status={game.status} />
              {game.playabilityStatus &&
                game.playabilityStatus !== "playable" && (
                  <PlayabilityBadge status={game.playabilityStatus} />
                )}
            </div>
            <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="On this page">
              {written.map((section) => (
                <a key={section.id} href={`#${section.id}`} className="text-link hover:underline">
                  {section.nav}
                </a>
              ))}
              {openLive && (
                <a href="#openlive" className="text-link hover:underline">
                  OpenLIVE
                </a>
              )}
              <HelpLink />
            </nav>
          </header>

          <div className="col-span-2 row-start-2 min-w-0 space-y-6 md:col-span-1 md:col-start-2">
            <VerdictBox verdict={getGameVerdict(game)} />

            {hasDownloadSection && (
              <GameDownloadsPanel
                game={game}
                disclaimerTitle={DISCLAIMER_TITLE}
                disclaimerContent={DISCLAIMER_CONTENT}
              />
            )}

            <HowToActivate game={game} />

            <p className="text-sm leading-relaxed text-[rgb(var(--text-secondary))]">
              {game.description}
            </p>

            {openLive && <OpenLiveBoard entry={openLive} />}

            {written.map((section) => (
              <TextSection
                key={section.id}
                id={section.id}
                title={section.title}
                game={game}
                field={section.field}
                items={section.items}
                ordered={section.ordered}
              />
            ))}

            {missing.length > 0 && (
              <ul
                className="divide-y divide-[rgb(var(--border-color))] border-y border-[rgb(var(--border-color))]"
                aria-label="Not written yet"
              >
                {missing.map((section) => (
                  <li key={section.id} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-sm text-[rgb(var(--text-muted))]">
                      {section.empty}
                    </span>
                    <MakeCorrectionButton
                      game={game}
                      variant="link"
                      initialField={section.field}
                      label={section.add}
                      signInLabel="Sign in to add"
                    />
                  </li>
                ))}
              </ul>
            )}

            {game.gogDreamlistLink && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-[rgb(var(--text-primary))]">
                    GOG <span className="text-purple-500">Dreamlist</span>
                  </h2>
                  <p className="text-sm text-[rgb(var(--text-secondary))]">
                    Want {game.title} on GOG.com? Vote for it on their wishlist.
                  </p>
                </div>
                <Link
                  href={game.gogDreamlistLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-md border border-purple-500/60 px-3 py-2 text-sm font-medium text-[rgb(var(--text-primary))] transition-colors hover:bg-purple-500/10"
                >
                  Vote on GOG
                </Link>
              </div>
            )}

            <div
              id="get-help"
              className="scroll-mt-24 border-t border-[rgb(var(--border-color))] pt-5"
            >
              <h2 className="mb-1 font-semibold text-[rgb(var(--text-primary))]">
                Found a problem, or need help?
              </h2>
              <p className="mb-3 text-sm text-[rgb(var(--text-secondary))]">
                Corrections go live once a reviewer approves them.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <MakeCorrectionButton game={game} />
                {game.discordLink && (
                  <Link href={game.discordLink} target="_blank" rel="noopener noreferrer" className={`${HELP_LINK} bg-[#5865F2] hover:bg-[#4752C4]`}>
                    <FaDiscord size={16} aria-hidden />
                    Game Discord
                  </Link>
                )}
                {game.redditLink && (
                  <Link href={game.redditLink} target="_blank" rel="noopener noreferrer" className={`${HELP_LINK} bg-[#FF4500] hover:bg-[#E03D00]`}>
                    <FaReddit size={16} aria-hidden />
                    Game Reddit
                  </Link>
                )}
                <Link href="https://discord.gg/PR75T8xMWS" target="_blank" rel="noopener noreferrer" className={`${HELP_LINK} bg-[#5865F2] hover:bg-[#4752C4]`}>
                  <FaDiscord size={16} aria-hidden />
                  GFWL Hub Discord
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
