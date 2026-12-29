import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { completeSocialOAuth } from "@/lib/social/oauth.functions";

export const Route = createFileRoute("/oauth/social/return")({
  head: () => ({ meta: [{ title: "Conectando sua conta — Nexora" }, { name: "robots", content: "noindex" }] }),
  component: SocialOAuthReturn,
});

function SocialOAuthReturn() {
  const [message, setMessage] = useState("Finalizando a conexão…");
  const [connectedHandle, setConnectedHandle] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const notify = (msg: Record<string, unknown>, close = true) => {
      const m = { ...msg, at: Date.now() };
      // O opener some após navegar pelo TikTok; localStorage/BroadcastChannel chegam mesmo assim.
      try { localStorage.setItem("nexora-social-oauth", JSON.stringify(m)); } catch { /* ignore */ }
      try { const bc = new BroadcastChannel("nexora-social-oauth"); bc.postMessage(m); bc.close(); } catch { /* ignore */ }
      try { window.opener?.postMessage(m, window.location.origin); } catch { /* ignore */ }
      if (close) window.setTimeout(() => window.close(), 6000);
    };
    const error = p.get("error") ?? p.get("error_description");
    const code = p.get("code");
    const state = p.get("state");
    if (error || !code || !state) {
      setMessage(error ? `Não foi possível conectar: ${error}` : "Autorização incompleta.");
      notify({ type: "socialOAuthFailed", error: error ?? "incomplete" });
      return;
    }
    // Conclui aqui mesmo: no celular a aba de origem pode estar congelada ou sem vínculo com esta janela.
    completeSocialOAuth({ data: { code, state } })
      .then((r) => {
        setConnectedHandle(r.handle ?? "TikTok");
        setMessage(`Conta ${r.handle ?? "TikTok"} conectada com sucesso ao Nexora!`);
        notify({ type: "socialOAuthConnected", handle: r.handle ?? null });
      })
      .catch((e) => {
        const err = e instanceof Error ? e.message : String(e);
        setMessage(`Não foi possível conectar: ${err}`);
        notify({ type: "socialOAuthFailed", error: err }, false);
      });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      {connectedHandle ? (
        <section className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-8 shadow-lg">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-foreground">
            Conta {connectedHandle} conectada com sucesso ao Nexora!
          </h1>
          <a
            href="/assistente"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Voltar para as Automações
          </a>
          <p className="text-xs text-muted-foreground">Esta janela será fechada automaticamente em alguns segundos.</p>
        </section>
      ) : (
        <div className="text-sm text-muted-foreground">{message}</div>
      )}
    </div>
  );
}
