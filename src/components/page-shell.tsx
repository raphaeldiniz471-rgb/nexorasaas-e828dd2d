import type { ReactNode } from "react";

export function PageShell({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="text-sm sm:text-base text-muted-foreground mt-1">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}

export function ComingSoon({ note }: { note?: string }) {
  return (
    <div className="card-premium rounded-xl p-10 text-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-border/60 px-3 py-1 text-xs text-muted-foreground">
        <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
        Em desenvolvimento
      </div>
      <p className="mt-4 text-muted-foreground">
        {note ?? "Esta área está sendo construída. Conteúdo completo chega nas próximas fases."}
      </p>
    </div>
  );
}
