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
      window.opener?.postMessage({ type, code: code ?? null, state: state ?? null, error: error ?? null }, window.location.origin);
      window.close();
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
