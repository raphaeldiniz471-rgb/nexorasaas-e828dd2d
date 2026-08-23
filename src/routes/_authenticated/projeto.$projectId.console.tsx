import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadingState } from "@/components/project-console/shared";

const OverviewPanel = lazy(() => import("@/components/project-console/panels/overview"));
const BuildPanel = lazy(() => import("@/components/project-console/panels/build"));
const ProjectPanel = lazy(() => import("@/components/project-console/panels/project"));
const QualityPanel = lazy(() => import("@/components/project-console/panels/quality"));
const VersionsPanel = lazy(() => import("@/components/project-console/panels/versions"));
const DeployPanel = lazy(() => import("@/components/project-console/panels/deploy"));
const DomainsPanel = lazy(() => import("@/components/project-console/panels/domains"));
const MonitoringPanel = lazy(() => import("@/components/project-console/panels/monitoring"));
const AutomationsPanel = lazy(() => import("@/components/project-console/panels/automations"));
const TeamPanel = lazy(() => import("@/components/project-console/panels/team"));
const IntelligencePanel = lazy(() => import("@/components/project-console/panels/intelligence"));
const EconomicsPanel = lazy(() => import("@/components/project-console/panels/economics"));
const DeveloperPanel = lazy(() => import("@/components/project-console/panels/developer"));

const TABS = [
  { id: "overview", label: "Visão geral", Panel: OverviewPanel },
  { id: "build", label: "Build", Panel: BuildPanel },
  { id: "project", label: "Projeto", Panel: ProjectPanel },
  { id: "quality", label: "Qualidade", Panel: QualityPanel },
  { id: "versions", label: "Versões", Panel: VersionsPanel },
  { id: "deploy", label: "Publicação", Panel: DeployPanel },
  { id: "domains", label: "Domínios", Panel: DomainsPanel },
  { id: "monitoring", label: "Monitoramento", Panel: MonitoringPanel },
  { id: "automations", label: "Automações", Panel: AutomationsPanel },
  { id: "team", label: "Equipe", Panel: TeamPanel },
  { id: "intelligence", label: "Inteligência", Panel: IntelligencePanel },
  { id: "economics", label: "Economia", Panel: EconomicsPanel },
  { id: "developer", label: "Developer", Panel: DeveloperPanel },
] as const;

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
  const [tab, setTab] = useState<string>("overview");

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
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-max">
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="text-xs">{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>
        {TABS.map(({ id, Panel }) => (
          <TabsContent key={id} value={id} className="mt-0">
            {tab === id && (
              <Suspense fallback={<LoadingState label="Carregando painel…" />}>
                <Panel projectId={projectId} />
              </Suspense>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </PageShell>
  );
}
