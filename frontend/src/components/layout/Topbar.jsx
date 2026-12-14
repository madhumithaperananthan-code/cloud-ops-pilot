import { useState } from "react";
import { useNavigate, NavLink } from "react-router-dom";
import { Eye, History, LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { api, errorMessage } from "@/services/api";
import { Pill } from "@/components/common/Pill";
import { NAV } from "./Sidebar";

const ResetDemo = () => {
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    try {
      await api.post("/demo/reset");
      toast.success("Demo workspace reset");
      setTimeout(() => window.location.assign("/dashboard"), 400);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" data-testid="demo-reset-button"><RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset demo</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset the demo workspace?</AlertDialogTitle>
          <AlertDialogDescription>All services, comparisons, logs, incidents and activity are replaced with fresh sample data. User accounts are kept.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="demo-reset-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction data-testid="demo-reset-confirm" onClick={reset} disabled={busy}>Reset</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const Topbar = () => {
  const { user, logout, isAdmin, canEdit } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0F17]/85 backdrop-blur-xl">
      <div className="flex items-center gap-3 px-5 py-3 md:px-10">
        <nav className="flex gap-1 overflow-x-auto md:hidden">
          {[...NAV, { to: "/activity", label: "Activity", icon: History }].map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} title={label} className={({ isActive }) => `flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] ${isActive ? "bg-sky-500/10 text-sky-200" : "text-slate-400"}`}>
              <Icon className="h-3.5 w-3.5" />{label.split(" ")[0]}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 font-mono text-xs text-slate-500 md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> workspace online
        </div>
        <div className="ml-auto flex items-center gap-3">
          {!canEdit && (
            <span data-testid="readonly-banner" className="hidden items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200 sm:flex">
              <Eye className="h-3.5 w-3.5" /> Read-only access
            </span>
          )}
          {isAdmin && <ResetDemo />}
          <div className="text-right">
            <p data-testid="current-user-name" className="text-sm text-slate-200">{user?.name}</p>
            <Pill value={user?.role} testId="current-user-role" />
          </div>
          <Button size="icon" variant="ghost" data-testid="logout-button" title="Sign out" onClick={() => { logout(); navigate("/login"); }}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
};
