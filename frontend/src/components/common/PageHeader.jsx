export const PageHeader = ({ index, title, description, actions }) => (
  <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between fade-up">
    <div>
      {index && <p className="eyebrow mb-2 font-mono text-sky-400/80">{index}</p>}
      <h1 data-testid="page-title" className="font-display text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">{title}</h1>
      {description && <p className="mt-2 max-w-2xl text-sm text-slate-400">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Panel = ({ title, eyebrow, actions, children, className = "", testId }) => (
  <section data-testid={testId} className={`panel fade-up ${className}`}>
    {(title || actions) && (
      <header className="flex items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          {title && <h2 className="font-display text-base font-semibold text-slate-100">{title}</h2>}
        </div>
        {actions}
      </header>
    )}
    <div className="p-4">{children}</div>
  </section>
);
