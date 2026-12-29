import type { SeatingWeekOffset } from "@/hooks/useSeatingWeek";

const OPTIONS: readonly { offset: SeatingWeekOffset; label: string }[] = [
  { offset: -1, label: "Last week" },
  { offset: 0, label: "This week" },
  { offset: 1, label: "Next week" },
];

export function SeatingWeekSelector({
  offset,
  onChange,
}: {
  offset: SeatingWeekOffset;
  onChange: (offset: SeatingWeekOffset) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Seating week"
      className="grid w-full grid-cols-3 gap-1 rounded-xl p-1 sm:w-fit"
      style={{
        backgroundColor: "var(--color-surface-muted)",
        border: "1px solid var(--color-border)",
      }}
    >
      {OPTIONS.map((option) => (
        <button
          key={option.offset}
          type="button"
          aria-pressed={offset === option.offset}
          onClick={() => onChange(option.offset)}
          className="themed-transition min-h-11 min-w-0 rounded-lg px-2 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-5"
          style={
            offset === option.offset
              ? { backgroundColor: "var(--color-primary)", color: "var(--color-on-primary)" }
              : { color: "var(--color-text)" }
          }
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
