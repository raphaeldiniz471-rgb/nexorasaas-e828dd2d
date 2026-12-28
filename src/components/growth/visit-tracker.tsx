import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { trackNexoraVisit } from "@/lib/growth.functions";

const KEY = "nexora_visitor_id";

function visitorId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9_-]/g, "");
    localStorage.setItem(KEY, id);
  }
  return id;
}

/**
 * Registra visitas (inclusive de quem não tem conta) e mantém o heartbeat
 * de presença dos usuários logados. Usado pelo painel "Crescimento".
 */
export function VisitTracker() {
  useEffect(() => {
    let cancelled = false;

    async function ping() {
      try {
        const id = visitorId();
        const { data } = await supabase.auth.getUser();
        if (cancelled) return;
        await trackNexoraVisit({ data: { visitorId: id, userId: data.user?.id ?? null } });
      } catch {
        /* telemetria nunca quebra a UI */
      }
    }

    ping();
    const t = setInterval(ping, 3 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  return null;
}
