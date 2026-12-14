import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/common/Pill";
import { AsyncView } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import { api, errorMessage } from "@/services/api";
import { fmtDate, incidentLabel } from "@/lib/format";

const Section = ({ title, children }) => (
  <div className="mt-6"><p className="eyebrow mb-2">{title}</p>{children}</div>
);

const Names = ({ items, empty }) => (items.length ? (
  <div className="flex flex-wrap gap-1.5">{items.map((d) => <Pill key={d.id || d.name} value={d.status || "none"} label={d.name} dot={Boolean(d.status)} />)}</div>
) : <p className="text-xs text-slate-500">{empty}</p>);

const DeployForm = ({ serviceId, onDone }) => {
  const [version, setVersion] = useState("");
  const [status, setStatus] = useState("success");
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/services/${serviceId}/deployments`, { version, status });
      toast.success("Deployment recorded");
      setVersion("");
      onDone();
    } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2">
      <Input data-testid="deployment-version-input" placeholder="version e.g. 2.4.2" value={version} onChange={(e) => setVersion(e.target.value)} className="h-8" />
      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger data-testid="deployment-status-select" className="h-8 w-32"><SelectValue /></SelectTrigger>
        <SelectContent>{["success", "failed", "rolled_back"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
      </Select>
      <GuardedButton type="submit" size="sm" data-testid="deployment-submit">Record</GuardedButton>
    </form>
  );
};

const Detail = ({ data, reload, onEdit, onChanged, onDeleted }) => {
  const { canEdit } = useAuth();
  const { service, deployments, incidents, blastRadius } = data;
  const changeStatus = async (status) => {
    try {
      await api.patch(`/services/${service.id}`, { status });
      toast.success(`${service.name} marked ${status}`);
      reload(); onChanged();
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${service.name}? Its dependency links and deployments are deleted.`)) return;
    try { await api.delete(`/services/${service.id}`); toast.success("Service removed"); onDeleted(); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-display text-2xl">{service.name}</SheetTitle>
        <SheetDescription>{service.description || "No description"}</SheetDescription>
      </SheetHeader>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        {[["Environment", service.environment], ["Owner", service.owner], ["Version", service.version], ["Tier", service.tier]].map(([k, v]) => (
          <div key={k} className="rounded border border-slate-800 px-3 py-2"><p className="eyebrow">{k}</p><p className="mt-0.5 font-mono text-slate-200">{v}</p></div>
        ))}
      </div>
      <Section title="Health status">
        <Select value={service.status} onValueChange={changeStatus} disabled={!canEdit}>
          <SelectTrigger data-testid="service-detail-status-select" className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>{["healthy", "degraded", "down"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
        {service.impact.potentiallyAffected && <p data-testid="service-affected-note" className="mt-2 text-xs text-amber-300">Potentially affected by: {service.impact.rootCauses.join(", ")}</p>}
      </Section>
      <Section title="Depends on"><Names items={service.dependencies} empty="No dependencies" /></Section>
      <Section title={`Blast radius — ${blastRadius.length} dependent service(s)`}><Names items={blastRadius} empty="Nothing depends on this service" /></Section>
      <Section title="Deployment history">
        <ul data-testid="service-deployments" className="divide-y divide-slate-800/80 text-sm">
          {deployments.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2"><span className="font-mono">{d.version}</span><span className="flex items-center gap-2 text-xs text-slate-500">{fmtDate(d.deployedAt)} · {d.deployedByName} <Pill value={d.status} /></span></li>
          ))}
          {!deployments.length && <li className="py-2 text-xs text-slate-500">No deployments recorded</li>}
        </ul>
        <DeployForm serviceId={service.id} onDone={() => { reload(); onChanged(); }} />
      </Section>
      <Section title="Incidents">
        {incidents.length ? incidents.map((i) => (
          <Link key={i.id} to={`/incidents/${i.id}`} className="flex items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-slate-800/50">
            <span><span className="font-mono text-xs text-slate-500">{incidentLabel(i.number)}</span> {i.title}</span><Pill value={i.status} />
          </Link>
        )) : <p className="text-xs text-slate-500">No incidents</p>}
      </Section>
      <div className="mt-8 flex gap-2">
        <GuardedButton variant="outline" size="sm" onClick={() => onEdit(service)} data-testid="service-edit-button"><Pencil className="mr-1 h-3.5 w-3.5" />Edit</GuardedButton>
        <GuardedButton variant="outline" size="sm" onClick={remove} data-testid="service-delete-button" className="text-rose-300"><Trash2 className="mr-1 h-3.5 w-3.5" />Remove</GuardedButton>
      </div>
    </>
  );
};

export const ServiceDetailSheet = ({ serviceId, refreshKey, onClose, ...handlers }) => {
  const { data, loading, error, reload } = useFetch(serviceId ? `/services/${serviceId}?v=${refreshKey}` : null);
  return (
    <Sheet open={Boolean(serviceId)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent data-testid="service-detail-sheet" className="scroll-thin w-full overflow-y-auto border-slate-800 bg-[#0F172A] sm:max-w-lg">
        <SheetTitle className="sr-only">Service details</SheetTitle>
        <AsyncView data={data?.service?.id === serviceId ? data : null} loading={loading} error={error} onRetry={reload}>
          {(d) => <Detail data={d} reload={reload} {...handlers} />}
        </AsyncView>
      </SheetContent>
    </Sheet>
  );
};
