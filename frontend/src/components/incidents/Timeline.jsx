import { useState } from "react";
import { Bot, CheckCircle2, GitCommitHorizontal, MessageSquare, Pencil, PlusCircle, UserCheck, Link2, Flag } from "lucide-react";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/common/PageHeader";
import { GuardedButton } from "@/components/common/GuardedButton";
import { api, errorMessage } from "@/services/api";
import { fmtDate } from "@/lib/format";

const ICONS = { created: PlusCircle, status: GitCommitHorizontal, assignment: UserCheck, severity: Flag, note: MessageSquare, link: Link2, resolution: CheckCircle2, ai: Bot, update: Pencil };

export const Timeline = ({ incidentId, timeline, onChange }) => {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(`/incidents/${incidentId}/notes`, { message: note });
      setNote("");
      onChange(data.timeline);
      toast.success("Note added");
    } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <Panel eyebrow="investigation" title="Timeline" testId="incident-timeline">
      <form onSubmit={add} className="mb-5 space-y-2">
        <Textarea data-testid="incident-note-input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Record a finding, action or decision…" />
        <GuardedButton size="sm" type="submit" disabled={busy || note.trim().length < 2} data-testid="incident-note-submit">Add note</GuardedButton>
      </form>
      <ol className="relative space-y-4 border-l border-slate-800 pl-5">
        {[...timeline].reverse().map((t, i) => {
          const Icon = ICONS[t.type] || MessageSquare;
          return (
            <li key={`${t.at}-${i}`} data-testid="timeline-entry" className="relative text-sm">
              <span className="absolute -left-[29px] top-0 grid h-4 w-4 place-items-center rounded-full bg-[#131C2E]"><Icon className={`h-3.5 w-3.5 ${t.type === "resolution" ? "text-emerald-400" : "text-slate-400"}`} /></span>
              <p className="text-slate-200">{t.message}</p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">{fmtDate(t.at)} · {t.actorName}</p>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
};
