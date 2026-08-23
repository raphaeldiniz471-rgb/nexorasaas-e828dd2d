import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MessageSquarePlus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, useRpcAction, useRpcQuery } from "../shared";
import { commentOnProject, projectCollaboration, setProjectAccess } from "@/lib/project-intelligence-phase3.functions";

const ROLES = ["admin", "developer", "designer", "editor", "viewer"] as const;

export default function TeamPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const collab = useRpcQuery<any>(["console", projectId, "collab"], projectCollaboration, { projectId });
  const comment = useRpcAction<{ projectId: string; body: string }>(commentOnProject);
  const access = useRpcAction<{ projectId: string; memberId: string; role: any; revoke?: boolean }>(setProjectAccess);

  const [body, setBody] = useState("");
  const [memberId, setMemberId] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("viewer");
  const refresh = () => qc.invalidateQueries({ queryKey: ["console", projectId, "collab"] });

  return (
    <Panel title="Equipe" description="Membros, papéis, permissões, comentários, auditoria e timeline — o backend continua sendo a autoridade.">
      <Block title="Conceder acesso" right={<UserPlus className="h-4 w-4 text-muted-foreground" />}>
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <Input value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder="ID do usuário (uuid)" />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as any)}
            className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-sm outline-none"
          >
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <Button
            size="sm"
            disabled={!memberId.trim() || access.isPending}
            onClick={() =>
              access.mutate(
                { projectId, memberId: memberId.trim(), role },
                { onSuccess: () => { toast.success("Permissão aplicada"); setMemberId(""); refresh(); }, onError: (e) => toast.error(e.message) },
              )
            }
          >
            Aplicar
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">A permissão é validada pelo backend; a UI apenas reflete o resultado real.</p>
      </Block>

      <AsyncArea query={collab}>
        {(d: any) => (
          <div className="space-y-3">
            <Block title="Membros e permissões">
              {d.access?.length ? (
                <div className="space-y-2">
                  {d.access.map((a: any) => (
                    <div key={a.id ?? a.member_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{a.member_id ?? a.user_id}</div>
                        <div className="text-muted-foreground">{a.role}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill status="pass" label={a.role} />
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-rose-300"
                          disabled={access.isPending}
                          onClick={() =>
                            access.mutate(
                              { projectId, memberId: a.member_id ?? a.user_id, role: a.role, revoke: true },
                              { onSuccess: () => { toast.success("Acesso revogado"); refresh(); }, onError: (e) => toast.error(e.message) },
                            )
                          }
                        >
                          Revogar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum membro adicional neste projeto.</p>
              )}
            </Block>

            <Block title="Comentários" right={<MessageSquarePlus className="h-4 w-4 text-muted-foreground" />}>
              <Textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escreva um comentário para a equipe" />
              <Button
                size="sm"
                disabled={!body.trim() || comment.isPending}
                onClick={() =>
                  comment.mutate(
                    { projectId, body: body.trim() },
                    { onSuccess: () => { toast.success("Comentário publicado"); setBody(""); refresh(); }, onError: (e) => toast.error(e.message) },
                  )
                }
              >
                Publicar
              </Button>
              {d.comments?.length ? (
                <div className="space-y-2 pt-2">
                  {d.comments.slice(0, 20).map((c: any) => (
                    <div key={c.id} className="rounded-md border border-border/50 p-2 text-xs">
                      <div className="break-words">{c.body}</div>
                      <div className="text-[11px] text-muted-foreground">{c.created_at ? new Date(c.created_at).toLocaleString() : ""}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground pt-2">Nenhum comentário ainda.</p>
              )}
            </Block>

            <div className="grid gap-3 lg:grid-cols-2">
              <Block title="Times"><div className="text-xs"><DataView value={d.teams} /></div></Block>
              <Block title="Auditoria"><div className="text-xs"><DataView value={d.audits} /></div></Block>
            </div>

            <Block title="Timeline">
              <ul className="space-y-1 text-xs">
                {(d.timeline ?? []).slice(0, 25).map((t: any, i: number) => (
                  <li key={i} className="flex justify-between gap-2 border-b border-border/40 pb-1">
                    <span className="truncate">{t.title ?? t.action ?? t.kind}</span>
                    <span className="text-muted-foreground shrink-0">{t.at ? new Date(t.at).toLocaleString() : ""}</span>
                  </li>
                ))}
              </ul>
            </Block>

            <RawDetails value={d} />
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
