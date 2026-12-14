import { Link } from "react-router-dom";
import { AlertTriangle, FileCode2, Rocket, Server } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView } from "@/components/common/States";
import { Pill, StatusDot } from "@/components/common/Pill";
import { ActivityList } from "@/components/common/ActivityList";
import { useFetch } from "@/hooks/useFetch";
import { fmtDate, incidentLabel, timeAgo } from "@/lib/format";

const Kpi = ({ icon: Icon, label, value, sub, tone = "text-slate-50", testId, delay }) => (
  <div data-testid={testId} className="panel fade-up p-5" style={{ animationDelay: `${delay}ms` }}>
    <div className="flex items-center justify-between">
      <p className="eyebrow">{label}</p>
      <Icon className="h-4 w-4 text-slate-500" />
    </div>
    <p className={`mt-3 font-display text-4xl font-bold ${tone}`}>{value}</p>
    <p className="mt-1 text-xs text-slate-500">{sub}</p>
  </div>
);

const TrendChart = ({ data }) => (
  <div data-testid="error-trend-chart" className="h-64">
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data.map((d) => ({ ...d, day: d.date.slice(5) }))} margin={{ left: -20, right: 8, top: 8 }}>
        <CartesianGrid stroke="#1E293B" vertical={false} />
        <XAxis dataKey="day" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
        <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip contentStyle={{ background: "#0B0F17", border: "1px solid #334155", fontSize: 12 }} />
        <Area type="monotone" dataKey="errors" stroke="#F43F5E" fill="#F43F5E" fillOpacity={0.15} strokeWidth={2} />
        <Area type="monotone" dataKey="warnings" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.08} strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

const DashboardView = ({ d }) => (
  <>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi testId="kpi-total-services" icon={Server} label="Monitored services" value={d.services.total} delay={0}
        sub={`${d.services.healthy} healthy · ${d.services.unhealthy} unhealthy · ${d.services.potentiallyAffected} at risk`} />
      <Kpi testId="kpi-active-incidents" icon={AlertTriangle} label="Active incidents" value={d.incidents.active} delay={60}
        tone={d.incidents.active ? "text-rose-300" : "text-slate-50"} sub={`${d.incidents.critical} critical / high`} />
      <Kpi testId="kpi-config-drift" icon={FileCode2} label="Config changes detected" value={d.configChanges.differences} delay={120}
        tone={d.configChanges.highRisk ? "text-amber-300" : "text-slate-50"} sub={`${d.configChanges.comparisons} comparisons · ${d.configChanges.highRisk} high risk`} />
      <Kpi testId="kpi-deployments-count" icon={Rocket} label="Deployments (7d)" value={d.deployments.lastSevenDays} delay={180} sub="recorded releases" />
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-3">
      <Panel className="xl:col-span-2" eyebrow="last 7 days" title="Error trend" actions={
        <div className="flex gap-3 font-mono text-[11px] text-slate-400"><span className="text-rose-300">■ errors</span><span className="text-amber-300">■ warnings</span></div>
      }>
        <TrendChart data={d.errorTrend} />
      </Panel>
      <Panel eyebrow="needs attention" title="Service health" testId="dashboard-unhealthy-panel">
        {d.services.unhealthyList.length === 0 && <p className="text-sm text-emerald-300">All services are healthy.</p>}
        <ul className="space-y-2">
          {d.services.unhealthyList.map((s) => (
            <li key={s.id} className="flex items-center justify-between rounded border border-slate-800 px-3 py-2 text-sm">
              <span className="flex items-center gap-2"><StatusDot value={s.status} /> {s.name}</span><Pill value={s.status} />
            </li>
          ))}
        </ul>
        <p className="eyebrow mb-2 mt-6">Active incidents</p>
        {d.incidents.list.length === 0 && <p className="text-sm text-slate-500">No active incidents.</p>}
        <ul className="space-y-2">
          {d.incidents.list.map((i) => (
            <li key={i.id}>
              <Link to={`/incidents/${i.id}`} data-testid={`dashboard-incident-${i.number}`} className="block rounded border border-slate-800 px-3 py-2 text-sm transition-colors hover:border-slate-600">
                <span className="font-mono text-xs text-slate-500">{incidentLabel(i.number)}</span> <Pill value={i.severity} className="ml-1" />
                <p className="mt-1 truncate text-slate-200">{i.title}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-2">
      <Panel eyebrow="releases" title="Recent deployments" testId="recent-deployments">
        <ul className="divide-y divide-slate-800/80">
          {d.deployments.recent.map((dep) => (
            <li key={dep.id} className="flex items-center justify-between py-2.5 text-sm">
              <div><span className="text-slate-200">{dep.service?.name}</span> <span className="font-mono text-xs text-slate-500">{dep.version}</span></div>
              <div className="flex items-center gap-3"><span className="text-xs text-slate-500">{fmtDate(dep.deployedAt)}</span><Pill value={dep.status} /></div>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel eyebrow="audit" title="Recent activity" actions={<Link to="/activity" className="text-xs text-sky-300 hover:underline">View all</Link>}>
        <ActivityList items={d.activity} compact />
      </Panel>
    </div>
  </>
);

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch("/dashboard");
  return (
    <>
      <PageHeader index="01 / operations" title="Operations Dashboard" description={`Workspace overview · refreshed ${timeAgo(new Date())}`} />
      <AsyncView data={data} loading={loading} error={error} onRetry={reload}>{(d) => <DashboardView d={d} />}</AsyncView>
    </>
  );
}
