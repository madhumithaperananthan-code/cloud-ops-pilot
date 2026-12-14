import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView } from "@/components/common/States";
import { Pill } from "@/components/common/Pill";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import { api, errorMessage } from "@/services/api";
import { fmtDate } from "@/lib/format";

const ROLE_INFO = {
  admin: "Manage users and roles, reset demo, plus everything engineers can do",
  engineer: "Register services, compare configs, upload logs, manage incidents",
  reviewer: "Read-only access to every page",
};

export default function Users() {
  const { user: me } = useAuth();
  const { data, loading, error, reload } = useFetch("/users");
  const changeRole = async (u, role) => {
    try { await api.patch(`/users/${u.id}/role`, { role }); toast.success(`${u.name} is now ${role}`); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  return (
    <>
      <PageHeader index="admin" title="Users & Roles" description="Role-based access is enforced by the API; the interface mirrors it." />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {Object.entries(ROLE_INFO).map(([r, t]) => <div key={r} className="panel p-4"><Pill value={r} /><p className="mt-2 text-xs text-slate-400">{t}</p></div>)}
      </div>
      <Panel>
        <AsyncView data={data} loading={loading} error={error} onRetry={reload}>
          {({ users }) => (
            <table data-testid="users-table" className="w-full text-sm">
              <thead><tr className="eyebrow text-left">{["Name", "Email", "Joined", "Role"].map((h) => <th key={h} className="pb-2">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-800/80">
                {users.map((u) => (
                  <tr key={u.id} data-testid={`user-row-${u.email}`}>
                    <td className="py-2.5 text-slate-200">{u.name}</td>
                    <td className="font-mono text-xs text-slate-400">{u.email}</td>
                    <td className="text-xs text-slate-500">{fmtDate(u.createdAt)}</td>
                    <td>
                      <Select value={u.role} onValueChange={(r) => changeRole(u, r)} disabled={u.id === me.id}>
                        <SelectTrigger data-testid={`user-role-select-${u.email}`} className="h-8 w-36"><SelectValue /></SelectTrigger>
                        <SelectContent>{["admin", "engineer", "reviewer"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                      </Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AsyncView>
      </Panel>
    </>
  );
}
