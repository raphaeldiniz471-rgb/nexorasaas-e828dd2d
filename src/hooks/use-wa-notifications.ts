import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Assina wa_queue em tempo real e:
 * - Mantém contador de itens pendentes (novo | pendente).
 * - Emite toast quando uma nova compra é inserida.
 * - Invalida as queries da fila/estatísticas.
 */
export function useWaNotifications() {
  const qc = useQueryClient();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return;
      const { count } = await supabase
        .from("wa_queue")
        .select("id", { count: "exact", head: true })
        .eq("user_id", s.session.user.id)
        .in("status", ["novo", "pendente"]);
      if (mounted) setPending(count ?? 0);
    };
    load();

    const channel = supabase
      .channel("wa_queue_admin")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "wa_queue" },
        (payload: any) => {
          const row = payload.new;
          toast.success("🛎️ Nova compra registrada", {
            description: `${row.customer_name} · ${row.product ?? "—"}`,
          });
          setPending((p) => p + 1);
          qc.invalidateQueries({ queryKey: ["wa-queue"] });
          qc.invalidateQueries({ queryKey: ["wa-stats"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "wa_queue" },
        () => {
          load();
          qc.invalidateQueries({ queryKey: ["wa-queue"] });
          qc.invalidateQueries({ queryKey: ["wa-stats"] });
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [qc]);

  return { pending };
}
