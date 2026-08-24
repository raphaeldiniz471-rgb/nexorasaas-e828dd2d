import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GitCompare, History, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ActionResult, AsyncArea, Block, DataView, Panel, StatusPill, useRpcAction, useRpcQuery } from "../shared";
import { diffProjectVersions, listProjectVersionHistory, rollbackProjectVersion } from "@/lib/project-intelligence-phase2.functions";

export default function VersionsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const history = useRpcQuery<any>(["console", projectId, "versions"], listProjectVersionHistory, { projectId });
  const diff = useRpcAction<{ projectId: string; fromId: string; toId: string }>(diffProjectVersions);
  const rollback = useRpcAction<{ projectId: string; versionId: string }>(rollbackProjectVersion);
  const [confirmText, setConfirmText] = useState("");

  const versions: any[] = Array.isArray(history.data) ? history.data : (history.data?.versions ?? []);
  const current = versions[0];
  const previous = versions[1];

  return (
    <Panel title="Versões" description="Histórico real, diff entre versões e rollback com confirmação explícita.">
      <AsyncArea query={history} isEmpty={() => !versions.length} emptyLabel="Nenhuma versão registrada para este projeto.">
        {() => (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Block title="CURRENT VERSION" right={<StatusPill status="pass" label="ativa" />}>
                <div className="text-xs">
                  <div className="text-muted-foreground">{current?.created_at ? new Date(current.created_at).toLocaleString("pt-BR") : "—"}</div>
                  <div className="mt-1 line-clamp-3">{current?.prompt ?? "Versão inicial"}</div>
                </div>
              </Block>
              <Block title="PREVIOUS VERSION" right={<StatusPill status={previous ? "warning" : "not_measured"} label={previous ? "anterior" : "inexistente"} />}>
                <div className="text-xs">
                  <div className="text-muted-foreground">{previous?.created_at ? new Date(previous.created_at).toLocaleString("pt-BR") : "—"}</div>
                  <div className="mt-1 line-clamp-3">{previous?.prompt ?? "—"}</div>
                </div>
              </Block>
            </div>

            <Block
              title="CHANGES"
              right={
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={!current || !previous || diff.isPending}
                  onClick={() => diff.mutate({ projectId, fromId: previous.id, toId: current.id })}
                >
                  <GitCompare className="h-3.5 w-3.5" /> Comparar
                </Button>
              }
            >
              <ActionResult mutation={diff} />
            </Block>

            <Block title="RESTORE" right={<History className="h-4 w-4 text-muted-foreground" />}>
              <div className="space-y-2">
                {versions.map((v: any) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">v{v.version ?? v.number ?? "?"} · {v.id?.slice(0, 8)}</div>
                      <div className="text-muted-foreground">{v.created_at ? new Date(v.created_at).toLocaleString() : ""}</div>
                    </div>
                    {v.id !== current?.id && (
                      <AlertDialog onOpenChange={() => setConfirmText("")}>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="outline" className="gap-1 text-amber-300"><RotateCcw className="h-3.5 w-3.5" /> Restaurar</Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Rollback é uma ação potencialmente destrutiva</AlertDialogTitle>
                            <AlertDialogDescription>
                              O projeto voltará ao conteúdo desta versão. Digite <strong>RESTAURAR</strong> para confirmar.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <input
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value)}
                            placeholder="RESTAURAR"
                            className="w-full rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-sm outline-none"
                          />
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction
                              disabled={confirmText !== "RESTAURAR" || rollback.isPending}
                              onClick={() =>
                                rollback.mutate(
                                  { projectId, versionId: v.id },
                                  {
                                    onSuccess: () => { toast.success("Versão restaurada"); qc.invalidateQueries({ queryKey: ["console", projectId] }); },
                                    onError: (e) => toast.error(e.message),
                                  },
                                )
                              }
                            >
                              Restaurar versão
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                ))}
              </div>
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
