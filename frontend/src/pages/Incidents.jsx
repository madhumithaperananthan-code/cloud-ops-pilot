import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView, EmptyState } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { Pill } from "@/components/common/Pill";
import { IncidentFormDialog } from "@/components/incidents/IncidentFormDialog";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import { incidentLabel, timeAgo } from "@/lib/format";

const COLUMNS = ["open", "investigating", "resolved"];

const Card = ({ i }) => (
  <Link to={`/incidents/${i.id}`} data-testid={`incident-card-${i.number}`} className="block rounded border border-slate-800 bg-[#182337] p-3 transition-colors duration-150 hover:-translate-y-px hover:border-slate-600">
    <div className="flex items-center justify-between"><span className="font-mono text-xs text-slate-500">{incidentLabel(i.number)}</span><Pill value={i.severity} /></div>
    <p className="mt-2 text-sm text-slate-100">{i.title}</p>
    <p className="mt-2 font-mono text-[11px] text-slate-500">{i.service?.name || "no service"} · {i.assignee?.name || "unassigned"} · {timeAgo(i.createdAt)}</p>
  </Link>
);

export default function Incidents() {
  const { canEdit } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [severity, setSeverity] = useState("all");
  const { data, loading, error, reload } = useFetch(`/incidents${severity === "all" ? "" : `?severity=${severity}`}`);
  const [dialog, setDialog] = useState({ open: false, prefill: null });

  useEffect(() => {
    const prefill = location.state?.prefill;
    if (prefill && canEdit) setDialog({ open: true, prefill });
    if (prefill) navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, canEdit]);

  return (
    <>
      <PageHeader index="05 / incidents" title="Incident Center" description="Track problems from detection to resolution: Open → Investigating → Resolved."
        actions={<GuardedButton data-testid="incident-create-button" onClick={() => setDialog({ open: true, prefill: null })}><Plus className="mr-1 h-4 w-4" />Create incident</GuardedButton>} />
      <Tabs value={severity} onValueChange={setSeverity} className="mb-6">
        <TabsList>{["all", "critical", "high", "medium", "low"].map((s) => <TabsTrigger key={s} value={s} data-testid={`incident-filter-${s}`}>{s}</TabsTrigger>)}</TabsList>
      </Tabs>
      <AsyncView data={data} loading={loading} error={error} onRetry={reload}>
        {({ incidents }) => incidents.length === 0 ? <EmptyState title="No incidents" hint="Create one from your configuration and log findings." /> : (
          <div className="grid gap-6 lg:grid-cols-3">
            {COLUMNS.map((col) => {
              const list = incidents.filter((i) => i.status === col);
              return (
                <Panel key={col} testId={`incident-column-${col}`} eyebrow={`${list.length} incident(s)`} title={<span className="capitalize">{col}</span>}>
                  <div className="space-y-3">{list.length ? list.map((i) => <Card key={i.id} i={i} />) : <p className="text-xs text-slate-500">Empty</p>}</div>
                </Panel>
              );
            })}
          </div>
        )}
      </AsyncView>
      <IncidentFormDialog open={dialog.open} prefill={dialog.prefill} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        onCreated={(i) => navigate(`/incidents/${i.id}`)} />
    </>
  );
}
