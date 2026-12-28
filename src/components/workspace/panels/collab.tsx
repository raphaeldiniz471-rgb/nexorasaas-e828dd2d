import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Link2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AsyncArea, Block, EmptyState, Panel, useRpcQuery } from "@/components/project-console/shared";
import {
  createWorkspaceComment, createWorkspaceShare, deleteWorkspaceComment,
  listWorkspaceComments, listWorkspaceShares, markWorkspaceNotifications,
  resolveWorkspaceComment, revokeWorkspaceShare, workspaceNotifications,
} from "@/lib/workspace/collab.functions";
import { useWorkspace } from "@/lib/workspace/context";

const TABS = [
  { id: "comments", label: "Comentários" },
  { id: "shares", label: "Compartilhamento" },
  { id: "notifications", label: "Notificações" },
] as const;

export default function WorkspaceCollabPanel({ workspaceId }: { workspaceId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("comments");
  const [projectId, setProjectId] = useState<string>("");
  const [body, setBody] = useState("");
  const qc = useQueryClient();
  const { allows } = useWorkspace();

  const comments = useRpcQuery<any>(["workspace", workspaceId, "comments"], listWorkspaceComments, { workspaceId }, tab === "comments");
  const shares = useRpcQuery<any>(["workspace", workspaceId, "shares"], listWorkspaceShares, { workspaceId }, tab === "shares");
  const notifications = useRpcQuery<any>(["workspace", workspaceId, "notifications"], workspaceNotifications, { workspaceId }, tab === "notifications");

  const addComment = useServerFn(createWorkspaceComment);
  const resolve = useServerFn(resolveWorkspaceComment);
  const delComment = useServerFn(deleteWorkspaceComment);
  const addShare = useServerFn(createWorkspaceShare);
  const revoke = useServerFn(revokeWorkspaceShare);
  const markRead = useServerFn(markWorkspaceNotifications);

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
    <Panel title="Colaboração" description="Comentários por projeto, links de visualização e seus avisos.">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.id} size="sm" variant={tab === t.id ? "default" : "outline"} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "comments" && (
        <AsyncArea query={comments}>
          {(d: any) => (
            <div className="space-y-3">
              {allows("comment.create") && (
                <Block title="Novo comentário">
                  <div className="flex flex-col gap-2">
                    <Select value={projectId} onValueChange={setProjectId}>
                      <SelectTrigger><SelectValue placeholder="Escolha o projeto" /></SelectTrigger>
                      <SelectContent>
                        {d.projects.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escreva seu comentário…" className="sm:flex-1" />
                      <Button
                        className="gap-2"
                        disabled={!projectId || !body.trim()}
                        onClick={() => run(async () => { await addComment({ data: { workspaceId, resourceId: projectId, body } }); setBody(""); }, "Comentário publicado.")}
                      >
                        <Send className="h-4 w-4" /> Publicar
                      </Button>
                    </div>
                  </div>
                </Block>
              )}
              {d.items.length === 0 ? (
                <EmptyState>Nenhum comentário neste workspace ainda.</EmptyState>
              ) : (
                <div className="space-y-2">
                  {d.items.map((c: any) => (
                    <Block key={c.id}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm">{c.body}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {c.authorName ?? "Membro"} · {new Date(c.created_at).toLocaleString("pt-BR")}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px]">{c.status === "resolved" ? "resolvido" : "aberto"}</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => run(() => resolve({ data: { workspaceId, id: c.id, resolved: c.status !== "resolved" } }), "Comentário atualizado.")}>
                          <Check className="h-3.5 w-3.5" /> {c.status === "resolved" ? "Reabrir" : "Resolver"}
                        </Button>
                        {c.author_id === d.userId && (
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => delComment({ data: { workspaceId, id: c.id } }), "Comentário excluído.")}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </Block>
                  ))}
                </div>
              )}
            </div>
          )}
        </AsyncArea>
      )}

      {tab === "shares" && (
        <AsyncArea query={shares}>
          {(d: any) => (
            <div className="space-y-3">
              {allows("share.manage") && (
                <Block title="Novo link de visualização">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Select value={projectId} onValueChange={setProjectId}>
                      <SelectTrigger className="sm:flex-1"><SelectValue placeholder="Escolha o projeto" /></SelectTrigger>
                      <SelectContent>
                        {d.projects.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button
                      className="gap-2"
                      disabled={!projectId}
                      onClick={() => run(async () => {
                        const s = await addShare({ data: { workspaceId, resourceId: projectId } });
                        if (s.previewToken) {
                          await navigator.clipboard?.writeText(`${window.location.origin}/preview/${s.previewToken}`).catch(() => {});
                        }
                      }, "Link criado e copiado.")}
                    >
                      <Link2 className="h-4 w-4" /> Criar link
                    </Button>
                  </div>
                </Block>
              )}
              {d.shares.length === 0 ? (
                <EmptyState>Nenhum link de visualização ativo.</EmptyState>
              ) : (
                <div className="space-y-2">
                  {d.shares.map((s: any) => {
                    const project = d.projects.find((p: any) => p.id === s.resource_id);
                    return (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm">{project?.name ?? "projeto removido"}</div>
                          <div className="text-[11px] text-muted-foreground">
                            criado em {new Date(s.created_at).toLocaleDateString("pt-BR")}
                            {s.revoked_at ? " · revogado" : s.expires_at ? ` · expira em ${new Date(s.expires_at).toLocaleDateString("pt-BR")}` : " · sem expiração"}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {project?.preview_token && !s.revoked_at && (
                            <Button size="sm" variant="outline" className="gap-1" onClick={() => { void navigator.clipboard?.writeText(`${window.location.origin}/preview/${project.preview_token}`); toast.success("Link copiado."); }}>
                              <Copy className="h-3.5 w-3.5" /> Copiar
                            </Button>
                          )}
                          {!s.revoked_at && allows("share.manage") && (
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => revoke({ data: { workspaceId, id: s.id } }), "Link revogado.")}>
                              Revogar
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </AsyncArea>
      )}

      {tab === "notifications" && (
        <AsyncArea query={notifications} isEmpty={(d: any) => !d.items.length} emptyLabel="Você não tem avisos neste workspace.">
          {(d: any) => (
            <div className="space-y-3">
              {d.unread > 0 && (
                <Button size="sm" variant="outline" onClick={() => run(() => markRead({ data: { workspaceId, all: true } }), "Avisos marcados como lidos.")}>
                  Marcar todos como lidos ({d.unread})
                </Button>
              )}
              <div className="space-y-2">
                {d.items.map((n: any) => (
                  <div key={n.id} className={`rounded-lg border p-3 ${n.read_at ? "border-border/50 bg-muted/10" : "border-primary/30 bg-primary/5"}`}>
                    <div className="text-sm font-medium">{n.title}</div>
                    {n.body && <div className="text-xs text-muted-foreground">{n.body}</div>}
                    <div className="text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString("pt-BR")}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </AsyncArea>
      )}
    </Panel>
  );
}
