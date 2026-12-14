import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Bot, CheckCircle2, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { Pill } from "@/components/common/Pill";
import { AnalysisPanel } from "@/components/incidents/AnalysisPanel";
import { EvidencePanel } from "@/components/incidents/EvidencePanel";
import { Timeline } from "@/components/incidents/Timeline";
import { ResolveDialog } from "@/components/incidents/ResolveDialog";
import { ReportDialog } from "@/components/incidents/ReportDialog";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import { api, errorMessage } from "@/services/api";
import { fmtDate, incidentLabel } from "@/lib/format";

const Control = ({ label, value, onChange, items, disabled, testId }) => (
  <div>
    <p className="eyebrow mb-1">{label}</p>
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger data-testid={testId} className="h-8 w-44"><SelectValue /></SelectTrigger>
      <SelectContent>{items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  </div>
);

const Controls = ({ incident, onPatch }) => {
  const { canEdit } = useAuth();
  const users = useFetch("/users/assignable");
  const resolved = incident.status === "resolved";
  const statusItems = resolved ? [["resolved", "resolved"], ["investigating", "reopen → investigating"]] : [["open", "open"], ["investigating", "investigating"]];
  return (
    <div className="flex flex-wrap gap-4">
      <Control label="Status" value={incident.status} testId="incident-status-select" disabled={!canEdit} items={statusItems} onChange={(v) => v !== incident.status && onPatch({ status: v })} />
      <Control label="Severity" value={incident.severity} testId="incident-severity-control" disabled={!canEdit} items={["critical", "high", "medium", "low"].map((s) => [s, s])} onChange={(v) => onPatch({ severity: v })} />
      <Control label="Assignee" value={incident.assignee?.id || "none"} testId="incident-assignee-control" disabled={!canEdit}
        items={[["none", "Unassigned"], ...(users.data?.users || (incident.assignee ? [incident.assignee] : [])).map((u) => [u.id, u.name])]} onChange={(v) => onPatch({ assigneeId: v === "none" ? null : v })} />
    </div>
  );
};

const AiSummary = ({ incident, onDone }) => {
  const [busy, setBusy] = useState(false);
  const generate = async () => {
    setBusy(true);
    try { const { data } = await api.post(`/incidents/${incident.id}/ai-summary`); onDone(data.aiSummary); toast.success("AI summary generated"); }
    catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <Panel eyebrow="optional" title="AI summary" testId="ai-summary-panel" actions={
      <GuardedButton size="sm" variant="outline" onClick={generate} disabled={busy} data-testid="generate-ai-briefing-button">
        {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Bot className="mr-1 h-3.5 w-3.5" />}{incident.aiSummary?.text ? "Regenerate" : "Generate"}
      </GuardedButton>}>
      {incident.aiSummary?.text
        ? <><p data-testid="ai-summary-text" className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{incident.aiSummary.text.replace(/\*\*|`/g, "")}</p><p className="mt-2 font-mono text-[11px] text-slate-500">generated {fmtDate(incident.aiSummary.generatedAt)}</p></>
        : <p className="text-sm text-slate-500">Plain-language summary written by AI from the rule-based analysis. The analysis above works without it.</p>}
    </Panel>
  );
};

const Resolution = ({ r }) => (
  <Panel eyebrow="resolution" title="How it was fixed" testId="incident-resolution-panel">
    <p className="eyebrow">Root cause</p><p className="mb-3 mt-1 text-sm text-slate-200">{r.rootCause}</p>
    <p className="eyebrow">Fix</p><p className="mb-3 mt-1 text-sm text-slate-200">{r.fix}</p>
    {r.preventiveActions?.length > 0 && <><p className="eyebrow">Preventive actions</p><ul className="mt-1 list-inside list-disc text-sm text-slate-300">{r.preventiveActions.map((p) => <li key={p}>{p}</li>)}</ul></>}
    <p className="mt-3 font-mono text-[11px] text-slate-500">resolved by {r.resolvedByName} · {fmtDate(r.resolvedAt)}</p>
  </Panel>
);

export default function IncidentDetail() {
  const { id } = useParams();
  const { data, loading, error, reload, setData } = useFetch(`/incidents/${id}`);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [report, setReport] = useState(null);

  const patch = async (body) => {
    try { setData((await api.patch(`/incidents/${id}`, body)).data); toast.success("Incident updated"); } catch (err) { toast.error(errorMessage(err)); }
  };
  const openReport = async () => {
    try { setReport((await api.get(`/incidents/${id}/report`)).data); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <AsyncView data={data} loading={loading} error={error} onRetry={reload}>
      {({ incident, analysis }) => (
        <>
          <Link to="/incidents" className="mb-4 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"><ArrowLeft className="h-3 w-3" />All incidents</Link>
          <PageHeader index={`${incidentLabel(incident.number)} · opened ${fmtDate(incident.createdAt)} by ${incident.reporter?.name || "—"}`} title={incident.title}
            description={incident.description || `Service: ${incident.service?.name || "none"}`}
            actions={<>
              <Pill value={incident.status} testId="incident-status-pill" dot />
              <Button size="sm" variant="outline" onClick={openReport} data-testid="incident-report-button"><FileText className="mr-1 h-3.5 w-3.5" />Report</Button>
              {incident.status !== "resolved" && <GuardedButton size="sm" onClick={() => setResolveOpen(true)} data-testid="incident-resolve-button"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Resolve</GuardedButton>}
            </>} />
          <div className="panel mb-6 p-4"><Controls incident={incident} onPatch={patch} /></div>
          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <div className="space-y-6">
              {incident.resolution?.resolvedAt && <Resolution r={incident.resolution} />}
              <AnalysisPanel analysis={analysis} />
              <EvidencePanel incident={incident} />
              <AiSummary incident={incident} onDone={() => reload()} />
            </div>
            <Timeline incidentId={incident.id} timeline={incident.timeline} onChange={(timeline) => setData({ analysis, incident: { ...incident, timeline } })} />
          </div>
          <ResolveDialog open={resolveOpen} onOpenChange={setResolveOpen} incidentId={incident.id} suggestion={analysis.likelyCauses[0]?.cause} onResolved={setData} />
          <ReportDialog report={report} onClose={() => setReport(null)} />
        </>
      )}
    </AsyncView>
  );
}
