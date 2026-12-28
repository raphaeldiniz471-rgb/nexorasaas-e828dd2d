import { createFileRoute } from "@tanstack/react-router";
import { runUniversalCreation } from "@/lib/nexora-engine-v2/universal-engine";

/** Demonstração pública do app modular (Nexus Reabilita) gerado pelo motor V2. */
const PROMPT = "Crie um aplicativo chamado 'Nexus Reabilita' para pacientes em reabilitação física. O app deve ter anamnese inicial, plano de exercícios de fisioterapia com timer, checklist de medicamentos, registro diário de dor, metas de mobilidade, hidratação, diário de sintomas e acompanhamento de evolução semanal.";

export const Route = createFileRoute("/demo/reabilita")({
  server: {
    handlers: {
      GET: async () => {
        const r = runUniversalCreation({ prompt: PROMPT, projectName: "Nexus Reabilita" });
        if (!r.ok) return new Response(`Demonstração indisponível: ${r.reason}`, { status: 500 });
        return new Response(r.html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
      },
    },
  },
});
