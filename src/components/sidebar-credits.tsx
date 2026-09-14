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

  return (
    <Link
      to="/creditos"
      className="block rounded-xl border border-border bg-muted/30 px-3 py-3 transition hover:border-violet-500/40 hover:bg-accent/60"
    >
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5 text-violet-300" />
        Créditos
      </div>
      <div className="mt-2 text-2xl font-bold leading-none text-foreground">
        {loading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : total.toLocaleString("pt-BR")}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        {loading
          ? "carregando saldo…"
          : unlimited
            ? "uso ilimitado ativo"
            : `Seus créditos: ${total.toLocaleString("pt-BR")} / ${allowance.toLocaleString("pt-BR")}`}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Atualizado em tempo real
      </div>
    </Link>
  );
}
