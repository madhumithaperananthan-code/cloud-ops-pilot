import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/common/States";
import { api, errorMessage, fieldErrors } from "@/services/api";

export const ResolveDialog = ({ open, onOpenChange, incidentId, suggestion, onResolved }) => {
  const [form, setForm] = useState({ rootCause: "", fix: "", preventive: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const preventiveActions = form.preventive.split("\n").map((s) => s.trim()).filter(Boolean);
      const { data } = await api.post(`/incidents/${incidentId}/resolve`, { rootCause: form.rootCause, fix: form.fix, preventiveActions });
      toast.success("Incident resolved");
      onOpenChange(false);
      onResolved(data);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  const field = (k, label, placeholder) => (
    <div>
      <Label className="text-xs text-slate-400">{label}</Label>
      <Textarea data-testid={`resolve-${k}-input`} rows={3} className="mt-1.5" value={form[k]} onChange={set(k)} placeholder={placeholder} />
      <FieldError message={errors[k === "preventive" ? "preventiveActions" : k]} testId={`resolve-${k}-error`} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="resolve-dialog" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Resolve incident</DialogTitle>
          <DialogDescription>Document what caused it and how it was fixed — this becomes the post-incident report.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          {field("rootCause", "Root cause", suggestion || "What actually caused the incident?")}
          {field("fix", "Fix applied", "e.g. Restored database.port to 5432 and redeployed orders-api")}
          {field("preventive", "Preventive actions (one per line, optional)", "Add config drift check to CI")}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy} data-testid="resolve-submit">{busy ? "Resolving…" : "Mark resolved"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
