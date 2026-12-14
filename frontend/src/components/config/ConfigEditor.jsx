import { useRef } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/common/States";

const MAX_BYTES = 200 * 1024;

// Textarea + "load from file" for one side of a config comparison.
export const ConfigEditor = ({ side, label, value, onChange, error }) => {
  const input = useRef(null);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) return toast.error("Config files must be under 200 KB");
    onChange(await file.text());
    toast.success(`Loaded ${file.name}`);
  };
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label className="text-xs text-slate-400">{label}</Label>
        <button type="button" data-testid={`config-${side}-file-button`} onClick={() => input.current.click()} className="flex items-center gap-1 text-xs text-sky-300 hover:underline">
          <Upload className="h-3 w-3" /> Upload file
        </button>
        <input ref={input} type="file" accept=".json,.yaml,.yml,.env,.txt,.conf" className="hidden" data-testid={`config-${side}-file-input`} onChange={onFile} />
      </div>
      <Textarea data-testid={`config-${side}-input`} value={value} onChange={(e) => onChange(e.target.value)} rows={14}
        spellCheck={false} placeholder={'{\n  "database": { "port": 5432 }\n}'}
        className="mt-1.5 resize-y bg-slate-950/60 font-mono text-xs leading-5" />
      <FieldError message={error} testId={`config-${side}-error`} />
    </div>
  );
};
