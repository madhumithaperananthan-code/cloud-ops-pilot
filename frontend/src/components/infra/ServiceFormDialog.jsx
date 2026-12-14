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
import { api, errorMessage, fieldErrors } from "@/services/api";

const EMPTY = { name: "", environment: "production", owner: "", version: "", tier: "tier-2", status: "healthy", description: "", dependencies: [], usedBy: [] };

const SelectField = ({ label, value, onChange, options, testId }) => (
  <div>
    <Label className="text-xs text-slate-400">{label}</Label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger data-testid={testId} className="mt-1.5"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  </div>
);

export const ServiceFormDialog = ({ open, onOpenChange, services, initial, onSaved }) => {
  const editing = Boolean(initial);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(initial ? { ...EMPTY, ...initial, dependencies: initial.dependencies.map((d) => d.id), usedBy: [] } : EMPTY);
  }, [open, initial]);

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const others = services.filter((s) => s.id !== initial?.id).map((s) => ({ value: s.id, label: s.name, hint: `${s.environment} · ${s.status}`, testKey: s.name }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    const { name, environment, owner, version, tier, status, description, dependencies, usedBy } = form;
    const body = { name, environment, owner, version, tier, status, description, dependencies };
    try {
      const { data } = editing ? await api.patch(`/services/${initial.id}`, body) : await api.post("/services", { ...body, usedBy });
      toast.success(editing ? `Service ${data.service.name} updated` : `Service ${data.service.name} registered`);
      onOpenChange(false);
      onSaved(data.service);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const text = (k, label, props = {}) => (
    <div>
      <Label htmlFor={`svc-${k}`} className="text-xs text-slate-400">{label}</Label>
      <Input id={`svc-${k}`} data-testid={`service-${k}-input`} className="mt-1.5" value={form[k]} onChange={set(k)} {...props} />
      <FieldError message={errors[k]} testId={`service-${k}-error`} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="service-form-dialog">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${initial.name}` : "Register service"}</DialogTitle>
          <DialogDescription>Services and their "depends on" links build the infrastructure graph.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {text("name", "Name", { placeholder: "orders-api" })}
          {text("owner", "Owner team", { placeholder: "commerce" })}
          {text("version", "Version", { placeholder: "2.4.1" })}
          <SelectField label="Environment" value={form.environment} onChange={set("environment")} options={["production", "staging", "development"]} testId="service-environment-select" />
          <SelectField label="Tier" value={form.tier} onChange={set("tier")} options={["tier-1", "tier-2", "tier-3"]} testId="service-tier-select" />
          <SelectField label="Status" value={form.status} onChange={set("status")} options={["healthy", "degraded", "down"]} testId="service-status-select" />
          <div className="sm:col-span-2">
            <Label className="text-xs text-slate-400">Description</Label>
            <Textarea data-testid="service-description-input" className="mt-1.5" rows={2} value={form.description} onChange={set("description")} />
          </div>
          <div>
            <Label className="text-xs text-slate-400">Depends on</Label>
            <div className="mt-1.5"><CheckList testId="service-dependencies" options={others} value={form.dependencies} onChange={set("dependencies")} empty="No other services yet" /></div>
            <FieldError message={errors.dependencies} testId="service-dependencies-error" />
          </div>
          {!editing && (
            <div>
              <Label className="text-xs text-slate-400">Used by (optional)</Label>
              <div className="mt-1.5"><CheckList testId="service-usedby" options={others} value={form.usedBy} onChange={set("usedBy")} empty="No other services yet" /></div>
              <FieldError message={errors.usedBy} testId="service-usedby-error" />
            </div>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy} data-testid="service-form-submit">{busy ? "Saving…" : editing ? "Save changes" : "Register service"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
