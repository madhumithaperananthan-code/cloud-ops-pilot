import { useNavigate } from "react-router-dom";
import { Siren } from "lucide-react";
import { Pill } from "@/components/common/Pill";
import { GuardedButton } from "@/components/common/GuardedButton";
import { fmtDate } from "@/lib/format";

const SIGN = { added: "+", removed: "−", modified: "~" };
const ROW = { added: "bg-emerald-500/5", removed: "bg-rose-500/5", modified: "bg-amber-500/5" };

const RiskGauge = ({ score, level }) => (
  <div data-testid="config-risk-score-badge" className="flex items-center gap-4">
    <div className="relative h-16 w-16">
      <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="#1E293B" strokeWidth="3" />
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" strokeLinecap="round"
          stroke={score >= 70 ? "#F43F5E" : score >= 40 ? "#FB923C" : score >= 15 ? "#F59E0B" : "#0EA5E9"}
          strokeDasharray={`${(score / 100) * 97.4} 97.4`} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-lg font-bold">{score}</span>
    </div>
    <div><p className="eyebrow">Risk score</p><Pill value={level} className="mt-1" /></div>
  </div>
);

export const DiffResult = ({ comparison }) => {
  const navigate = useNavigate();
  const { differences, summary } = comparison;
  return (
    <div data-testid="config-diff-pane">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <RiskGauge score={comparison.riskScore} level={comparison.riskLevel} />
        <div className="flex gap-2 font-mono text-xs">
          <Pill value="added" label={`+${summary.added} added`} />
          <Pill value="removed" label={`−${summary.removed} removed`} />
          <Pill value="modified" label={`~${summary.modified} modified`} />
          <Pill value="none" label={`${summary.unchanged} unchanged`} />
        </div>
        <GuardedButton size="sm" variant="outline" data-testid="config-create-incident-button"
          onClick={() => navigate("/incidents", { state: { prefill: { linkedConfigIds: [comparison.id], serviceId: comparison.service?.id, title: `Config drift in ${comparison.name}` } } })}>
          <Siren className="mr-1 h-3.5 w-3.5" /> Create incident from this
        </GuardedButton>
      </div>
      <p className="mt-3 font-mono text-[11px] text-slate-500">{comparison.name} · {comparison.format} · {comparison.service?.name || "no service"} · {fmtDate(comparison.createdAt)} by {comparison.createdByName}</p>
      {differences.length === 0 ? <p className="mt-6 text-sm text-emerald-300">No differences — actual matches expected.</p> : (
        <div className="scroll-thin mt-4 overflow-x-auto">
          <table className="w-full font-mono text-xs">
            <thead><tr className="eyebrow text-left">{["", "Key", "Expected", "Actual", "Severity", "Why"].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr></thead>
            <tbody>
              {differences.map((d) => (
                <tr key={d.key} data-testid={`diff-row-${d.key}`} className={`${ROW[d.type]} border-t border-slate-800/60`}>
                  <td className="px-2 py-2 text-center text-sm">{SIGN[d.type]}</td>
                  <td className="px-2 py-2 text-slate-100">{d.key}</td>
                  <td className="px-2 py-2 text-rose-200/80">{d.expected ?? "—"}</td>
                  <td className="px-2 py-2 text-emerald-200/90">{d.actual ?? "—"}</td>
                  <td className="px-2 py-2"><Pill value={d.severity} /></td>
                  <td className="px-2 py-2 font-sans text-slate-400">{d.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
