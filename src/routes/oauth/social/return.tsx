import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { completeSocialOAuth } from "@/lib/social/oauth.functions";

export const Route = createFileRoute("/oauth/social/return")({
  head: () => ({ meta: [{ title: "Conectando sua conta — Nexora" }, { name: "robots", content: "noindex" }] }),
  component: SocialOAuthReturn,
});

function SocialOAuthReturn() {
  const [message, setMessage] = useState("Finalizando a conexão…");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const notify = (msg: Record<string, unknown>, close = true) => {
      const m = { ...msg, at: Date.now() };
      // O opener some após navegar pelo TikTok; localStorage/BroadcastChannel chegam mesmo assim.
      try { localStorage.setItem("nexora-social-oauth", JSON.stringify(m)); } catch { /* ignore */ }
      try { const bc = new BroadcastChannel("nexora-social-oauth"); bc.postMessage(m); bc.close(); } catch { /* ignore */ }
      try { window.opener?.postMessage(m, window.location.origin); } catch { /* ignore */ }
      if (close) window.setTimeout(() => window.close(), 1200);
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
        setMessage(`Conta ${r.handle ?? ""} conectada com sucesso! Você já pode voltar à Nexora.`);
        notify({ type: "socialOAuthConnected", handle: r.handle ?? null });
      })
      .catch((e) => {
        const err = e instanceof Error ? e.message : String(e);
        setMessage(`Não foi possível conectar: ${err}`);
        notify({ type: "socialOAuthFailed", error: err }, false);
      });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
