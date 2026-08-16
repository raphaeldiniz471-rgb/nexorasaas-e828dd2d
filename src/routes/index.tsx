import { createFileRoute } from "@tanstack/react-router";
import { NexoraLanding } from "@/components/landing/nexora-landing";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "Nexora — Plataforma SaaS para Negócios Digitais",
    meta: [
      {
        name: "description",
        content: "Nexora é o sistema operacional do seu negócio: gestão de projetos, finanças com IA, agendamentos, cursos e automação em uma plataforma premium.",
      },
      { property: "og:title", content: "Nexora — Plataforma SaaS para Negócios Digitais" },
      { property: "og:description", content: "Gestão completa de finanças, projetos, cursos e IA em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Index() {
  return <NexoraLanding />;
}
