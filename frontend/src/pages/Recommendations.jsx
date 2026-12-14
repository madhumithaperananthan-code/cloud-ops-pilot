import { Link } from "react-router-dom";
import { BookOpen, Radar, Wrench } from "lucide-react";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView, EmptyState } from "@/components/common/States";
import { Pill } from "@/components/common/Pill";
import { useFetch } from "@/hooks/useFetch";
import { incidentLabel } from "@/lib/format";

const REF_PATH = { config: "/config", log: "/logs", service: "/infrastructure" };

const Patterns = ({ items }) => (
  <Panel eyebrow="suspicious patterns" title={<span className="flex items-center gap-2"><Radar className="h-4 w-4 text-amber-300" />Not yet tracked</span>} testId="insights-patterns">
    {items.length === 0 ? <p className="text-sm text-emerald-300">Nothing suspicious — every finding is linked to an incident.</p> : (
      <ul className="space-y-2">
        {items.map((p, i) => (
          <li key={`${p.title}-${i}`} data-testid="insight-pattern" className="rounded border border-slate-800 p-3 text-sm">
            <div className="flex items-start justify-between gap-2"><p className="text-slate-100">{p.title}</p><Pill value={p.severity} /></div>
            <p className="mt-1 truncate font-mono text-[11px] text-slate-500">{p.detail}</p>
            <p className="mt-2 text-xs text-sky-300">→ {p.action} <Link to={REF_PATH[p.ref.kind]} className="ml-1 underline">open</Link></p>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);

const OpenIncident = ({ i }) => (
  <div data-testid={`insight-incident-${i.number}`} className="rounded border border-slate-800 bg-slate-950/30 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <Link to={`/incidents/${i.id}`} className="font-mono text-xs text-sky-300 hover:underline">{incidentLabel(i.number)}</Link>
      <span className="text-sm text-slate-100">{i.title}</span>
      <span className="ml-auto flex gap-1.5"><Pill value={i.severity} /><Pill value={i.analysis.risk.level} label={`risk ${i.analysis.risk.score}`} /></span>
    </div>
    <p className="mt-2 text-sm text-slate-400">{i.analysis.summary}</p>
    <div className="mt-3 grid gap-4 md:grid-cols-2">
      <div><p className="eyebrow mb-1">Next steps</p><ol className="list-inside list-decimal space-y-1 text-xs text-slate-300">{i.analysis.troubleshootingSteps.slice(0, 4).map((s) => <li key={s}>{s}</li>)}</ol></div>
      <div><p className="eyebrow mb-1">Prevent it</p><ul className="space-y-1 text-xs text-slate-300">{i.analysis.preventiveActions.slice(0, 3).map((s) => <li key={s}>✓ {s}</li>)}</ul></div>
    </div>
  </div>
);

export default function Recommendations() {
  const { data, loading, error, reload } = useFetch("/insights");
  return (
    <>
      <PageHeader index="06 / intelligence" title="Intelligence & Recommendations" description="Deterministic, rule-based analysis across services, configs, logs and incidents. Works without any AI service." />
      <AsyncView data={data} loading={loading} error={error} onRetry={reload}>
        {(d) => (
          <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
            <div className="space-y-6">
              <Panel eyebrow="active investigations" title={<span className="flex items-center gap-2"><Wrench className="h-4 w-4 text-sky-300" />Troubleshooting guidance</span>} testId="insights-incidents">
                {d.incidents.length === 0 ? <EmptyState title="No open incidents" /> : <div className="space-y-4">{d.incidents.map((i) => <OpenIncident key={i.id} i={i} />)}</div>}
              </Panel>
              <Panel eyebrow="lessons learned" title={<span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-emerald-300" />From resolved incidents</span>} testId="insights-lessons">
                {d.lessons.length === 0 ? <p className="text-sm text-slate-500">No resolved incidents yet.</p> : (
                  <ul className="space-y-3">
                    {d.lessons.map((l) => (
                      <li key={l.id} className="rounded border border-slate-800 p-3 text-sm">
                        <Link to={`/incidents/${l.id}`} className="font-mono text-xs text-sky-300">{incidentLabel(l.number)}</Link> <span className="text-slate-200">{l.title}</span>
                        <p className="mt-1 text-xs text-slate-400"><span className="text-slate-500">Cause:</span> {l.rootCause}</p>
                        <p className="text-xs text-slate-400"><span className="text-slate-500">Fix:</span> {l.fix}</p>
                        {l.preventiveActions.map((p) => <p key={p} className="text-xs text-emerald-300/90">✓ {p}</p>)}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
            <Patterns items={d.patterns} />
          </div>
        )}
      </AsyncView>
    </>
  );
}
