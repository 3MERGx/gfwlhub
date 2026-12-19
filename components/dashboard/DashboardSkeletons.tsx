import type { ReactNode } from "react";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";

// What dashboard pages show before their data arrives. Each takes the shape of
// what replaces it, so nothing jumps.

const BAR = "block h-4 animate-pulse rounded bg-[rgb(var(--bg-card-alt))]";
const WIDTHS = ["w-24", "w-20", "w-28", "w-full max-w-[160px]", "w-20", "w-16", "w-12"];

const Loading = () => (
  <span className="sr-only" role="status">
    Loading…
  </span>
);

/** A table: real headings, placeholder rows */
export function DashboardTableSkeleton({ columns }: { columns: string[] }) {
  return (
    <div className="overflow-x-auto">
      <Loading />
      <table className="w-full" aria-hidden>
        <thead className="bg-[rgb(var(--bg-card-alt))] text-[rgb(var(--text-secondary))] text-xs uppercase">
          <tr>
            {columns.map((column) => (
              <th key={column} className="px-4 py-3 text-left">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[rgb(var(--border-color))]">
          {Array.from({ length: 8 }, (_, row) => (
            <tr key={row} className="h-[68px]">
              {columns.map((column, i) => (
                <td key={column} className="px-4">
                  <span className={`${BAR} ${WIDTHS[i % WIDTHS.length]}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A list of separate cards */
export function DashboardCardsSkeleton() {
  return (
    <div className="space-y-3">
      <Loading />
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="bg-[rgb(var(--bg-card))] rounded-lg border border-[rgb(var(--border-color))] p-4"
        >
          <div className="flex items-center justify-between gap-4 mb-3">
            <span className={`${BAR} w-32`} />
            <span className={`${BAR} w-20`} />
          </div>
          <span className={`${BAR} w-4/5 mb-2`} />
          <span className={`${BAR} w-1/2`} />
        </div>
      ))}
    </div>
  );
}

/** A review queue: rows in one panel, each with a button at the end */
export function DashboardInboxSkeleton() {
  return (
    <div className="dashboard-inbox">
      <Loading />
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className="dashboard-inbox-row flex items-center gap-4"
        >
          <div className="min-w-0 flex-1 space-y-2 py-1">
            <span className={`${BAR} w-28`} />
            <span className={`${BAR} w-2/3`} />
            <span className={`${BAR} w-2/5`} />
          </div>
          <span className={`${BAR} h-9 w-20 shrink-0`} />
        </div>
      ))}
    </div>
  );
}

/** A whole page, for when nothing on it can be drawn yet */
export function DashboardPageSkeleton({
  title,
  subtitle,
  counts = [],
  children = <DashboardInboxSkeleton />,
}: {
  title: string;
  subtitle: string;
  /** Labels of the totals shown above the list */
  counts?: string[];
  children?: ReactNode;
}) {
  return (
    <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8">
      <div className="max-w-7xl mx-auto">
        <DashboardPageHeader title={title} subtitle={subtitle} />
        <div className="dashboard-surface p-3 sm:p-4 mb-5" aria-hidden>
          <span className={`${BAR} h-11`} />
          <span className={`${BAR} h-11 mt-3 md:w-72`} />
        </div>
        {counts.length > 0 && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 mb-5">
            {counts.map((label) => (
              <div key={label} className="min-w-[4.5rem]">
                <p className="dashboard-label mb-0.5">{label}</p>
                <span className={`${BAR} h-7 w-10`} />
              </div>
            ))}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
