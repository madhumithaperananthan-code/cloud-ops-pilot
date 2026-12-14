import { useState } from "react";
import { Plus } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView, EmptyState } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { Pill, StatusDot } from "@/components/common/Pill";
import { ServiceGraph } from "@/components/infra/ServiceGraph";
import { ServiceFormDialog } from "@/components/infra/ServiceFormDialog";
import { ServiceDetailSheet } from "@/components/infra/ServiceDetailSheet";
import { useFetch } from "@/hooks/useFetch";

const ServiceTable = ({ services, onSelect }) => (
  <table data-testid="service-table" className="w-full text-sm">
    <thead><tr className="eyebrow text-left">{["Service", "Env", "Owner", "Version", "Depends on", "Status"].map((h) => <th key={h} className="pb-2 font-semibold">{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-slate-800/80">
      {services.map((s) => (
        <tr key={s.id} data-testid={`service-row-${s.name}`} onClick={() => onSelect(s.id)} className="cursor-pointer transition-colors hover:bg-slate-800/40">
          <td className="py-2.5"><span className="flex items-center gap-2"><StatusDot value={s.status} />{s.name}</span></td>
          <td className="font-mono text-xs text-slate-400">{s.environment}</td>
          <td className="text-slate-400">{s.owner}</td>
          <td className="font-mono text-xs">{s.version}</td>
          <td className="text-xs text-slate-400">{s.dependencies.map((d) => d.name).join(", ") || "—"}</td>
          <td className="space-x-1">
            <Pill value={s.status} />
            {s.impact.potentiallyAffected && s.status === "healthy" && <Pill value="medium" label="at risk" testId={`service-at-risk-${s.name}`} />}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

export default function Infrastructure() {
  const { data, loading, error, reload } = useFetch("/services");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ open: false, initial: null });
  const [radius, setRadius] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const services = data?.services || [];
  const refresh = () => { reload(); setRefreshKey((k) => k + 1); };

  return (
    <>
      <PageHeader index="02 / infrastructure" title="Infrastructure Explorer"
        description="Register services, connect dependencies and see which services are potentially affected when one becomes unhealthy."
        actions={<GuardedButton data-testid="register-service-button" onClick={() => setForm({ open: true, initial: null })}><Plus className="mr-1 h-4 w-4" />Register service</GuardedButton>} />
      <AsyncView data={data} loading={loading} error={error} onRetry={reload}>
        {() => services.length === 0 ? <EmptyState title="No services yet" hint="Register your first service to build the graph." /> : (
          <div className="space-y-6">
            <Panel eyebrow="topology" title="Dependency graph" actions={
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <Switch data-testid="blast-radius-toggle" checked={radius} onCheckedChange={setRadius} /> Highlight blast radius of selection
              </label>
            }>
              <ServiceGraph services={services} selectedId={selected} onSelect={setSelected} showRadius={radius} />
              <div className="mt-3 flex flex-wrap gap-4 font-mono text-[11px] text-slate-500">
                <span>→ arrow = depends on</span><span className="text-rose-300">- - red link = unhealthy dependency</span>
                <span className="text-amber-300">- - amber node = potentially affected</span><span className="text-sky-300">blue = blast radius of selected</span>
              </div>
            </Panel>
            <Panel eyebrow={`${services.length} registered`} title="Services"><div className="scroll-thin overflow-x-auto"><ServiceTable services={services} onSelect={setSelected} /></div></Panel>
          </div>
        )}
      </AsyncView>
      <ServiceFormDialog open={form.open} initial={form.initial} services={services}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))} onSaved={refresh} />
      <ServiceDetailSheet serviceId={selected} refreshKey={refreshKey} onClose={() => setSelected(null)} onChanged={reload}
        onEdit={(s) => setForm({ open: true, initial: s })} onDeleted={() => { setSelected(null); reload(); }} />
    </>
  );
}
