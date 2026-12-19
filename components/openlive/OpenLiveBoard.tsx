import {
  OPENLIVE_FEATURES,
  OPENLIVE_STATUS_LABELS,
  type OpenLiveEntry,
  type OpenLiveStatus,
} from "@/lib/openlive-shared";

// Each state is also spelled out, so colour is never the only signal.
export const OPENLIVE_DOT: Record<OpenLiveStatus, string> = {
  works: "bg-green-500",
  partial: "bg-amber-500",
  broken: "bg-red-500",
  unsupported: "bg-transparent border-2 border-red-500",
  untested: "bg-[rgb(var(--text-muted))]",
  na: "bg-transparent border border-[rgb(var(--text-muted))]",
};

function State({ status }: { status: OpenLiveStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-medium text-[rgb(var(--text-primary))]">
      <span className={`h-2.5 w-2.5 rounded-full ${OPENLIVE_DOT[status]}`} aria-hidden />
      {OPENLIVE_STATUS_LABELS[status]}
    </span>
  );
}

/** Public status board on a game page. Features the game doesn't have are left out. */
export default function OpenLiveBoard({ entry }: { entry: OpenLiveEntry }) {
  // An unsupported game has no features to report on.
  const features =
    entry.overall === "unsupported"
      ? []
      : OPENLIVE_FEATURES.filter(({ key }) => entry.features[key] !== "na");
  const updated = new Date(entry.updatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <section id="openlive" className="scroll-mt-24" aria-labelledby="openlive-title">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-sm">
        <h2 id="openlive-title" className="text-xl font-bold text-[rgb(var(--text-primary))]">
          OpenLIVE status
        </h2>
        <State status={entry.overall} />
      </div>
      <p className="mb-3 text-sm text-[rgb(var(--text-secondary))]">
        OpenLIVE is a separate project that&apos;s still in development. Its
        developer keeps this up to date.
      </p>
      {features.length > 0 && (
      <dl className="grid gap-x-8 rounded-lg bg-[rgb(var(--bg-card))] px-4 py-1 sm:grid-cols-2">
        {features.map(({ key, label }) => (
          <div
            key={key}
            className="flex items-center justify-between gap-3 border-b border-[rgb(var(--border-color))] py-2.5 text-sm last:border-b-0"
          >
            <dt className="text-[rgb(var(--text-secondary))]">{label}</dt>
            <dd>
              <State status={entry.features[key]} />
            </dd>
          </div>
        ))}
      </dl>
      )}
      {entry.note && (
        <p className="mt-2 break-words text-sm text-[rgb(var(--text-secondary))]">
          {entry.note}
        </p>
      )}
      <p className="mt-2 text-xs text-[rgb(var(--text-muted))]">Updated {updated}</p>
    </section>
  );
}
