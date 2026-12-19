/** A checkmark that draws itself when it appears. */
export default function CheckDraw({
  size = 16,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path className="check-draw" pathLength={1} d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}
