import { Pill } from "@/components/common/Pill";
import { EmptyState } from "@/components/common/States";
import { timeAgo } from "@/lib/format";

export const ActivityList = ({ items, compact = false }) => {
  if (!items.length) return <EmptyState title="No activity yet" />;
  return (
    <ol data-testid="activity-list" className="relative space-y-3 border-l border-slate-800 pl-4">
      {items.map((a) => (
        <li key={a.id} className="relative text-sm">
          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full border border-slate-600 bg-slate-900" />
          <p className="text-slate-300">{a.message}</p>
          <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-500">
            {timeAgo(a.createdAt)} {!compact && <><span>·</span><span>{a.action}</span></>} <Pill value={a.actorRole} className="scale-90" />
          </p>
        </li>
      ))}
    </ol>
  );
};
