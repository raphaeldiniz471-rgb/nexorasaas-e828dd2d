import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Mail, RefreshCw, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AsyncArea, Block, EmptyState, Panel, useRpcQuery } from "@/components/project-console/shared";
import {
  cancelWorkspaceInvite, changeWorkspaceMemberRole, inviteWorkspaceMember,
  listWorkspaceTeam, removeWorkspaceMember, resendWorkspaceInvite,
} from "@/lib/workspace/team.functions";
import { ASSIGNABLE_ROLES, CAPABILITY_LABEL, MATRIX, ROLE_LABEL, ROLE_ORDER, type WorkspaceRole } from "@/lib/workspace/permissions";
import { useWorkspace } from "@/lib/workspace/context";

export default function WorkspaceTeamPanel({ workspaceId }: { workspaceId: string }) {
  const qc = useQueryClient();
  const { allows } = useWorkspace();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("editor");
  const q = useRpcQuery<any>(["workspace", workspaceId, "team"], listWorkspaceTeam, { workspaceId });
  const invite = useServerFn(inviteWorkspaceMember);
  const resend = useServerFn(resendWorkspaceInvite);
  const cancel = useServerFn(cancelWorkspaceInvite);
  const changeRole = useServerFn(changeWorkspaceMemberRole);
  const remove = useServerFn(removeWorkspaceMember);
  const canManage = allows("team.manage");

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
    <Panel title="Equipe e permissões" description="Quem tem acesso a este workspace e o que cada função pode fazer.">
      {canManage && (
        <Block title="Convidar pessoa">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@exemplo.com" className="sm:flex-1" />
            <Select value={role} onValueChange={(v) => setRole(v as WorkspaceRole)}>
              <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              onClick={() =>
                run(async () => {
                  const inv = await invite({ data: { workspaceId, email, role } });
                  setEmail("");
                  await navigator.clipboard?.writeText(`${window.location.origin}/workspace/convite?token=${inv.token}`).catch(() => {});
                }, "Convite criado — o link foi copiado para você enviar.")
              }
              disabled={!email.trim()}
              className="gap-2"
            >
              <Mail className="h-4 w-4" /> Convidar
            </Button>
          </div>
        </Block>
      )}

      <AsyncArea query={q}>
        {(d: any) => (
          <div className="space-y-4">
            <Block title={`Pessoas (${d.members.length})`}>
              <div className="space-y-2">
                {d.members.map((m: any) => (
                  <div key={m.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{m.name ?? m.email ?? "Membro"}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{m.email ?? "e-mail não disponível"}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {m.isOwner || !canManage ? (
                        <Badge variant="outline">{ROLE_LABEL[m.role as WorkspaceRole]}</Badge>
                      ) : (
                        <>
                          <Select
                            value={m.role}
                            onValueChange={(v) => run(() => changeRole({ data: { workspaceId, memberId: m.id, role: v as WorkspaceRole } }), "Função atualizada.")}
                          >
                            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {ASSIGNABLE_ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (!window.confirm(`Remover ${m.email ?? "esta pessoa"} do workspace?`)) return;
                              void run(() => remove({ data: { workspaceId, memberId: m.id } }), "Pessoa removida.");
                            }}
                          >
                            <UserMinus className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Block>

            {canManage && (
              <Block title={`Convites pendentes (${d.invites.length})`}>
                {d.invites.length === 0 ? (
                  <EmptyState>Nenhum convite aguardando resposta.</EmptyState>
                ) : (
                  <div className="space-y-2">
                    {d.invites.map((i: any) => (
                      <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm">{i.email}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {ROLE_LABEL[i.role as WorkspaceRole]} · {i.status} · expira em {new Date(i.expires_at).toLocaleDateString("pt-BR")}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1"
                            onClick={() =>
                              run(async () => {
                                const inv = await resend({ data: { workspaceId, inviteId: i.id } });
                                await navigator.clipboard?.writeText(`${window.location.origin}/workspace/convite?token=${inv.token}`).catch(() => {});
                              }, "Novo link copiado.")
                            }
                          >
                            <Copy className="h-3.5 w-3.5" /> Link
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => run(() => cancel({ data: { workspaceId, inviteId: i.id } }), "Convite cancelado.")}>
                            <RefreshCw className="h-3.5 w-3.5" /> Cancelar
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
            )}

            <Block title="O que cada função pode fazer">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs">
                  <thead>
                    <tr className="text-left text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Permissão</th>
                      {ROLE_ORDER.map((r) => <th key={r} className="px-2 py-2 font-medium">{ROLE_LABEL[r]}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(CAPABILITY_LABEL).map((cap) => (
                      <tr key={cap} className="border-t border-border/40">
                        <td className="py-2 pr-3">{CAPABILITY_LABEL[cap as keyof typeof CAPABILITY_LABEL]}</td>
                        {ROLE_ORDER.map((r) => (
                          <td key={r} className="px-2 py-2">
                            {MATRIX[r].includes(cap as never) ? <span className="text-emerald-400">sim</span> : <span className="text-muted-foreground">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Block>
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
