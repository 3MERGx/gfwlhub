import Link from "next/link";
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaTimesCircle,
} from "react-icons/fa";
import type { Game } from "@/data/games";
import type { GameVerdict } from "@/lib/game-verdict";
import TextWithLinks from "@/components/TextWithLinks";

const VERDICT_STYLES = {
  good: {
    Icon: FaCheckCircle,
    box: "bg-green-50 border-green-300 dark:bg-green-900/25 dark:border-green-500/40",
    icon: "text-green-700 dark:text-green-400",
  },
  warn: {
    Icon: FaExclamationTriangle,
    box: "bg-amber-50 border-amber-300 dark:bg-amber-900/25 dark:border-amber-500/40",
    icon: "text-amber-700 dark:text-amber-400",
  },
  bad: {
    Icon: FaTimesCircle,
    box: "bg-red-50 border-red-300 dark:bg-red-900/25 dark:border-red-500/40",
    icon: "text-red-700 dark:text-red-400",
  },
} as const;

export function VerdictBox({ verdict }: { verdict: GameVerdict }) {
  const { Icon, box, icon } = VERDICT_STYLES[verdict.tone];
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 ${box}`}>
      <Icon className={`mt-1 flex-shrink-0 ${icon}`} size={18} aria-hidden />
      <div>
        <p className="font-semibold text-[rgb(var(--text-primary))]">
          {verdict.title}
        </p>
        <p className="text-sm text-[rgb(var(--text-secondary))]">
          {verdict.detail}
        </p>
      </div>
    </div>
  );
}

const TOOL_PHRASE = "5x5 activation tool";

/** Per-game activation note, with the tool's name linked to the download page. */
function ActivationNote({ text }: { text: string }) {
  const index = text.toLowerCase().indexOf(TOOL_PHRASE);
  if (index === -1) return <TextWithLinks text={text} />;

  const before = text.slice(0, index);
  const after = text.slice(index + TOOL_PHRASE.length);

  return (
    <>
      {before ? <TextWithLinks text={before} /> : null}
      <Link href="/download" className="text-link font-medium hover:underline">
        {text.slice(index, index + TOOL_PHRASE.length)}
      </Link>
      {after ? <TextWithLinks text={after} /> : null}
    </>
  );
}

const linkClass = "text-link font-medium hover:underline";

/**
 * Activation steps for the game's type. Renders nothing for SSA titles and
 * unplayable originals, where the verdict already says all there is to say.
 */
export function HowToActivate({ game }: { game: Game }) {
  const note = game.activationNotes?.trim();
  const unplayable =
    !!game.isUnplayable || game.playabilityStatus === "unplayable";

  if (!note && (unplayable || game.activationType === "SSA")) return null;

  return (
    <section aria-labelledby="how-to-activate">
      <h2
        id="how-to-activate"
        className="mb-2 text-xl font-bold text-[rgb(var(--text-primary))]"
      >
        How to activate
      </h2>
      {note ? (
        <p className="text-sm leading-relaxed text-[rgb(var(--text-secondary))]">
          <ActivationNote text={note} />
        </p>
      ) : (
        <>
          {game.activationType === "Legacy (Per-Title)" && (
            <p className="mb-2 text-sm text-[rgb(var(--text-secondary))]">
              You can try the 5x5 keygen, but it isn&apos;t guaranteed for
              per-title games. If it doesn&apos;t activate, ask in Discord.
            </p>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[rgb(var(--text-secondary))] marker:text-[rgb(var(--text-muted))]">
            <li>Install the .NET 6.0 Desktop Runtime (x86).</li>
            <li>Back up your PCID.</li>
            <li>
              Run <span className="font-mono">GFWL_Keygen.exe</span>. If
              activation fails, the key should be pre-filled, so click Next.
            </li>
          </ol>
          <p className="mt-2 text-sm">
            <Link href="/download" className={linkClass}>
              Get the keygen and full instructions
            </Link>
          </p>
        </>
      )}
    </section>
  );
}
