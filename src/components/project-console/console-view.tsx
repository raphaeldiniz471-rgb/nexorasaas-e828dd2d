import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { LoadingState } from "@/components/project-console/shared";
import { Button } from "@/components/ui/button";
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
const OperationsPanel = lazy(() => import("@/components/project-console/panels/operations"));
const AiControlPanel = lazy(() => import("@/components/project-console/panels/ai-control"));
const ConnectorsPanel = lazy(() => import("@/components/project-console/panels/connectors"));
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
      { id: "operations", label: "Agenda, pedidos e atividade", hint: "Clientes do seu app", Panel: OperationsPanel },
      { id: "ai-control", label: "IA do app", hint: "Uso, pausa e chave própria", Panel: AiControlPanel },
      { id: "connectors", label: "Conectores e webhooks", hint: "n8n, Make, Zapier e CRM", Panel: ConnectorsPanel },
      { id: "intelligence", label: "Inteligência", hint: "75 blocos de cérebros", Panel: IntelligencePanel },
      { id: "search", label: "Busca", hint: "Código, comandos e versões", Panel: SearchPanel },
      { id: "security", label: "Segurança", hint: "Audit log e transferências", Panel: SecurityPanel },
      { id: "economics", label: "Economia", hint: "Custos e consumo", Panel: EconomicsPanel },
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
  const defaultTab = ALL_ITEMS[0]!.id;
  const [selectedTab, setSelectedTab] = useState<string | null>(initialTab ?? null);
  const activeTab = selectedTab ?? defaultTab;
  const activeItem = ALL_ITEMS.find((i) => i.id === activeTab) ?? ALL_ITEMS[0]!;
  const Panel = activeItem.Panel;

  const activeGroup =
    CONSOLE_GROUPS.find((g) => g.items.some((i) => i.id === activeTab))?.group ??
    CONSOLE_GROUPS[0]!.group;
  const [openGroup, setOpenGroup] = useState<string>(activeGroup);

  useEffect(() => setOpenGroup(activeGroup), [activeGroup]);

  return (
    <div className={cn("flex min-h-0 w-full flex-col gap-4 sm:flex-row", className)}>
      {/* Navegação vertical: categorias empilhadas de cima para baixo */}
      <nav
        className={cn(
          "flex w-full flex-col gap-2 sm:w-64",
          selectedTab !== null && "hidden sm:flex"
        )}
      >
        {CONSOLE_GROUPS.map((g) => {
          const open = openGroup === g.group;
          return (
            <div key={g.group} className="w-full overflow-hidden border-b border-border/50">
              <Button variant="ghost"
                type="button"
                onClick={() => setOpenGroup(open ? "" : g.group)}
                className="flex h-auto w-full items-center justify-between gap-2 px-3 py-3 text-left"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {g.group}
                </span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
              </Button>
              {open && (
                <div className="flex w-full flex-col gap-1 border-t border-border/40 p-2">
                  {g.items.map((i) => (
                    <Button variant="ghost"
                      key={i.id}
                      type="button"
                      onClick={() => setSelectedTab(i.id)}
                      className={cn(
                        "block h-auto w-full rounded-lg border px-3 py-3 text-left transition",
                        activeTab === i.id
                          ? "border-primary/40 bg-primary/12 text-foreground"
                          : "border-border/50 bg-background/40 text-muted-foreground hover:bg-muted/40",
                      )}
                    >
                      <div className="text-xs font-medium">{i.label}</div>
                      <div className="truncate text-[10px] text-muted-foreground/70">{i.hint}</div>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <section
        className={cn(
          "min-w-0 w-full flex-1",
          selectedTab === null && "hidden sm:block"
        )}
      >
        <header className="mb-3 border-b border-border/50 pb-2">
          <Button variant="ghost"
            type="button"
            onClick={() => setSelectedTab(null)}
            className="mb-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground sm:hidden"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Voltar para Configurações
          </Button>
          <h2 className="text-base font-semibold">{activeItem.label}</h2>
          <p className="text-xs text-muted-foreground">{activeItem.hint}</p>
        </header>
        <Suspense fallback={<LoadingState label="Carregando painel…" />}>
          <Panel projectId={projectId} />
        </Suspense>
      </section>
    </div>
  );
}


export default ProjectConsoleView;
