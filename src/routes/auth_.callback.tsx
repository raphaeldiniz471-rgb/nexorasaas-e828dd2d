/**
 * AUTH — Rota pública de retorno do OAuth (/auth/callback).
 *
 * Aguarda a hidratação da sessão, provisiona a identidade da conta
 * (idempotente) e navega para a área correta.
 */
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ensureAccountIdentity } from "@/lib/auth-identity.functions";
import { enforceIpPolicyOrSignOut, IP_BLOCK_TOAST } from "@/lib/signup-ip-client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth_/callback")({
  ssr: false,
  component: CallbackPage,
  head: () => ({
    meta: [
      { title: "Entrando · Nexora" },
      { name: "description", content: "Finalizando o login na Nexora." },
      { property: "og:title", content: "Entrando · Nexora" },
      { property: "og:description", content: "Finalizando seu acesso seguro à Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function CallbackPage() {
  const navigate = useNavigate();
  const done = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = async () => {
      if (done.current) return;
      let session = (await supabase.auth.getSession()).data.session;
      for (let i = 0; i < 20 && !session && !cancelled; i++) {
        await new Promise((r) => setTimeout(r, 250));
        session = (await supabase.auth.getSession()).data.session;
      }
      if (cancelled) return;
      if (!session) {
        navigate({ to: "/auth", replace: true });
        return;
      }
      done.current = true;
      // Política ABSOLUTA: OAuth também respeita o limite de 2 contas por IP.
      if (!(await enforceIpPolicyOrSignOut("auth:oauth"))) {
        toast.error(IP_BLOCK_TOAST.message, { description: IP_BLOCK_TOAST.detail });
        navigate({ to: "/auth", replace: true });
        return;
      }
      try {
        await ensureAccountIdentity();
      } catch {
        /* reconciliação no próximo acesso */
      }
      const { data: ownerRole } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "owner")
        .maybeSingle();
      if (cancelled) return;
      navigate({ to: ownerRole ? "/owner-core" : "/dashboard", replace: true });
    };
    void finish();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void finish();
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-foreground">
      <div className="card-premium w-full max-w-md rounded-3xl p-8 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
        <h1 className="mt-4 text-lg font-semibold tracking-tight">Entrando na Nexora</h1>
        <p className="mt-2 text-sm text-muted-foreground">Preparando seu espaço de trabalho...</p>
      </div>
    </main>
  );
}
