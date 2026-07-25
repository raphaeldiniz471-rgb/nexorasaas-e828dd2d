/**
 * AUTH — Rota pública de confirmação (/auth/confirm).
 *
 * Recebe o retorno do Supabase Auth (hash/PKCE), aguarda a hidratação da sessão,
 * provisiona a identidade da conta e só então navega para a área protegida.
 */
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ensureAccountIdentity } from "@/lib/auth-identity.functions";
import { Loader2, ShieldCheck, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth_/confirm")({
  ssr: false,
  component: ConfirmPage,
  head: () => ({
    meta: [
      { title: "Confirmando acesso · Nexora" },
      { name: "description", content: "Confirmação de e-mail e criação da sessão na Nexora." },
    ],
  }),
});

function ConfirmPage() {
  const navigate = useNavigate();
  const done = useRef(false);
  const [status, setStatus] = useState<"working" | "error">("working");
  const [message, setMessage] = useState("Confirmando sua conta...");

  useEffect(() => {
    let cancelled = false;

    const finish = async () => {
      if (done.current) return;
      // 1) aguarda hidratação da sessão (hash → storage)
      let session = (await supabase.auth.getSession()).data.session;
      for (let i = 0; i < 20 && !session && !cancelled; i++) {
        await new Promise((r) => setTimeout(r, 250));
        session = (await supabase.auth.getSession()).data.session;
      }
      if (cancelled) return;

      // 2) valida usuário de verdade no servidor de auth
      const { data: userData } = session ? await supabase.auth.getUser() : { data: { user: null } };
      if (!userData?.user) {
        const params = new URLSearchParams(window.location.search);
        const err = params.get("error_description") || params.get("error");
        setStatus("error");
        setMessage(
          err
            ? decodeURIComponent(err)
            : "Não foi possível criar a sessão. O link pode ter expirado — faça login novamente.",
        );
        return;
      }

      done.current = true;
      // 3) identidade multi-tenant (idempotente) antes de liberar o dashboard
      setMessage("Preparando seu espaço de trabalho...");
      try {
        await ensureAccountIdentity();
      } catch {
        /* identidade é reconciliada no próximo acesso; não bloqueia o login */
      }
      if (cancelled) return;
      navigate({ to: "/dashboard", replace: true });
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
        {status === "working" ? (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
            <h1 className="mt-4 text-lg font-semibold tracking-tight">
              <ShieldCheck className="mr-2 inline h-4 w-4" /> Confirmando acesso
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          </>
        ) : (
          <>
            <AlertTriangle className="mx-auto h-8 w-8 text-muted-foreground" />
            <h1 className="mt-4 text-lg font-semibold tracking-tight">Não foi possível confirmar</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
            <Button className="mt-6 w-full" onClick={() => navigate({ to: "/auth" })}>
              Voltar para o login
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
