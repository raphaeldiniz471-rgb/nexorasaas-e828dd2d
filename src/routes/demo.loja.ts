import { createFileRoute } from "@tanstack/react-router";
import { runUniversalCreation } from "@/lib/nexora-engine-v2/universal-engine";

/** Demonstração pública da loja gerada pelo compilador Universal Commerce (dados de exemplo, rotulados). */
const PROMPT = "Loja virtual Loja Demonstração Nexora. Produtos: Camiseta básica (exemplo) R$ 59,90; Calça jeans (exemplo) R$ 149,90; Tênis casual (exemplo) R$ 229,90; Boné (exemplo) R$ 39,90.";

export const Route = createFileRoute("/demo/loja")({
  server: {
    handlers: {
      GET: async () => {
        const r = runUniversalCreation({ prompt: PROMPT, projectName: "Loja Demonstração Nexora" });
        if (!r.ok) return new Response(`Demonstração indisponível: ${r.reason}`, { status: 500 });
        return new Response(r.html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
      },
    },
  },
});
