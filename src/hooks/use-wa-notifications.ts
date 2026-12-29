import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export function useWaNotifications() {
  const qc = useQueryClient();
  const pendingQuery = useQuery({
    queryKey: ["wa-notifications-count"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { userId: null, pending: 0 };
      const { count, error } = await supabase
        .from("wa_queue")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .in("status", ["novo", "pendente"]);
      if (error) throw error;
      return { userId: user.id, pending: count ?? 0 };
    },
    staleTime: 5 * 60_000,
  });
  const userId = pendingQuery.data?.userId;

  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      void qc.invalidateQueries({ queryKey: ["wa-notifications-count"] });
      void qc.invalidateQueries({ queryKey: ["wa-queue"] });
      void qc.invalidateQueries({ queryKey: ["wa-stats"] });
    };
    const channel = supabase
      .channel(`wa_queue_${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "wa_queue", filter: "user_id=eq." + userId }, (payload: any) => {
        const row = payload.new;
        toast.success("🛎️ Nova compra registrada", {
          description: `${row.customer_name} · ${row.product ?? "—"}`,
        });
        refresh();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "wa_queue", filter: "user_id=eq." + userId }, refresh)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc, userId]);

  return { pending: pendingQuery.data?.pending ?? 0 };
}
