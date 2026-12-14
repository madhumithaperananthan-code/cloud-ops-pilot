import { Pill } from "@/components/common/Pill";
import { Panel } from "@/components/common/PageHeader";

const CONF = { high: "critical", medium: "medium", low: "low" };

export const AnalysisPanel = ({ analysis }) => (
  <Panel eyebrow="connected analysis · rule-based" title="Investigation insights" testId="incident-analysis-panel">
    <div className="flex flex-wrap items-center gap-4">
      <div data-testid="incident-risk-score" className="font-display text-4xl font-bold text-slate-50">{analysis.risk.score}<span className="text-base text-slate-500">/100</span></div>
      <Pill value={analysis.risk.level} />
      <div className="flex flex-wrap gap-2 font-mono text-[10px] text-slate-500">
        {Object.entries(analysis.risk.breakdown).map(([k, v]) => <span key={k} className="rounded border border-slate-800 px-1.5 py-0.5">{k} +{v}</span>)}
      </div>
    </div>
    <p data-testid="incident-analysis-summary" className="mt-4 text-sm leading-relaxed text-slate-300">{analysis.summary}</p>
    <ul className="mt-3 space-y-1 font-mono text-[11px] text-slate-500">{analysis.findings.map((f) => <li key={f}>› {f}</li>)}</ul>

    <p className="eyebrow mb-2 mt-6">Likely root causes</p>
    {analysis.likelyCauses.length === 0 && <p className="text-sm text-slate-500">Link evidence to get root-cause suggestions.</p>}
    <ol data-testid="incident-likely-causes" className="space-y-2">
      {analysis.likelyCauses.map((c, i) => (
        <li key={c.cause} className="rounded border border-slate-800 bg-slate-950/30 p-3 text-sm">
          <div className="flex items-start gap-2"><span className="font-mono text-xs text-slate-500">{i + 1}.</span><span className="flex-1 text-slate-100">{c.cause}</span><Pill value={CONF[c.confidence]} label={`${c.confidence} confidence`} /></div>
          <ul className="ml-5 mt-1.5 list-disc text-xs text-slate-400">{c.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
        </li>
      ))}
    </ol>

    <div className="mt-6 grid gap-6 md:grid-cols-2">
      <div>
        <p className="eyebrow mb-2">Troubleshooting steps</p>
        <ol data-testid="incident-steps" className="list-inside list-decimal space-y-1.5 text-sm text-slate-300">{analysis.troubleshootingSteps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
      <div>
        <p className="eyebrow mb-2">Preventive actions</p>
        <ul data-testid="incident-preventive" className="space-y-1.5 text-sm text-slate-300">{analysis.preventiveActions.map((s) => <li key={s}>✓ {s}</li>)}</ul>
        <p className="eyebrow mb-2 mt-5">Potentially affected services</p>
        <div data-testid="incident-affected-services" className="flex flex-wrap gap-1.5">
          {analysis.affectedServices.length ? analysis.affectedServices.map((s) => <Pill key={s.id} value={s.status === "healthy" ? "medium" : s.status} label={s.name} dot />) : <span className="text-xs text-slate-500">None</span>}
        </div>
      </div>
    </div>
  </Panel>
);
