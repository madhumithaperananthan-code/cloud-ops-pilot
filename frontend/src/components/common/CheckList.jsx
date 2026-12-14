import { Checkbox } from "@/components/ui/checkbox";

// Multi-select list of checkboxes. options: [{ value, label, hint }]
export const CheckList = ({ options, value, onChange, testId, empty = "Nothing to select" }) => {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  if (!options.length) return <p className="text-xs text-slate-500">{empty}</p>;
  return (
    <div data-testid={testId} className="scroll-thin max-h-44 space-y-1 overflow-y-auto rounded border border-slate-800 bg-slate-950/40 p-2">
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-2 rounded px-2 py-1.5 text-sm hover:bg-slate-800/50">
          <Checkbox
            data-testid={`${testId}-option-${o.testKey || o.label}`}
            checked={value.includes(o.value)}
            onCheckedChange={() => toggle(o.value)}
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span className="block truncate text-slate-200">{o.label}</span>
            {o.hint && <span className="block truncate font-mono text-[11px] text-slate-500">{o.hint}</span>}
          </span>
        </label>
      ))}
    </div>
  );
};
