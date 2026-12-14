import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView, EmptyState, LoadingState } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { LogUploader } from "@/components/logs/LogUploader";
import { LogEntries, LogGroups, SeverityFilter } from "@/components/logs/LogGroups";
import { useFetch } from "@/hooks/useFetch";
import { api, errorMessage } from "@/services/api";
import { timeAgo } from "@/lib/format";

const Stat = ({ label, value, tone = "text-slate-100" }) => (
  <div className="rounded border border-slate-800 px-3 py-2"><p className="eyebrow">{label}</p><p className={`mt-0.5 font-display text-2xl font-bold ${tone}`}>{value}</p></div>
);

const LogDetail = ({ id, onDeleted }) => {
  const { data, loading, error, reload } = useFetch(`/logs/${id}`);
  const [levels, setLevels] = useState(["FATAL", "ERROR", "WARN"]);
  const remove = async () => {
    if (!window.confirm("Delete this log upload?")) return;
    try { await api.delete(`/logs/${id}`); toast.success("Log deleted"); onDeleted(); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <AsyncView data={data?.log?.id === id ? data : null} loading={loading} error={error} onRetry={reload}>
      {({ log }) => (
        <Panel eyebrow={log.service?.name || "no service"} title={log.fileName} testId="log-detail-panel"
          actions={<GuardedButton size="sm" variant="ghost" onClick={remove} data-testid="log-delete-button"><Trash2 className="h-3.5 w-3.5" /></GuardedButton>}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Lines" value={log.totalLines} />
            <Stat label="Parsed" value={log.parsedCount} />
            <Stat label="Unparsed" value={log.unparsedCount} tone="text-slate-400" />
            <Stat label="Errors" value={(log.levelCounts.ERROR || 0) + (log.levelCounts.FATAL || 0)} tone="text-rose-300" />
            <Stat label="Groups" value={log.groups.length} tone="text-sky-300" />
          </div>
          <Tabs defaultValue="groups" className="mt-6">
            <TabsList><TabsTrigger value="groups" data-testid="log-tab-groups">Grouped errors</TabsTrigger><TabsTrigger value="raw" data-testid="log-tab-raw">Parsed lines</TabsTrigger></TabsList>
            <TabsContent value="groups" className="mt-4 space-y-4">
              <SeverityFilter counts={log.levelCounts} value={levels} onChange={setLevels} />
              <LogGroups log={log} levels={levels} />
            </TabsContent>
            <TabsContent value="raw" className="mt-4"><LogEntries entries={log.entries} /></TabsContent>
          </Tabs>
        </Panel>
      )}
    </AsyncView>
  );
};

export default function LogIntelligence() {
  const services = useFetch("/services");
  const logs = useFetch("/logs");
  const [selected, setSelected] = useState(null);
  const loaded = logs.data?.logs;
  const items = loaded || [];
  useEffect(() => { if (!selected && loaded?.length) setSelected(loaded[0].id); }, [loaded, selected]);

  return (
    <>
      <PageHeader index="04 / logs" title="Log Intelligence" description="Upload server logs. Entries are parsed, similar errors are grouped by fingerprint and each group gets a suggested cause." />
      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Panel eyebrow="ingest" title="Upload log file"><LogUploader services={services.data?.services || []} onUploaded={(l) => { logs.reload(); setSelected(l.id); }} /></Panel>
          <Panel eyebrow="history" title="Uploaded logs">
            {!loaded ? <LoadingState /> : items.length === 0 ? <EmptyState title="No logs uploaded" /> : (
              <ul data-testid="log-upload-list" className="space-y-2">
                {items.map((l) => (
                  <li key={l.id}>
                    <button type="button" onClick={() => setSelected(l.id)} data-testid={`log-upload-item-${l.fileName}`}
                      className={`w-full rounded border px-3 py-2 text-left text-sm transition-colors ${l.id === selected ? "border-sky-500/50 bg-sky-500/5" : "border-slate-800 hover:border-slate-600"}`}>
                      <p className="truncate text-slate-200">{l.fileName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{l.totalLines} lines · {l.groups.length} groups · {timeAgo(l.createdAt)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div>{!loaded ? null : selected ? <LogDetail key={selected} id={selected} onDeleted={() => { setSelected(null); logs.reload(); }} /> : <EmptyState title="Select or upload a log" hint="Try the sample log to see grouping in action." />}</div>
      </div>
    </>
  );
}
