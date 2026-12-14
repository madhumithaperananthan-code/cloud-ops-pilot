import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckList } from "@/components/common/CheckList";
import { FieldError } from "@/components/common/States";
import { useFetch } from "@/hooks/useFetch";
import { api, errorMessage, fieldErrors } from "@/services/api";

const EMPTY = { title: "", description: "", severity: "high", serviceId: "none", assigneeId: "none", linkedConfigIds: [], linkedGroupKeys: [] };
const groupKey = (logId, fp) => `${logId}::${fp}`;

const Pick = ({ label, value, onChange, items, testId }) => (
  <div>
    <Label className="text-xs text-slate-400">{label}</Label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger data-testid={testId} className="mt-1.5"><SelectValue /></SelectTrigger>
      <SelectContent>{items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  </div>
);

export const IncidentFormDialog = ({ open, onOpenChange, prefill, onCreated }) => {
  const services = useFetch(open ? "/services" : null);
  const users = useFetch(open ? "/users/assignable" : null);
  const configs = useFetch(open ? "/configs" : null);
  const logs = useFetch(open ? "/logs" : null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm({
      ...EMPTY, title: prefill?.title || "", serviceId: prefill?.serviceId || "none",
      linkedConfigIds: prefill?.linkedConfigIds || [],
      linkedGroupKeys: (prefill?.linkedLogGroups || []).map((g) => groupKey(g.logUploadId, g.fingerprint)),
    });
  }, [open, prefill]);

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const configOptions = (configs.data?.comparisons || []).map((c) => ({ value: c.id, label: c.name, hint: `risk ${c.riskScore} · ${c.differences.length} changes`, testKey: c.id }));
  const groupOptions = (logs.data?.logs || []).flatMap((l) => l.groups.filter((g) => ["FATAL", "ERROR", "WARN"].includes(g.level))
    .map((g, i) => ({ value: groupKey(l.id, g.fingerprint), label: `[${g.level}] ${g.signature}`, hint: `${l.fileName} · ${g.count}×`, testKey: `${l.fileName}-${i}` })));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = {
      title: form.title, description: form.description, severity: form.severity,
      serviceId: form.serviceId === "none" ? null : form.serviceId,
      assigneeId: form.assigneeId === "none" ? null : form.assigneeId,
      linkedConfigIds: form.linkedConfigIds,
      linkedLogGroups: form.linkedGroupKeys.map((k) => { const [logUploadId, fingerprint] = k.split("::"); return { logUploadId, fingerprint }; }),
    };
    try {
      const { data } = await api.post("/incidents", body);
      toast.success("Incident created");
      onOpenChange(false);
      onCreated(data.incident);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="incident-form-dialog" className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create incident</DialogTitle>
          <DialogDescription>Link the configuration changes and error groups you found. OpsPilot connects them into one investigation.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="text-xs text-slate-400">Title</Label>
            <Input data-testid="incident-title-input" className="mt-1.5" value={form.title} onChange={set("title")} placeholder="orders-api cannot reach database" />
            <FieldError message={errors.title} testId="incident-title-error" />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs text-slate-400">Description</Label>
            <Textarea data-testid="incident-description-input" rows={2} className="mt-1.5" value={form.description} onChange={set("description")} />
          </div>
          <Pick label="Severity" value={form.severity} onChange={set("severity")} testId="incident-severity-select" items={["critical", "high", "medium", "low"].map((s) => [s, s])} />
          <Pick label="Service" value={form.serviceId} onChange={set("serviceId")} testId="incident-service-select" items={[["none", "No service"], ...(services.data?.services || []).map((s) => [s.id, s.name])]} />
          <Pick label="Assign engineer" value={form.assigneeId} onChange={set("assigneeId")} testId="incident-assignee-select" items={[["none", "Unassigned"], ...(users.data?.users || []).map((u) => [u.id, `${u.name} (${u.role})`])]} />
          <div />
          <div>
            <Label className="text-xs text-slate-400">Link config comparisons</Label>
            <div className="mt-1.5"><CheckList testId="incident-link-configs" options={configOptions} value={form.linkedConfigIds} onChange={set("linkedConfigIds")} empty="No comparisons yet" /></div>
          </div>
          <div>
            <Label className="text-xs text-slate-400">Link error groups</Label>
            <div className="mt-1.5"><CheckList testId="incident-link-groups" options={groupOptions} value={form.linkedGroupKeys} onChange={set("linkedGroupKeys")} empty="No uploaded logs yet" /></div>
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy} data-testid="incident-form-submit">{busy ? "Creating…" : "Create incident"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
