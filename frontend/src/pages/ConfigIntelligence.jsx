import { useState } from "react";
import { Download, FlaskConical, GitCompare, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { EmptyState, FieldError } from "@/components/common/States";
import { GuardedButton } from "@/components/common/GuardedButton";
import { Pill } from "@/components/common/Pill";
import { ConfigEditor } from "@/components/config/ConfigEditor";
import { DiffResult } from "@/components/config/DiffResult";
import { useFetch } from "@/hooks/useFetch";
import { API_BASE, api, errorMessage, fieldErrors } from "@/services/api";
import { timeAgo } from "@/lib/format";

const EMPTY = { name: "", serviceId: "none", format: "auto", expected: "", actual: "" };

const History = ({ items, activeId, onOpen, onDelete }) => (
  items.length === 0 ? <EmptyState title="No comparisons yet" /> : (
    <ul data-testid="config-history" className="space-y-2">
      {items.map((c) => (
        <li key={c.id} className={`flex items-center justify-between rounded border px-3 py-2 text-sm transition-colors ${c.id === activeId ? "border-sky-500/50 bg-sky-500/5" : "border-slate-800 hover:border-slate-600"}`}>
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(c.id)} data-testid={`config-history-item-${c.id}`}>
            <p className="truncate text-slate-200">{c.name}</p>
            <p className="font-mono text-[11px] text-slate-500">{c.differences.length} changes · {timeAgo(c.createdAt)}</p>
          </button>
          <Pill value={c.riskLevel} label={`${c.riskScore}`} />
          <GuardedButton size="icon" variant="ghost" className="ml-1 h-7 w-7" onClick={() => onDelete(c)} data-testid={`config-delete-${c.id}`}><Trash2 className="h-3.5 w-3.5" /></GuardedButton>
        </li>
      ))}
    </ul>
  )
);

export default function ConfigIntelligence() {
  const services = useFetch("/services");
  const history = useFetch("/configs");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));

  const loadSample = async () => {
    try {
      const { data } = await api.get("/demo/samples");
      const orders = services.data?.services.find((s) => s.name === "orders-api");
      setForm({ ...EMPTY, ...data.config, format: "json", serviceId: orders?.id || "none" });
      toast.success("Sample orders-api configs loaded");
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const { data } = await api.post("/configs/compare", { ...form, serviceId: form.serviceId === "none" ? null : form.serviceId });
      setResult(data.comparison);
      history.reload();
      toast.success(`${data.comparison.differences.length} difference(s) found`);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  const open = async (id) => {
    try { setResult((await api.get(`/configs/${id}`)).data.comparison); } catch (err) { toast.error(errorMessage(err)); }
  };
  const remove = async (c) => {
    if (!window.confirm(`Delete comparison "${c.name}"?`)) return;
    try { await api.delete(`/configs/${c.id}`); if (result?.id === c.id) setResult(null); history.reload(); toast.success("Comparison deleted"); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader index="03 / configuration" title="Configuration Intelligence"
        description="Compare the expected configuration with what is actually deployed. Supports JSON, YAML and .env."
        actions={<>
          <Button variant="outline" size="sm" onClick={loadSample} data-testid="config-load-sample-button"><FlaskConical className="mr-1 h-3.5 w-3.5" />Load sample</Button>
          <Button variant="ghost" size="sm" asChild><a href={`${API_BASE}/demo/samples/expected-config.json`} data-testid="download-sample-expected"><Download className="mr-1 h-3.5 w-3.5" />expected.json</a></Button>
          <Button variant="ghost" size="sm" asChild><a href={`${API_BASE}/demo/samples/actual-config.json`} data-testid="download-sample-actual"><Download className="mr-1 h-3.5 w-3.5" />actual.json</a></Button>
        </>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Panel eyebrow="input" title="New comparison">
            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label className="text-xs text-slate-400">Comparison name</Label>
                  <Input data-testid="config-name-input" className="mt-1.5" value={form.name} onChange={set("name")} placeholder="orders-api prod vs baseline" />
                  <FieldError message={errors.name} testId="config-name-error" />
                </div>
                <div>
                  <Label className="text-xs text-slate-400">Service</Label>
                  <Select value={form.serviceId} onValueChange={set("serviceId")}>
                    <SelectTrigger data-testid="config-service-select" className="mt-1.5"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No service</SelectItem>
                      {(services.data?.services || []).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-400">Format</Label>
                  <Select value={form.format} onValueChange={set("format")}>
                    <SelectTrigger data-testid="config-format-select" className="mt-1.5"><SelectValue /></SelectTrigger>
                    <SelectContent>{["auto", "json", "yaml", "env"].map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <ConfigEditor side="expected" label="Expected (baseline)" value={form.expected} onChange={set("expected")} error={errors.expected} />
                <ConfigEditor side="actual" label="Actual (deployed)" value={form.actual} onChange={set("actual")} error={errors.actual} />
              </div>
              <GuardedButton type="submit" disabled={busy} data-testid="config-compare-button"><GitCompare className="mr-1 h-4 w-4" />{busy ? "Comparing…" : "Compare configurations"}</GuardedButton>
            </form>
          </Panel>
          {result && <Panel eyebrow="result" title="Detected differences"><DiffResult comparison={result} /></Panel>}
        </div>
        <Panel eyebrow="history" title="Saved comparisons" className="self-start">
          <History items={history.data?.comparisons || []} activeId={result?.id} onOpen={open} onDelete={remove} />
        </Panel>
      </div>
    </>
  );
}
