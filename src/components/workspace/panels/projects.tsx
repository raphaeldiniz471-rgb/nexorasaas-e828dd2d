import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Archive, ArchiveRestore, Star, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AsyncArea, Block, EmptyState, Panel, useRpcQuery } from "@/components/project-console/shared";
import { listWorkspaceProjects, purgeWorkspaceProject, trashWorkspaceProject, updateWorkspaceProject } from "@/lib/workspace/projects.functions";
import { can } from "@/lib/workspace/permissions";
import { useWorkspace } from "@/lib/workspace/context";

const SCOPES = [
  { id: "active", label: "Ativos" },
  { id: "favorites", label: "Favoritos" },
  { id: "archived", label: "Arquivados" },
  { id: "trash", label: "Lixeira" },
] as const;

export default function WorkspaceProjectsPanel({ workspaceId }: { workspaceId: string }) {
  const [scope, setScope] = useState<(typeof SCOPES)[number]["id"]>("active");
  const [term, setTerm] = useState("");
  const qc = useQueryClient();
  const { role } = useWorkspace();
  const update = useServerFn(updateWorkspaceProject);
  const trash = useServerFn(trashWorkspaceProject);
  const purge = useServerFn(purgeWorkspaceProject);

  const q = useRpcQuery<any>(["workspace", workspaceId, "projects", scope, term], listWorkspaceProjects, {
    workspaceId, scope, term: term || undefined,
  });

  const canWrite = role ? can(role, "project.update") : false;
  const canDelete = role ? can(role, "project.delete") : false;

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      await qc.invalidateQueries({ predicate: (x) => x.queryKey[0] === "workspace" });
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    }
  }

  return (
    <Panel
      title="Projetos"
      description="Todos os projetos deste workspace, com favoritos, arquivo e lixeira reais."
      actions={
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar por nome…"
          className="h-9 w-full sm:w-56"
        />
      }
    >
      <div className="flex flex-wrap gap-2">
        {SCOPES.map((s) => (
          <Button key={s.id} size="sm" variant={scope === s.id ? "default" : "outline"} onClick={() => setScope(s.id)}>
            {s.label}
          </Button>
        ))}
      </div>

      <AsyncArea query={q} isEmpty={(d: any) => !d.projects.length} emptyLabel="Nenhum projeto aqui ainda.">
        {(d: any) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {d.projects.map((p: any) => (
              <Block key={p.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{p.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      atualizado em {new Date(p.updatedAt).toLocaleDateString("pt-BR")}
                    </div>
                  </div>
                  {p.isFavorite && <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />}
                </div>
                <div className="flex flex-wrap gap-1">
                  {p.status && <Badge variant="outline" className="text-[10px]">{p.status}</Badge>}
                  {p.category && <Badge variant="outline" className="text-[10px]">{p.category}</Badge>}
                  {p.tags.map((t: string) => (
                    <Badge key={t} variant="secondary" className="text-[10px]">{t}</Badge>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {scope !== "trash" && (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/ai-builder" search={{ projeto: p.id } as never}>Abrir</Link>
                    </Button>
                  )}
                  {canWrite && scope !== "trash" && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => run(() => update({ data: { workspaceId, projectId: p.id, isFavorite: !p.isFavorite } }), p.isFavorite ? "Removido dos favoritos." : "Adicionado aos favoritos.")}>
                        <Star className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => run(() => update({ data: { workspaceId, projectId: p.id, isArchived: !p.isArchived } }), p.isArchived ? "Projeto restaurado." : "Projeto arquivado.")}>
                        {p.isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                      </Button>
                    </>
                  )}
                  {canDelete && scope !== "trash" && (
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => trash({ data: { workspaceId, projectId: p.id } }), "Projeto movido para a lixeira.")}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  {canDelete && scope === "trash" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => run(() => trash({ data: { workspaceId, projectId: p.id, restore: true } }), "Projeto restaurado.")}>
                        <Undo2 className="mr-1 h-4 w-4" /> Restaurar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => {
                          if (!window.confirm(`Excluir “${p.name}” definitivamente? Esta ação não pode ser desfeita.`)) return;
                          void run(() => purge({ data: { workspaceId, projectId: p.id } }), "Projeto excluído definitivamente.");
                        }}
                      >
                        <Trash2 className="mr-1 h-4 w-4" /> Excluir
                      </Button>
                    </>
                  )}
                </div>
              </Block>
            ))}
            {!canWrite && <EmptyState>Você pode visualizar, mas não alterar projetos com sua função atual.</EmptyState>}
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
