import { NavLink } from "react-router-dom";
import { Activity, AlertTriangle, FileCode2, FileTerminal, LayoutDashboard, Lightbulb, Network, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", n: "01", label: "Operations", icon: LayoutDashboard, id: "dashboard" },
  { to: "/infrastructure", n: "02", label: "Infrastructure", icon: Network, id: "infra" },
  { to: "/config", n: "03", label: "Config Intelligence", icon: FileCode2, id: "config" },
  { to: "/logs", n: "04", label: "Log Intelligence", icon: FileTerminal, id: "logs" },
  { to: "/incidents", n: "05", label: "Incident Center", icon: AlertTriangle, id: "incidents" },
  { to: "/recommendations", n: "06", label: "Intelligence", icon: Lightbulb, id: "recommendations" },
];

const Item = ({ to, n, label, icon: Icon, id }) => (
  <NavLink
    to={to}
    data-testid={`nav-${id}-link`}
    className={({ isActive }) => cn(
      "group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors duration-150",
      isActive ? "bg-sky-500/10 text-sky-200" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
    )}
  >
    {n ? <span className="w-5 font-mono text-[10px] text-slate-600 group-hover:text-slate-400">{n}</span> : <span className="w-5" />}
    <Icon className="h-4 w-4 shrink-0" />
    <span className="truncate">{label}</span>
  </NavLink>
);

export const Sidebar = () => {
  const { isAdmin } = useAuth();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-800/80 bg-[#0D121D] md:flex">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="grid h-8 w-8 place-items-center rounded-md border border-sky-500/40 bg-sky-500/10">
          <Activity className="h-4 w-4 text-sky-300" />
        </div>
        <div>
          <p className="font-display text-lg font-extrabold leading-none text-slate-50">OpsPilot</p>
          <p className="mt-1 font-mono text-[10px] text-slate-500">detect · understand · resolve</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map((item) => <Item key={item.to} {...item} />)}
        <div className="my-4 border-t border-slate-800/80" />
        <Item to="/activity" label="Activity History" icon={Activity} id="activity" />
        {isAdmin && <Item to="/admin/users" label="Users & Roles" icon={Users} id="users" />}
      </nav>
      <p className="px-5 py-4 font-mono text-[10px] leading-relaxed text-slate-600">Simulated workspace — data is uploaded or entered manually.</p>
    </aside>
  );
};

export { NAV };
