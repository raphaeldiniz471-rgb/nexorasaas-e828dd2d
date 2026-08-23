/**
 * NEXORA — CONSOLE DO CRIADOR DE PROJETOS
 * Primitivas compartilhadas da camada UI. Nenhum dado é simulado:
 * tudo que aparece aqui vem das RPCs reais dos 75 blocos.
 */
import { type ReactNode, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleDashed, Loader2, MinusCircle, RefreshCw, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ---------------------------------------------- estados */

export type UiStatus = "pass" | "warning" | "fail" | "not_measured" | "idle" | "running";

const STATUS_UI: Record<UiStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
  pass: { label: "PASS", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300", Icon: CheckCircle2 },
  warning: { label: "WARNING", className: "border-amber-500/30 bg-amber-500/10 text-amber-300", Icon: AlertTriangle },
  fail: { label: "FAIL", className: "border-rose-500/30 bg-rose-500/10 text-rose-300", Icon: XCircle },
  not_measured: { label: "NOT MEASURED", className: "border-border/60 bg-muted/30 text-muted-foreground", Icon: MinusCircle },
  idle: { label: "IDLE", className: "border-border/60 bg-muted/30 text-muted-foreground", Icon: CircleDashed },
  running: { label: "EXECUTANDO", className: "border-sky-500/30 bg-sky-500/10 text-sky-300", Icon: Loader2 },
};

export function StatusPill({ status, label }: { status: UiStatus; label?: string }) {
  const ui = STATUS_UI[status];
  return (
    <Badge variant="outline" className={cn("gap-1 font-medium", ui.className)}>
      <ui.Icon className={cn("h-3 w-3", status === "running" && "animate-spin")} />
      {label ?? ui.label}
    </Badge>
  );
}

/** Normaliza qualquer status vindo dos motores para o vocabulário da UI. */
export function normalizeStatus(raw: unknown, measured = true): UiStatus {
  if (!measured) return "not_measured";
  const v = String(raw ?? "").toLowerCase();
  if (["ok", "pass", "passed", "approved", "healthy", "up", "active", "resolved", "completed", "true"].includes(v)) return "pass";
  if (["warning", "warn", "degraded", "partial", "pending", "acknowledged", "verifying", "open"].includes(v)) return "warning";
  if (["fail", "failed", "blocked", "error", "down", "critical", "false"].includes(v)) return "fail";
  if (["skipped", "unavailable", "not_measured", "unmeasured", "unpublished", "unknown", ""].includes(v)) return "not_measured";
  return "warning";
}

/* ---------------------------------------------- layout */

export function Panel({
  title,
  description,
  actions,
  children,
}: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export function Block({ title, right, children, className }: { title?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-4 space-y-3", className)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2">
          {title && <div className="text-sm font-semibold">{title}</div>}
          {right}
        </div>
      )}
      {children}
    </Card>
  );
}

export function Metric({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-border/50 bg-muted/20 p-3">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold leading-tight">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{hint}</div>}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">{children}</div>;
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 text-sm space-y-2">
      <div className="font-medium text-rose-300 inline-flex items-center gap-2">
        <XCircle className="h-4 w-4" /> Falha ao executar
      </div>
      <p className="text-xs text-muted-foreground break-words">{(error as Error)?.message ?? "erro desconhecido"}</p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="gap-1">
          <RefreshCw className="h-3.5 w-3.5" /> Tentar novamente
        </Button>
      )}
    </div>
  );
}

export function LoadingState({ label = "Consultando motores…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/20 p-4 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

/**
 * Envelope de estados obrigatórios: idle / loading / error / empty / success.
 * Nunca fica preso em loading: erro e vazio têm renderização própria.
 */
export function AsyncArea<T>({
  query,
  isEmpty,
  emptyLabel = "Nenhum dado registrado ainda.",
  children,
}: {
  query: { data?: T; isPending: boolean; isFetching?: boolean; error: unknown; refetch: () => void };
  isEmpty?: (d: T) => boolean;
  emptyLabel?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending || query.data === undefined) return <LoadingState />;
  if (isEmpty?.(query.data)) return <EmptyState>{emptyLabel}</EmptyState>;
  return <>{children(query.data)}</>;
}

/* ---------------------------------------------- dados brutos reais */

function isPlain(v: unknown) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Renderiza a resposta real da RPC sem inventar campos. */
export function DataView({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value === null || value === undefined) return <span className="text-muted-foreground">—</span>;
  if (typeof value === "boolean") return <StatusPill status={value ? "pass" : "fail"} label={value ? "sim" : "não"} />;
  if (typeof value === "number") return <span className="tabular-nums">{value}</span>;
  if (typeof value === "string") return <span className="break-words">{value || "—"}</span>;

  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-muted-foreground">vazio</span>;
    if (value.every((v) => typeof v !== "object" || v === null)) {
      return (
        <div className="flex flex-wrap gap-1">
          {value.map((v, i) => (
            <Badge key={i} variant="outline" className="text-[11px] font-normal">{String(v)}</Badge>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {value.slice(0, 50).map((v, i) => (
          <div key={i} className="rounded-md border border-border/50 bg-muted/10 p-2">
            <DataView value={v} depth={depth + 1} />
          </div>
        ))}
        {value.length > 50 && <div className="text-[11px] text-muted-foreground">+{value.length - 50} registros</div>}
      </div>
    );
  }

  if (isPlain(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length) return <span className="text-muted-foreground">vazio</span>;
    if (depth >= 4) return <pre className="text-[11px] overflow-x-auto">{JSON.stringify(value, null, 2)}</pre>;
    return (
      <dl className="space-y-1.5">
        {entries.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(90px,26%)_1fr] gap-2 text-xs items-start">
            <dt className="text-muted-foreground break-words">{k}</dt>
            <dd className="min-w-0"><DataView value={v} depth={depth + 1} /></dd>
          </div>
        ))}
      </dl>
    );
  }

  return <span className="text-muted-foreground">—</span>;
}

export function RawDetails({ value, label = "Ver resposta completa do motor" }: { value: unknown; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-border/50">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
      >
        {label}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-border/50 p-3 max-h-[420px] overflow-auto">
          <DataView value={value} />
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------- acesso às RPCs reais */

export function useRpcQuery<TData>(key: unknown[], fn: any, input?: unknown, enabled = true) {
  const call = useServerFn(fn);
  return useQuery<TData>({
    queryKey: key,
    enabled,
    staleTime: 30_000,
    retry: 0,
    queryFn: () => (input === undefined ? (call as any)() : (call as any)({ data: input })) as Promise<TData>,
  });
}

export function useRpcAction<TInput = unknown, TData = unknown>(fn: any) {
  const call = useServerFn(fn);
  return useMutation<TData, Error, TInput | undefined>({
    mutationFn: (input) => (input === undefined ? (call as any)() : (call as any)({ data: input })) as Promise<TData>,
  });
}

export function ActionResult({ mutation, children }: { mutation: { data?: unknown; isPending: boolean; error: unknown }; children?: (d: any) => ReactNode }) {
  if (mutation.isPending) return <LoadingState label="Executando motor real…" />;
  if (mutation.error) return <ErrorState error={mutation.error} />;
  if (mutation.data === undefined) return <EmptyState>Nenhuma execução nesta sessão. Use a ação acima para rodar o motor real.</EmptyState>;
  return <>{children ? children(mutation.data) : <DataView value={mutation.data} />}</>;
}
