/**
 * NEXORA FINANCE AI — retorno do fluxo de autorização bancária.
 * Lê apenas os parâmetros necessários, valida o estado no servidor e
 * devolve o usuário para a Central Financeira. Nenhum segredo no cliente.
 */
import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { financeCompleteConnection } from "@/lib/finance/finance-ai.functions";

type Search = { state?: string; itemId?: string; item_id?: string; status?: string; error?: string };

export const Route = createFileRoute("/_authenticated/financeiro/bank/callback")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    state: typeof search["state"] === "string" ? search["state"] : undefined,
    itemId: typeof search["itemId"] === "string" ? search["itemId"] : undefined,
    item_id: typeof search["item_id"] === "string" ? search["item_id"] : undefined,
    status: typeof search["status"] === "string" ? search["status"] : undefined,
    error: typeof search["error"] === "string" ? search["error"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Conexão bancária — Nexora" },
      { name: "description", content: "Finalizando a autorização da sua conta bancária na Nexora." },
      { property: "og:title", content: "Conexão bancária — Nexora" },
      {
        property: "og:description",
        content: "Finalizando a autorização da sua conta bancária na Nexora.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BankCallback,
});

function BankCallback() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const complete = useServerFn(financeCompleteConnection);
  const [message, setMessage] = useState("Finalizando a conexão com segurança...");
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;

    const finish = (text: string, ok: boolean) => {
      setMessage(text);
      if (ok) toast.success(text);
      else toast.error(text);
      setTimeout(() => navigate({ to: "/financas" }), 1200);
    };

    const run = async () => {
      if (!search.state) {
        finish("Não conseguimos validar o retorno da sua instituição financeira.", false);
        return;
      }
      const cancelled = search.status === "cancelled" || Boolean(search.error);
      try {
        const r = await complete({
          data: {
            state: search.state,
            ...(search.itemId || search.item_id ? { itemId: search.itemId ?? search.item_id } : {}),
            ...(cancelled ? { cancelled: true } : {}),
          },
        });
        switch (r.status) {
          case "connected":
            finish("Conta conectada com sucesso.", true);
            break;
          case "reconnect_required":
            finish("É necessário reconectar sua conta.", false);
            break;
          case "cancelled":
            finish("A autorização foi cancelada.", false);
            break;
          case "expired":
            finish("A conexão expirou. Reconecte sua conta.", false);
            break;
          case "waiting":
            finish("Seu banco ainda não concluiu a autorização.", false);
            break;
          case "unavailable":
            finish("A conexão bancária está indisponível agora.", false);
            break;
          default:
            finish("Não conseguimos concluir a conexão.", false);
        }
      } catch {
        finish("Não conseguimos concluir a conexão.", false);
      }
    };
    void run();
  }, [complete, navigate, search]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
