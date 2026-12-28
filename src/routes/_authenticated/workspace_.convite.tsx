import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { acceptWorkspaceInvite } from "@/lib/workspace/team.functions";

export const Route = createFileRoute("/_authenticated/workspace_/convite")({
  validateSearch: (search: Record<string, unknown>) => ({ token: String(search["token"] ?? "") }),
  head: () => ({
    meta: [
      { title: "Convite de workspace | Nexora" },
      { name: "description", content: "Aceite o convite e entre no workspace da equipe no Nexora." },
      { property: "og:title", content: "Convite de workspace | Nexora" },
      { property: "og:description", content: "Aceite o convite e comece a colaborar no Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InviteScreen,
});

function InviteScreen() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const accept = useServerFn(acceptWorkspaceInvite);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("O link do convite está incompleto.");
      return;
    }
    let alive = true;
    void (async () => {
      try {
        await accept({ data: { token } });
        if (!alive) return;
        setState("ok");
        setMessage("Você agora faz parte deste workspace.");
      } catch (e) {
        if (!alive) return;
        setState("error");
        setMessage(e instanceof Error ? e.message : "Não foi possível aceitar o convite.");
      }
    })();
    return () => { alive = false; };
  }, [token, accept]);

  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="space-y-4 p-6 text-center">
        {state === "loading" && (
          <>
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Confirmando seu convite…</p>
          </>
        )}
        {state === "ok" && (
          <>
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
            <h1 className="text-base font-semibold">Convite aceito</h1>
            <p className="text-sm text-muted-foreground">{message}</p>
            <Button onClick={() => void navigate({ to: "/ai-builder", search: { view: "workspace" } })}>Abrir workspace</Button>
          </>
        )}
        {state === "error" && (
          <>
            <XCircle className="mx-auto h-7 w-7 text-destructive" />
            <h1 className="text-base font-semibold">Não foi possível entrar</h1>
            <p className="text-sm text-muted-foreground">{message}</p>
            <Button variant="outline" onClick={() => void navigate({ to: "/ai-builder", search: { view: "workspace" } })}>Ir para meus workspaces</Button>
          </>
        )}
      </Card>
    </div>
  );
}
