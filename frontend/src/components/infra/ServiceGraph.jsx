import { useMemo } from "react";
import { cn } from "@/lib/utils";

const W = 190, H = 56, GX = 96, GY = 26, PAD = 24;
const STROKE = { healthy: "#059669", degraded: "#D97706", down: "#E11D48" };

// Columns by dependency depth: callers on the left, foundational services (databases) on the right.
function layout(services) {
  const byId = new Map(services.map((s) => [s.id, s]));
  const memo = new Map();
  const depth = (id, stack = new Set()) => {
    if (memo.has(id)) return memo.get(id);
    if (stack.has(id)) return 0;
    stack.add(id);
    const deps = byId.get(id).dependencies.filter((d) => byId.has(d.id));
    const value = deps.length ? 1 + Math.max(...deps.map((d) => depth(d.id, stack))) : 0;
    stack.delete(id);
    memo.set(id, value);
    return value;
  };
  services.forEach((s) => depth(s.id));
  const max = Math.max(0, ...memo.values());
  const cols = {};
  services.forEach((s) => { const c = max - memo.get(s.id); (cols[c] = cols[c] || []).push(s); });
  const pos = {};
  Object.entries(cols).forEach(([c, list]) => list.forEach((s, i) => { pos[s.id] = { x: PAD + Number(c) * (W + GX), y: PAD + i * (H + GY) }; }));
  const rows = Math.max(1, ...Object.values(cols).map((l) => l.length));
  return { pos, width: PAD * 2 + (max + 1) * W + max * GX, height: PAD * 2 + rows * H + (rows - 1) * GY };
}

// Everything that (transitively) depends on rootId.
export function downstreamOf(services, rootId) {
  const out = new Set();
  const queue = [rootId];
  while (queue.length) {
    const id = queue.shift();
    services.filter((s) => s.dependencies.some((d) => d.id === id)).forEach((s) => { if (!out.has(s.id)) { out.add(s.id); queue.push(s.id); } });
  }
  return out;
}

const Node = ({ s, p, selected, inRadius, onSelect }) => {
  const affected = s.impact.potentiallyAffected && s.status === "healthy";
  return (
    <g data-testid={`graph-node-${s.name}`} transform={`translate(${p.x},${p.y})`} onClick={() => onSelect(s.id)} className="cursor-pointer">
      <rect width={W} height={H} rx={6} fill={selected ? "#1E2B42" : "#182337"}
        stroke={inRadius ? "#38BDF8" : affected ? "#F59E0B" : STROKE[s.status]} strokeWidth={selected || inRadius ? 2 : 1.25}
        strokeDasharray={affected && !inRadius ? "5 3" : undefined} />
      <circle cx={14} cy={18} r={4} fill={STROKE[s.status]} className={cn(s.status === "down" && "animate-pulse")} />
      <text x={26} y={22} fill="#F1F5F9" fontSize={13} fontFamily="IBM Plex Sans">{s.name}</text>
      <text x={14} y={42} fill={affected ? "#FBBF24" : "#64748B"} fontSize={10.5} fontFamily="IBM Plex Mono">
        {affected ? "⚠ potentially affected" : `${s.status} · ${s.version}`.slice(0, 26)}
      </text>
    </g>
  );
};

export const ServiceGraph = ({ services, selectedId, onSelect, showRadius }) => {
  const { pos, width, height } = useMemo(() => layout(services), [services]);
  const radius = useMemo(() => (selectedId && showRadius ? downstreamOf(services, selectedId) : new Set()), [services, selectedId, showRadius]);
  return (
    <div data-testid="service-graph-canvas" className="grid-bg scroll-thin overflow-auto rounded border border-slate-800 bg-[#0B0F17]">
      <svg width={width} height={height} className="block">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#475569" /></marker>
          <marker id="arrow-bad" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#F43F5E" /></marker>
        </defs>
        {services.flatMap((s) => s.dependencies.filter((d) => pos[d.id]).map((d) => {
          const a = pos[s.id], b = pos[d.id];
          const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x - 2, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
          const bad = d.status !== "healthy";
          return <path key={`${s.id}-${d.id}`} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none"
            stroke={bad ? "#F43F5E" : "#334155"} strokeWidth={1.5} strokeDasharray={bad ? "4 3" : undefined} markerEnd={`url(#${bad ? "arrow-bad" : "arrow"})`} />;
        }))}
        {services.map((s) => <Node key={s.id} s={s} p={pos[s.id]} selected={s.id === selectedId} inRadius={radius.has(s.id)} onSelect={onSelect} />)}
      </svg>
    </div>
  );
};
