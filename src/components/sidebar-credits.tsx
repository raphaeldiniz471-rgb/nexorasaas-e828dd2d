import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Loader2 } from "lucide-react";
import { getCreditsState } from "@/lib/credits.functions";
import { supabase } from "@/integrations/supabase/client";
import { createSharedSubscription } from "@/lib/shared-subscription";

const subscribeCredits = createSharedSubscription<QueryClient>(async (qc) => {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const channel = supabase.channel(`nx-credits-${uid}-${crypto.randomUUID()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "nexora_credits", filter: `user_id=eq.${uid}` }, () => {
      if (timer) return;
      timer = setTimeout(() => { timer = undefined; void qc.invalidateQueries({ queryKey: ["credits-state"] }); }, 250);
    }).subscribe();
  return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
});

/**
 * Contador de créditos do workspace.
 * Fonte de verdade: backend (server fn + RLS). Atualiza em tempo real
 * via postgres_changes em nexora_credits do usuário autenticado.
 */
export function SidebarCredits({ compact }: { compact?: boolean }) {
  const stateFn = useServerFn(getCreditsState);
  const qc = useQueryClient();
  const state = useQuery({
    queryKey: ["credits-state"],
    queryFn: () => stateFn(),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => subscribeCredits(qc), [qc]);

  const total = state.data?.total;
  const loading = state.isLoading || total === undefined;
  const allowance = state.data?.cycleAllowance ?? 0;
  const unlimited = state.data?.unlimited ?? false;

  if (compact) {
    return (
      <Link
        to="/creditos"
        title="Plano e créditos"
        className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-muted/40 text-violet-300 transition hover:bg-accent"
      >
        <Sparkles className="h-4 w-4" />
      </Link>
    );
  }

  const daily = state.data?.daily ?? 0;
  const bonus = state.data?.bonus ?? 0;
  const pct = allowance > 0 ? Math.min(100, Math.round((daily / allowance) * 100)) : 0;
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  return (
    <Link to="/creditos" className="group block rounded-2xl border border-primary/30 bg-linear-to-b from-primary/10 to-card p-4 shadow-[0_0_30px_-12px_var(--primary)] transition hover:border-primary/40">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Carteira</span>
        <span className="rounded-md border border-amber-400/50 px-2 py-0.5 text-[10px] font-semibold text-amber-300">{unlimited ? "Ilimitado" : (state.data?.cycleLabel ?? "Plano")}</span>
      </div>
      {loading ? (
        <Loader2 className="mt-3 h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3">
            <div className="relative h-24 w-24 shrink-0">
              <span className="absolute inset-0 rounded-full bg-primary/10 animate-pulse" />
              <svg viewBox="0 0 64 64" className="relative h-24 w-24 -rotate-90 drop-shadow-[0_0_10px_var(--primary)]">
                <defs>
                  <linearGradient id="nxw" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.35" />
                  </linearGradient>
                </defs>
                <circle cx="32" cy="32" r="27" fill="none" stroke="var(--muted)" strokeWidth="4" />
                <circle cx="32" cy="32" r="27" fill="none" stroke="url(#nxw)" strokeWidth="6" strokeDasharray="169.6" strokeDashoffset={169.6 * (1 - (unlimited ? 100 : pct) / 100)} style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)" }} />
              </svg>
              <span className="absolute inset-0 animate-[spin_6s_linear_infinite]"><span className="absolute left-1/2 top-[3px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" /></span>
              <span className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-lg font-bold text-foreground">{unlimited ? 100 : pct}%</span><span className="text-[8px] uppercase tracking-wider text-muted-foreground">disponível</span></span>
            </div>
            <div className="min-w-0">
              <div className="text-5xl font-bold leading-none tracking-tight tabular-nums text-foreground animate-fade-in">{fmt(total)}</div>
              <div className="mt-1.5 text-xs text-muted-foreground">créditos disponíveis</div>
            </div>
          </div>
          <div className="mt-3 space-y-2.5">
            <div>
              <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">Construção diária</span><span className="tabular-nums text-foreground">{fmt(daily)}{allowance ? ` / ${fmt(allowance)}` : ""}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="relative h-full overflow-hidden rounded-full bg-primary transition-all duration-1000" style={{ width: `${unlimited ? 100 : pct}%` }}><span className="absolute inset-y-0 w-1/3 animate-[nxshine_2.4s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-primary-foreground/40 to-transparent" /></div></div>
            </div>
            <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">Créditos de IA (extras)</span><span className="tabular-nums text-foreground">{fmt(bonus)}</span></div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" /><span className="relative h-1.5 w-1.5 rounded-full bg-primary" /></span>Sincronizado</span>
            <span className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Recarregar →</span>
          </div>
        </>
      )}
    </Link>
  );
}
