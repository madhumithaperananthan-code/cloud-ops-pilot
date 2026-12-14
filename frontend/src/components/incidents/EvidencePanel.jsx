import { Link } from "react-router-dom";
import { Pill } from "@/components/common/Pill";
import { Panel } from "@/components/common/PageHeader";

export const EvidencePanel = ({ incident }) => (
  <Panel eyebrow="linked evidence" title="Findings" testId="incident-evidence-panel">
    <p className="eyebrow mb-2">Configuration changes</p>
    {incident.linkedConfigs.length === 0 && <p className="text-xs text-slate-500">None linked</p>}
    {incident.linkedConfigs.map((c) => (
      <div key={c.id} className="mb-3 rounded border border-slate-800 p-3">
        <div className="flex items-center justify-between text-sm"><Link to="/config" className="text-slate-200 hover:underline">{c.name}</Link><Pill value={c.riskLevel} label={`risk ${c.riskScore}`} /></div>
        <ul className="mt-2 space-y-1 font-mono text-[11px]">
          {c.differences.slice(0, 5).map((d) => (
            <li key={d.key} className="flex items-center gap-2"><Pill value={d.severity} /><span className="text-slate-300">{d.key}</span><span className="text-slate-500">{d.expected ?? "—"} → {d.actual ?? "—"}</span></li>
          ))}
        </ul>
      </div>
    ))}
    <p className="eyebrow mb-2 mt-4">Error groups</p>
    {incident.linkedLogGroups.length === 0 && <p className="text-xs text-slate-500">None linked</p>}
    <ul className="space-y-1.5">
      {incident.linkedLogGroups.map((g) => (
        <li key={g.fingerprint} className="flex items-center gap-2 rounded border border-slate-800 px-2 py-1.5 font-mono text-[11px]">
          <Pill value={g.level} /><span className="min-w-0 flex-1 truncate text-slate-300">{g.signature}</span><span className="text-slate-100">{g.count}×</span>
        </li>
      ))}
    </ul>
  </Panel>
);
