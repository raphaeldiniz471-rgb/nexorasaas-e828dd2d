import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Loader2 } from "lucide-react";
import { getCreditsState } from "@/lib/credits.functions";
import { supabase } from "@/integrations/supabase/client";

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

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id;
      if (!uid || cancelled) return;
      channel = supabase
        .channel(`nx-credits-${uid}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "nexora_credits", filter: `user_id=eq.${uid}` },
          () => { void qc.invalidateQueries({ queryKey: ["credits-state"] }); },
        )
        .subscribe();
    })();
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [qc]);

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
    <Link to="/creditos" className="block rounded-xl border border-border bg-card p-3.5 transition hover:border-foreground/20">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Carteira</span>
        <span className="rounded-md border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{unlimited ? "Ilimitado" : (state.data?.cycleLabel ?? "Plano")}</span>
      </div>
      {loading ? (
        <Loader2 className="mt-3 h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tabular-nums text-foreground">{fmt(total)}</span>
            <span className="text-xs text-muted-foreground">créditos disponíveis</span>
          </div>
          <div className="mt-3 space-y-2.5">
            <div>
              <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">Construção diária</span><span className="tabular-nums text-foreground">{fmt(daily)}{allowance ? ` / ${fmt(allowance)}` : ""}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${unlimited ? 100 : pct}%` }} /></div>
            </div>
            <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">Créditos de IA (extras)</span><span className="tabular-nums text-foreground">{fmt(bonus)}</span></div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Tempo real</span>
            <span className="font-medium text-foreground">Recarregar →</span>
          </div>
        </>
      )}
    </Link>
  );
}
