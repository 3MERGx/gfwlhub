import type { ReactNode } from "react";
import type { Game } from "@/data/games";
import BackToGames from "@/components/BackToGames";
import GameImage from "@/components/GameImage";
import { ActivationBadge, StatusBadge } from "@/components/GameBadges";
import { getGameVerdict } from "@/lib/game-verdict";
import DisabledGameBanner from "./DisabledGameBanner";
import { VerdictBox } from "./GameOverview";

/** A game that's on the list but doesn't have a full page yet. */
export default function NeedsDetails({
  game,
  children,
}: {
  game: Game;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <BackToGames />

      <div className="mb-6 flex items-start gap-4">
        <div className="relative aspect-[3/4] w-24 flex-shrink-0 overflow-hidden rounded-lg bg-[rgb(var(--bg-card-alt))] sm:w-32">
          <GameImage
            src={game.imageUrl}
            alt={`${game.title} cover art`}
            fill
            className="object-contain"
            priority
          />
        </div>
        <div className="min-w-0">
          <h1 className="mb-2 text-2xl font-bold text-[rgb(var(--text-primary))] md:text-3xl">
            {game.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            <ActivationBadge type={game.activationType} />
            <StatusBadge status={game.status} />
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* What the activation type alone tells us, before anyone adds details */}
        {game.activationType !== "Legacy (Per-Title)" && (
          <VerdictBox verdict={getGameVerdict(game)} />
        )}
        <DisabledGameBanner game={game} />
        {children}
      </div>
    </div>
  );
}
