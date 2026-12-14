import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FieldError } from "@/components/common/States";
import { useAuth } from "@/hooks/useAuth";
import { errorMessage, fieldErrors } from "@/services/api";

const DEMO = [
  { role: "Engineer", email: "engineer@opspilot.dev", password: "Engineer@12345" },
  { role: "Reviewer", email: "reviewer@opspilot.dev", password: "Reviewer@12345" },
  { role: "Admin", email: "admin@opspilot.dev", password: "Admin@12345" },
];

const STORY = ["Config drift detected", "Errors grouped", "Impact mapped", "Incident opened", "Root cause suggested", "Resolution documented"];

const Field = ({ id, label, error, ...props }) => (
  <div>
    <Label htmlFor={id} className="text-xs text-slate-400">{label}</Label>
    <Input id={id} data-testid={`login-${id}-input`} className="mt-1.5 bg-slate-950/60" {...props} />
    <FieldError message={error} testId={`login-${id}-error`} />
  </div>
);

export default function Login() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || "/dashboard"} replace />;
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setFormError("");
    try {
      const u = mode === "login" ? await login({ email: form.email, password: form.password }) : await register(form);
      toast.success(`Welcome, ${u.name}`);
      navigate("/dashboard");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#0B0F17] lg:grid-cols-[1.1fr_1fr]">
      <section className="grid-bg relative hidden flex-col justify-between border-r border-slate-800/80 p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-md border border-sky-500/40 bg-sky-500/10"><Activity className="h-4 w-4 text-sky-300" /></div>
          <span className="font-display text-xl font-extrabold text-slate-50">OpsPilot</span>
        </div>
        <div className="max-w-lg fade-up">
          <p className="eyebrow mb-4 font-mono text-sky-400/80">Cloud operations & reliability workspace</p>
          <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-tight text-slate-50">Detect. Understand.<br />Resolve. Prevent.</h1>
          <p className="mt-5 text-slate-400">One connected investigation: configuration drift, grouped errors and service impact, all linked to an incident from detection to its post-incident report.</p>
          <ol className="mt-10 space-y-2.5">
            {STORY.map((s, i) => (
              <li key={s} className="fade-up flex items-center gap-3 font-mono text-xs text-slate-400" style={{ animationDelay: `${i * 70}ms` }}>
                <span className="grid h-6 w-6 place-items-center rounded border border-slate-700 text-[10px] text-sky-300">{String(i + 1).padStart(2, "0")}</span>{s}
              </li>
            ))}
          </ol>
        </div>
        <p className="font-mono text-[11px] text-slate-600">Application-level simulation · no live cloud connection</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm fade-up">
          <h2 className="font-display text-2xl font-bold text-slate-50">{mode === "login" ? "Sign in" : "Create account"}</h2>
          <p className="mt-1 text-sm text-slate-500">{mode === "login" ? "Use a demo account or your own." : "New accounts start with read-only Reviewer access."}</p>
          <Tabs value={mode} onValueChange={(v) => { setMode(v); setErrors({}); setFormError(""); }} className="mt-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login" data-testid="login-tab">Sign in</TabsTrigger>
              <TabsTrigger value="register" data-testid="register-tab">Register</TabsTrigger>
            </TabsList>
          </Tabs>
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {mode === "register" && <Field id="name" label="Full name" value={form.name} onChange={set("name")} error={errors.name} />}
            <Field id="email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
            <Field id="password" label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set("password")} error={errors.password} />
            {formError && !Object.keys(errors).length && <p data-testid="login-form-error" className="rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{formError}</p>}
            <Button type="submit" className="w-full" disabled={busy} data-testid="login-submit-button">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>{mode === "login" ? "Sign in" : "Create account"} <ArrowRight className="ml-1 h-4 w-4" /></>}
            </Button>
          </form>
          {mode === "login" && (
            <div className="mt-8">
              <p className="eyebrow mb-2">Demo accounts</p>
              <div className="grid grid-cols-3 gap-2">
                {DEMO.map((d) => (
                  <button key={d.role} type="button" data-testid={`demo-login-${d.role.toLowerCase()}`}
                    onClick={() => setForm({ ...form, email: d.email, password: d.password })}
                    className="rounded border border-slate-800 bg-slate-900/60 px-2 py-2 text-xs text-slate-300 transition-colors hover:border-sky-500/50 hover:text-sky-200">
                    {d.role}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
