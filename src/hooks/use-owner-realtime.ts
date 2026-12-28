import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type OwnerEvent = {
  id: string;
  kind: "signup" | "purchase" | "publish" | "admin";
  title: string;
  detail?: string;
  created_at: string;
};

/**
 * Subscribes to profiles / nexora_credit_purchases / published_sites / nexora_admin_actions
 * and returns a rolling in-memory feed of the latest 50 events.
 */
export function useOwnerRealtime(enabled: boolean) {
  const [events, setEvents] = useState<OwnerEvent[]>([]);

  useEffect(() => {
    if (!enabled) return;
    const push = (e: OwnerEvent) => {
      setEvents((prev) => [e, ...prev].slice(0, 50));
      toast(e.title, { description: e.detail });
    };

    const channel = supabase
      .channel("owner-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "profiles" },
        (payload) => {
          const p = payload.new as { id: string; full_name: string | null; created_at?: string };
          push({
            id: `signup-${p.id}`,
            kind: "signup",
            title: "🔔 Novo usuário cadastrado",
            detail: p.full_name ?? p.id,
            created_at: p.created_at ?? new Date().toISOString(),
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "nexora_credit_purchases", filter: "status=eq.paid" },
        (payload) => {
          const p = payload.new as { id: string; credits: number; amount: number; paid_at?: string };
          push({
            id: `pay-${p.id}`,
            kind: "purchase",
            title: "💳 Compra confirmada",
            detail: `+${p.credits} créditos · R$ ${Number(p.amount).toFixed(2)}`,
            created_at: p.paid_at ?? new Date().toISOString(),
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "published_sites" },
        (payload) => {
          const p = payload.new as { id: string; created_at?: string };
          push({
            id: `pub-${p.id}`,
            kind: "publish",
            title: "🚀 Projeto publicado",
            detail: p.id,
            created_at: p.created_at ?? new Date().toISOString(),
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "nexora_admin_actions" },
        (payload) => {
          const p = payload.new as { id: string; action: string; target_user_id: string; created_at?: string };
          push({
            id: `adm-${p.id}`,
            kind: "admin",
            title: "🛡️ Ação administrativa",
            detail: `${p.action} · ${p.target_user_id.slice(0, 8)}`,
            created_at: p.created_at ?? new Date().toISOString(),
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled]);

  return events;
}
