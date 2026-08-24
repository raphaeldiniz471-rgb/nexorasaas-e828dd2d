import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/page-shell";
import { ProjectConsoleView } from "@/components/project-console/console-view";

export const Route = createFileRoute("/_authenticated/projeto/$projectId/console")({
  component: ProjectConsole,
  head: () => ({
    meta: [
      { title: "Console do Projeto · Nexora" },
      { name: "description", content: "Console operacional do Criador de Projetos Nexora: build, qualidade, versões, publicação, monitoramento e economia." },
      { property: "og:title", content: "Console do Projeto · Nexora" },
      { property: "og:description", content: "Todos os motores do Criador de Projetos Nexora em uma única interface com dados reais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ProjectConsole() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();

  return (
    <PageShell
      title="Console do Projeto"
      description="Todos os motores do Criador de Projetos expostos com dados reais — nada é simulado."
      actions={
        <button
          className="text-xs text-muted-foreground hover:text-foreground transition"
          onClick={() => navigate({ to: "/projetos" })}
        >
          ← Meus projetos
        </button>
      }
    >
      <ProjectConsoleView projectId={projectId} />
    </PageShell>
  );
}
