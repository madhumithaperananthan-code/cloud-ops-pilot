import { useRef, useState } from "react";
import { Download, FileUp, FlaskConical, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { API_BASE, api, errorMessage } from "@/services/api";

const MAX_BYTES = 2 * 1024 * 1024;

export const LogUploader = ({ services, onUploaded }) => {
  const { canEdit } = useAuth();
  const input = useRef(null);
  const [serviceId, setServiceId] = useState("none");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");

  const send = async (file, svc = serviceId) => {
    setError("");
    if (!/\.(log|txt)$/i.test(file.name)) return setError("Only .log or .txt files are supported");
    if (file.size > MAX_BYTES) return setError("File is too large (max 2 MB)");
    const body = new FormData();
    body.append("file", file);
    if (svc !== "none") body.append("serviceId", svc);
    setBusy(true);
    try {
      const { data } = await api.post("/logs", body);
      toast.success(`${file.name}: ${data.log.groups.length} group(s) found`);
      onUploaded(data.log);
    } catch (err) {
      setError(errorMessage(err));
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  const loadSample = async () => {
    try {
      const { data } = await api.get("/demo/samples");
      const orders = services.find((s) => s.name === "orders-api");
      const svc = orders?.id || serviceId;
      setServiceId(svc);
      await send(new File([data.log.content], data.log.fileName, { type: "text/plain" }), svc);
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const onDrop = (e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f && canEdit) send(f); };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs text-slate-400">Service (optional)</Label>
        <Select value={serviceId} onValueChange={setServiceId}>
          <SelectTrigger data-testid="log-service-select" className="mt-1.5"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No service</SelectItem>
            {services.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <button type="button" data-testid="log-upload-dropzone" disabled={!canEdit || busy}
        onClick={() => input.current.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
        className={`flex w-full flex-col items-center gap-2 rounded border border-dashed px-4 py-8 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${drag ? "border-sky-400 bg-sky-500/5" : "border-slate-700 hover:border-slate-500"}`}>
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-sky-400" /> : <FileUp className="h-5 w-5 text-slate-400" />}
        <span className="text-slate-300">{canEdit ? "Drop a .log / .txt file or click to browse" : "Read-only: uploads disabled"}</span>
        <span className="font-mono text-[11px] text-slate-500">max 2 MB · timestamp level message</span>
      </button>
      <input ref={input} type="file" accept=".log,.txt" className="hidden" data-testid="log-file-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) send(f); }} />
      {error && <p data-testid="log-upload-error" className="text-xs text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={loadSample} disabled={!canEdit || busy} data-testid="log-load-sample-button"><FlaskConical className="mr-1 h-3.5 w-3.5" />Upload sample log</Button>
        <Button size="sm" variant="ghost" asChild><a href={`${API_BASE}/demo/samples/orders-api.log`} data-testid="download-sample-log"><Download className="mr-1 h-3.5 w-3.5" />orders-api.log</a></Button>
      </div>
    </div>
  );
};
