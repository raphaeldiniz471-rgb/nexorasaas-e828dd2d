import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AsyncArea, Block, EmptyState, Metric, Panel, useRpcQuery } from "@/components/project-console/shared";
import { workspaceReports } from "@/lib/workspace/infra.functions";
import { exportWorkspace, workspaceSearch } from "@/lib/workspace/workspace.functions";
import { useWorkspace } from "@/lib/workspace/context";

export default function WorkspaceReportsPanel({ workspaceId }: { workspaceId: string }) {
  const { allows } = useWorkspace();
  const q = useRpcQuery<any>(["workspace", workspaceId, "reports"], workspaceReports, { workspaceId, days: 30 });
  const search = useServerFn(workspaceSearch);
  const doExport = useServerFn(exportWorkspace);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  async function runSearch() {
    if (term.trim().length < 2) return;
    setBusy(true);
    try {
      setResults(await search({ data: { workspaceId, term } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Busca indisponível.");
    } finally {
      setBusy(false);
    }
  }

  async function runExport() {
    setBusy(true);
    try {
      const payload = await doExport({ data: { workspaceId } });
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `workspace-${workspaceId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exportação concluída.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível exportar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Relatórios, busca e exportação"
      description="Números reais dos últimos 30 dias e busca em todo o workspace."
      actions={allows("data.export") ? (
        <Button variant="outline" className="gap-2" onClick={runExport} disabled={busy}>
          <Download className="h-4 w-4" /> Exportar dados
        </Button>
      ) : undefined}
    >
      <Block title="Busca global">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void runSearch(); }}
            placeholder="Projetos, biblioteca, clientes, atividade…"
            className="sm:flex-1"
          />
          <Button className="gap-2" onClick={runSearch} disabled={busy || term.trim().length < 2}>
            <Search className="h-4 w-4" /> Buscar
          </Button>
        </div>
        {results && (
          <div className="space-y-2 pt-2">
            {(["projects", "library", "clients", "activity"] as const).map((k) => (
              <div key={k}>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k}</div>
                {(results[k] ?? []).length === 0 ? (
                  <div className="text-xs text-muted-foreground">nenhum resultado</div>
                ) : (
                  <div className="space-y-1">
                    {(results[k] ?? []).map((r: any) => (
                      <div key={r.id} className="rounded-md border border-border/50 bg-muted/10 p-2 text-xs">
                        {r.name ?? r.target_label ?? r.action ?? r.id}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Block>

      <AsyncArea query={q}>
        {(d: any) => (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Metric label="Projetos" value={d.projects.total} />
              <Metric label="Criados (30d)" value={d.projects.created} />
              <Metric label="Publicados (30d)" value={d.projects.published} />
              <Metric label="Arquivados" value={d.projects.archived} />
              <Metric label="Na lixeira" value={d.projects.trashed} />
            </div>
            <Block title="Atividade por tipo (30d)">
              {d.activityByAction.length === 0 ? <EmptyState>Nenhuma atividade no período.</EmptyState> : (
                <div className="space-y-1">
                  {d.activityByAction.map((a: any) => (
                    <div key={a.action} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-muted-foreground">{a.action}</span>
                      <span className="tabular-nums font-medium">{a.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
