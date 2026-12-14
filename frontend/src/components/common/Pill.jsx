import { cn } from "@/lib/utils";

const TONES = {
  emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  amber: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  rose: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  orange: "bg-orange-500/10 text-orange-300 border-orange-500/30",
  sky: "bg-sky-500/10 text-sky-300 border-sky-500/30",
  slate: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

const DOTS = { emerald: "bg-emerald-400", amber: "bg-amber-400", rose: "bg-rose-400", orange: "bg-orange-400", sky: "bg-sky-400", slate: "bg-slate-400" };

const VALUE_TONE = {
  healthy: "emerald", degraded: "amber", down: "rose",
  critical: "rose", high: "orange", medium: "amber", low: "sky", none: "slate",
  open: "rose", investigating: "amber", resolved: "emerald",
  added: "emerald", removed: "rose", modified: "amber",
  FATAL: "rose", ERROR: "rose", WARN: "amber", INFO: "sky", DEBUG: "slate", UNKNOWN: "slate",
  admin: "sky", engineer: "emerald", reviewer: "slate",
  success: "emerald", failed: "rose", rolled_back: "amber",
};

export const toneOf = (value) => VALUE_TONE[value] || "slate";

export const Pill = ({ value, label, dot = false, testId, className }) => {
  const tone = toneOf(value);
  return (
    <span
      data-testid={testId}
      className={cn("inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide", TONES[tone], className)}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[tone])} />}
      {label ?? String(value).replace("_", " ")}
    </span>
  );
};

export const StatusDot = ({ value, className }) => (
  <span className={cn("inline-block h-2 w-2 rounded-full", DOTS[toneOf(value)], value === "down" && "pulse-ring", className)} />
);
