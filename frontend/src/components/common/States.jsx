import { AlertOctagon, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const LoadingState = ({ label = "Loading…" }) => (
  <div data-testid="loading-state" className="flex items-center gap-2 py-10 text-sm text-slate-400">
    <Loader2 className="h-4 w-4 animate-spin text-sky-400" /> {label}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div data-testid="error-state" className="flex flex-col items-start gap-3 rounded border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-200">
    <div className="flex items-center gap-2"><AlertOctagon className="h-4 w-4" /> {message}</div>
    {onRetry && <Button size="sm" variant="outline" onClick={onRetry} data-testid="error-retry-button">Retry</Button>}
  </div>
);

export const EmptyState = ({ title, hint, action }) => (
  <div data-testid="empty-state" className="flex flex-col items-start gap-2 rounded border border-dashed border-slate-700 p-6 text-sm">
    <Inbox className="h-5 w-5 text-slate-500" />
    <p className="font-medium text-slate-200">{title}</p>
    {hint && <p className="text-slate-500">{hint}</p>}
    {action}
  </div>
);

// Renders loading / error until data exists, then children.
export const AsyncView = ({ loading, error, data, onRetry, children }) => {
  if (error && !data) return <ErrorState message={error} onRetry={onRetry} />;
  if (!data) return loading ? <LoadingState /> : null;
  return children(data);
};

export const FieldError = ({ message, testId }) =>
  message ? <p data-testid={testId} className="mt-1 text-xs text-rose-300">{message}</p> : null;
