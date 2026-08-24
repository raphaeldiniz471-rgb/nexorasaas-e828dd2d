import { lazy, Suspense, useState } from "react";
import { LoadingState } from "@/components/project-console/shared";
import { cn } from "@/lib/utils";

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
const HistoryPanel = lazy(() => import("@/components/project-console/panels/history"));
const FilesPanel = lazy(() => import("@/components/project-console/panels/files"));
const SettingsPanel = lazy(() => import("@/components/project-console/panels/settings"));
const SkillsPanel = lazy(() => import("@/components/project-console/panels/skills"));
const SearchPanel = lazy(() => import("@/components/project-console/panels/search"));
const SecurityPanel = lazy(() => import("@/components/project-console/panels/security"));


type Item = { id: string; label: string; hint: string; Panel: React.ComponentType<{ projectId: string }> };

export const CONSOLE_GROUPS: { group: string; items: Item[] }[] = [
  {
    group: "Gerenciamento do projeto",
    items: [
      { id: "overview", label: "Visão geral", hint: "Estado geral do projeto", Panel: OverviewPanel },
      { id: "project", label: "Projeto", hint: "Escopo, intenção e memória", Panel: ProjectPanel },
      { id: "build", label: "Build", hint: "Pipeline de geração", Panel: BuildPanel },
      { id: "files", label: "Arquivos", hint: "Árvore real e rastreabilidade", Panel: FilesPanel },
    ],
  },
  {
    group: "Espaço de trabalho",
    items: [
      { id: "settings", label: "Configurações do projeto", hint: "Propriedade, transferência, marca d'água", Panel: SettingsPanel },
      { id: "skills", label: "Treinar o IA Builder", hint: "Instale habilidades do GitHub", Panel: SkillsPanel },
      { id: "team", label: "Equipe", hint: "Acessos e papéis", Panel: TeamPanel },
    ],
  },
  {
    group: "Qualidade",
    items: [
      { id: "quality", label: "Qualidade", hint: "Auditorias e quality gates", Panel: QualityPanel },
      { id: "history", label: "História", hint: "Comandos, versões e diff", Panel: HistoryPanel },
      { id: "versions", label: "Versões", hint: "Histórico e rollback", Panel: VersionsPanel },
      { id: "monitoring", label: "Monitoramento", hint: "Saúde e incidentes", Panel: MonitoringPanel },
    ],
  },
  {
    group: "Publicação",
    items: [
      { id: "deploy", label: "Publicação", hint: "Deploys e ambientes", Panel: DeployPanel },
      { id: "domains", label: "Domínios", hint: "DNS e domínios", Panel: DomainsPanel },
      { id: "automations", label: "Automações", hint: "Rotinas e gatilhos", Panel: AutomationsPanel },
    ],
  },
  {
    group: "Operação",
    items: [
      { id: "intelligence", label: "Inteligência", hint: "75 blocos de cérebros", Panel: IntelligencePanel },
      { id: "skills", label: "Habilidades", hint: "Importação validada", Panel: SkillsPanel },
      { id: "search", label: "Busca", hint: "Código, comandos e versões", Panel: SearchPanel },
      { id: "security", label: "Segurança", hint: "Audit log e transferências", Panel: SecurityPanel },
      { id: "economics", label: "Economia", hint: "Custos e consumo", Panel: EconomicsPanel },
      { id: "team", label: "Equipe", hint: "Acessos e papéis", Panel: TeamPanel },
      { id: "developer", label: "Developer", hint: "APIs e diagnóstico", Panel: DeveloperPanel },
    ],
  },
];


const ALL_ITEMS = CONSOLE_GROUPS.flatMap((g) => g.items);

export function ProjectConsoleView({
  projectId,
  className,
  initialTab,
}: { projectId: string; className?: string; initialTab?: string }) {
  const [tab, setTab] = useState<string>(initialTab ?? "overview");
  const active = ALL_ITEMS.find((i) => i.id === tab) ?? ALL_ITEMS[0]!;
  const Panel = active.Panel;

  return (
    <div className={cn("flex min-h-0 flex-col gap-4 lg:flex-row", className)}>
      {/* Mobile: seletor horizontal por grupos */}
      <nav className="lg:hidden -mx-1 overflow-x-auto px-1 pb-1">
        <div className="flex w-max gap-1.5">
          {ALL_ITEMS.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => setTab(i.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                tab === i.id
                  ? "border-primary/40 bg-primary/15 text-foreground"
                  : "border-border/60 bg-muted/30 text-muted-foreground",
              )}
            >
              {i.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Desktop: navegação agrupada */}
      <aside className="hidden w-[220px] shrink-0 lg:block">
        <div className="space-y-4">
          {CONSOLE_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {g.group}
              </div>
              <div className="space-y-0.5">
                {g.items.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => setTab(i.id)}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-1.5 text-left transition",
                      tab === i.id ? "bg-primary/12 text-foreground" : "text-muted-foreground hover:bg-muted/50",
                    )}
                  >
                    <div className="text-xs font-medium">{i.label}</div>
                    <div className="truncate text-[10px] text-muted-foreground/70">{i.hint}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <header className="mb-3 border-b border-border/50 pb-2">
          <h2 className="text-base font-semibold">{active.label}</h2>
          <p className="text-xs text-muted-foreground">{active.hint}</p>
        </header>
        <Suspense fallback={<LoadingState label="Carregando painel…" />}>
          <Panel projectId={projectId} />
        </Suspense>
      </section>
    </div>
  );
}

export default ProjectConsoleView;
