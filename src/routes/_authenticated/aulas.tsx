import { createFileRoute } from "@tanstack/react-router";
import { AulasWorkspace } from "@/components/assistant/aulas-workspace";

export const Route = createFileRoute("/_authenticated/aulas")({
  head: () => ({
    meta: [
      { title: "Aulas — Nexora" },
      { name: "description", content: "Seus planos de estudo, aulas de hoje, revisões, exercícios e evolução em um só lugar." },
      { property: "og:title", content: "Aulas — Nexora" },
      { property: "og:description", content: "Ambiente de aulas conectado ao Assistente da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AulasWorkspace,
});
