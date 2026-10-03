import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/oauth/social/return")({
  head: () => ({ meta: [{ title: "Conectando sua conta — Nexora" }, { name: "robots", content: "noindex" }] }),
  component: SocialOAuthReturn,
});

function SocialOAuthReturn() {
  const [message, setMessage] = useState("Finalizando a conexão…");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const notify = (type: "socialOAuthComplete" | "socialOAuthFailed", code?: string, state?: string, error?: string) => {
      const msg = { type, code: code ?? null, state: state ?? null, error: error ?? null, at: Date.now() };
      // O opener some após navegar pelo TikTok; localStorage/BroadcastChannel chegam mesmo assim.
      try { localStorage.setItem("nexora-social-oauth", JSON.stringify(msg)); } catch { /* ignore */ }
      try { const bc = new BroadcastChannel("nexora-social-oauth"); bc.postMessage(msg); bc.close(); } catch { /* ignore */ }
      try { window.opener?.postMessage(msg, window.location.origin); } catch { /* ignore */ }
      window.setTimeout(() => window.close(), 400);
    };
    const error = p.get("error") ?? p.get("error_description");
    const code = p.get("code");
    const state = p.get("state");
    if (error || !code || !state) {
      setMessage(error ? `Não foi possível conectar: ${error}` : "Autorização incompleta.");
      notify("socialOAuthFailed", undefined, undefined, error ?? "incomplete");
      return;
    }
    notify("socialOAuthComplete", code, state);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
