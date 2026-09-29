import { createFileRoute } from "@tanstack/react-router";
import { AulasWorkspace } from "@/components/assistant/aulas-workspace";

export const Route = createFileRoute("/_authenticated/aulas")({
  head: () => ({
    meta: [
      { title: "Central de Estudos — Nexora" },
      { name: "description", content: "Escolha um curso e continue exatamente de onde parou." },
      { property: "og:title", content: "Meus Cursos — Nexora" },
      { property: "og:description", content: "Sua biblioteca de cursos conectada ao Assistente da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AulasWorkspace,
});
