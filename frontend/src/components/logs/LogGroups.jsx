import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Siren } from "lucide-react";
import { Pill } from "@/components/common/Pill";
import { GuardedButton } from "@/components/common/GuardedButton";
import { fmtDate } from "@/lib/format";

const LEVELS = ["FATAL", "ERROR", "WARN", "INFO", "DEBUG"];

export const SeverityFilter = ({ counts, value, onChange }) => (
  <div data-testid="log-severity-filter" className="flex flex-wrap gap-1.5">
    {LEVELS.map((l) => {
      const on = value.includes(l);
      return (
        <button key={l} type="button" data-testid={`log-filter-${l}`} onClick={() => onChange(on ? value.filter((x) => x !== l) : [...value, l])}
          className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${on ? "border-sky-500/50 bg-sky-500/10 text-sky-200" : "border-slate-800 text-slate-500 hover:border-slate-600"}`}>
          {l} <span className="opacity-70">{counts[l] || 0}</span>
        </button>
      );
    })}
  </div>
);

const GroupRow = ({ g, max, log }) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const createIncident = () => navigate("/incidents", {
    state: { prefill: { linkedLogGroups: [{ logUploadId: log.id, fingerprint: g.fingerprint }], serviceId: log.service?.id, title: `${g.level === "FATAL" ? "Fatal" : "Repeated"} errors in ${log.service?.name || log.fileName}` } },
  });
  return (
    <li data-testid="log-group-row" className="rounded border border-slate-800 bg-slate-950/30">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <Pill value={g.level} />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-200">{g.signature}</span>
        <span className="hidden w-28 sm:block"><span className="block h-1.5 rounded bg-rose-400/70" style={{ width: `${Math.max(6, (g.count / max) * 100)}%` }} /></span>
        <span data-testid="log-group-count" className="w-10 text-right font-mono text-sm text-slate-100">{g.count}×</span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-800 px-3 py-3 text-sm">
          <p className="eyebrow">Sample</p>
          <pre className="scroll-thin mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-slate-950 p-2 font-mono text-xs text-slate-300">{g.sample}</pre>
          <p className="mt-2 font-mono text-[11px] text-slate-500">first {fmtDate(g.firstSeen)} · last {fmtDate(g.lastSeen)} · lines {g.lineNumbers.slice(0, 8).join(", ")}{g.lineNumbers.length > 8 ? "…" : ""}</p>
          {g.suggestion && (
            <div data-testid="log-group-suggestion" className="mt-3 rounded border border-sky-500/20 bg-sky-500/5 p-3">
              <p className="eyebrow text-sky-300">Suggested cause · {g.suggestion.category}</p>
              <p className="mt-1 text-slate-200">{g.suggestion.cause}</p>
              <ul className="mt-2 list-inside list-disc text-xs text-slate-400">{g.suggestion.steps.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          )}
          <GuardedButton size="sm" variant="outline" className="mt-3" onClick={createIncident} data-testid="log-group-create-incident"><Siren className="mr-1 h-3.5 w-3.5" />Create incident from this group</GuardedButton>
        </div>
      )}
    </li>
  );
};

export const LogGroups = ({ log, levels }) => {
  const groups = log.groups.filter((g) => levels.includes(g.level));
  const max = Math.max(1, ...groups.map((g) => g.count));
  if (!groups.length) return <p className="text-sm text-slate-500">No groups match the selected severities.</p>;
  return <ul data-testid="log-groups" className="space-y-2">{groups.map((g) => <GroupRow key={g.fingerprint} g={g} max={max} log={log} />)}</ul>;
};

export const LogEntries = ({ entries }) => (
  <div data-testid="log-entries" className="scroll-thin max-h-[480px] overflow-auto rounded bg-slate-950 p-3 font-mono text-[11px] leading-5">
    {entries.slice(0, 400).map((e) => (
      <div key={e.lineNo} className={e.parsed ? "text-slate-300" : "text-slate-600"}>
        <span className="mr-3 inline-block w-8 text-right text-slate-600">{e.lineNo}</span>
        <span className={`mr-2 ${["ERROR", "FATAL"].includes(e.level) ? "text-rose-300" : e.level === "WARN" ? "text-amber-300" : "text-slate-500"}`}>{e.parsed ? e.level.padEnd(5) : "UNPARSED"}</span>
        {e.message}
      </div>
    ))}
  </div>
);
