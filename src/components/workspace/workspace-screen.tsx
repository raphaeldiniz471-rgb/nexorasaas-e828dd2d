import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { LoadingState, EmptyState } from "@/components/project-console/shared";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace/context";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { cn } from "@/lib/utils";

const OverviewPanel = lazy(() => import("@/components/workspace/panels/overview"));
const ProjectsPanel = lazy(() => import("@/components/workspace/panels/projects"));
const TeamPanel = lazy(() => import("@/components/workspace/panels/team"));
const CreditsPanel = lazy(() => import("@/components/workspace/panels/credits"));
const KnowledgePanel = lazy(() => import("@/components/workspace/panels/knowledge"));
const LibraryPanel = lazy(() => import("@/components/workspace/panels/library"));
const CollabPanel = lazy(() => import("@/components/workspace/panels/collab"));
const InfraPanel = lazy(() => import("@/components/workspace/panels/infra"));
const GovernancePanel = lazy(() => import("@/components/workspace/panels/governance"));
const ReportsPanel = lazy(() => import("@/components/workspace/panels/reports"));
const SettingsPanel = lazy(() => import("@/components/workspace/panels/settings"));

type Item = { id: string; label: string; hint: string; Panel: React.ComponentType<{ workspaceId: string }> };

const GROUPS: { group: string; items: Item[] }[] = [
  {
    group: "Espaço de trabalho",
    items: [
      { id: "overview", label: "Visão geral", hint: "Estado real do espaço agora", Panel: OverviewPanel },
      { id: "projects", label: "Projetos", hint: "Ativos, favoritos, arquivo e lixeira", Panel: ProjectsPanel },
      { id: "settings", label: "Configurações", hint: "Identidade, propriedade e exclusão", Panel: SettingsPanel },
    ],
  },
  {
    group: "Pessoas",
    items: [
      { id: "team", label: "Equipe e permissões", hint: "Convites, funções e o que cada uma pode", Panel: TeamPanel },
      { id: "collab", label: "Colaboração", hint: "Comentários, links e avisos", Panel: CollabPanel },
    ],
  },
  {
    group: "Recursos",
    items: [
      { id: "credits", label: "Créditos e custos", hint: "Saldo, consumo e histórico", Panel: CreditsPanel },
      { id: "knowledge", label: "IA e conhecimento", hint: "O que a IA sabe sobre você", Panel: KnowledgePanel },
      { id: "library", label: "Biblioteca e clientes", hint: "Materiais, mídias e carteira", Panel: LibraryPanel },
    ],
  },
  {
    group: "Infraestrutura",
    items: [
      { id: "infra", label: "Domínios e automações", hint: "Domínios, integrações e rotinas", Panel: InfraPanel },
      { id: "reports", label: "Relatórios e busca", hint: "Números, busca global e exportação", Panel: ReportsPanel },
    ],
  },
  {
    group: "Governança",
    items: [
      { id: "governance", label: "Atividade e auditoria", hint: "Histórico simples e registro técnico", Panel: GovernancePanel },
    ],
  },
];

const ALL = GROUPS.flatMap((g) => g.items);

export const Route = createFileRoute("/_authenticated/workspace")({
  head: () => ({
    meta: [
      { title: "Workspace do IA Builder | Nexora" },
      { name: "description", content: "Gerencie projetos, equipe, créditos, domínios e automações do seu espaço de trabalho no Nexora." },
      { property: "og:title", content: "Workspace do IA Builder | Nexora" },
      { property: "og:description", content: "Projetos, equipe, créditos, domínios, automações e auditoria em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <WorkspaceProvider>
      <WorkspaceScreen />
    </WorkspaceProvider>
  ),
});

function WorkspaceScreen() {
  const { active, activeId, isLoading, error } = useWorkspace();
  const [selected, setSelected] = useState<string | null>(null);
  const activeTab = selected ?? ALL[0]!.id;
  const item = ALL.find((i) => i.id === activeTab) ?? ALL[0]!;
  const activeGroup = GROUPS.find((g) => g.items.some((i) => i.id === activeTab))?.group ?? GROUPS[0]!.group;
  const [openGroup, setOpenGroup] = useState(activeGroup);

  useEffect(() => setOpenGroup(activeGroup), [activeGroup]);

  const Panel = item.Panel;

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Workspace</h1>
          <p className="text-xs text-muted-foreground">
            Tudo do seu espaço: projetos, pessoas, créditos, domínios e histórico.
          </p>
        </div>
        <WorkspaceSwitcher />
      </header>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {isLoading && !active && <LoadingState label="Abrindo seu workspace…" />}

      {!isLoading && !activeId && !error && (
        <EmptyState>Você ainda não tem um workspace. Crie o primeiro no seletor acima.</EmptyState>
      )}

      {activeId && (
        <div className="flex min-h-0 w-full flex-col gap-4 sm:flex-row">
          <nav className={cn("flex w-full flex-col gap-2 sm:w-64", selected !== null && "hidden sm:flex")}>
            {GROUPS.map((g) => {
              const open = openGroup === g.group;
              return (
                <div key={g.group} className="w-full overflow-hidden rounded-xl border border-border/50 bg-muted/10">
                  <button
                    type="button"
                    onClick={() => setOpenGroup(open ? "" : g.group)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.group}</span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
                  </button>
                  {open && (
                    <div className="flex w-full flex-col gap-1 border-t border-border/40 p-2">
                      {g.items.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => setSelected(i.id)}
                          className={cn(
                            "block w-full rounded-lg border px-3 py-2 text-left transition",
                            activeTab === i.id
                              ? "border-primary/40 bg-primary/12 text-foreground"
                              : "border-border/50 bg-background/40 text-muted-foreground hover:bg-muted/40",
                          )}
                        >
                          <div className="text-xs font-medium">{i.label}</div>
                          <div className="truncate text-[10px] text-muted-foreground/70">{i.hint}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <section className={cn("min-w-0 w-full flex-1", selected === null && "hidden sm:block")}>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="mb-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground sm:hidden"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Voltar para o menu
            </button>
            <Suspense fallback={<LoadingState label="Carregando painel…" />}>
              <Panel workspaceId={activeId} />
            </Suspense>
          </section>
        </div>
      )}
    </div>
  );
}
