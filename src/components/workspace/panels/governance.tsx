import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AsyncArea, Block, EmptyState, Metric, Panel, StatusPill, normalizeStatus, useRpcQuery } from "@/components/project-console/shared";
import { workspaceActivity, workspaceAudit } from "@/lib/workspace/collab.functions";
import { workspaceSecurity } from "@/lib/workspace/infra.functions";
import { useWorkspace } from "@/lib/workspace/context";

const TABS = [
  { id: "activity", label: "Atividade" },
  { id: "audit", label: "Auditoria" },
  { id: "security", label: "Segurança" },
] as const;

const ACTION_LABEL: Record<string, string> = {
  "workspace.created": "criou o workspace",
  "project.updated": "atualizou um projeto",
  "project.archived": "arquivou um projeto",
  "project.restored": "restaurou um projeto",
  "project.trashed": "moveu um projeto para a lixeira",
  "team.invited": "convidou uma pessoa",
  "team.joined": "entrou no workspace",
  "team.member_removed": "removeu uma pessoa",
  "knowledge.updated": "atualizou o conhecimento da IA",
  "library.created": "adicionou um item na biblioteca",
  "library.updated": "atualizou um item da biblioteca",
  "client.created": "cadastrou um cliente",
  "client.updated": "atualizou um cliente",
  "comment.created": "comentou em um projeto",
  "automation.created": "criou uma automação",
  "automation.updated": "atualizou uma automação",
};

export default function WorkspaceGovernancePanel({ workspaceId }: { workspaceId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("activity");
  const { allows } = useWorkspace();
  const canAudit = allows("audit.view");

  const activity = useRpcQuery<any>(["workspace", workspaceId, "activity"], workspaceActivity, { workspaceId }, tab === "activity");
  const audit = useRpcQuery<any>(["workspace", workspaceId, "audit"], workspaceAudit, { workspaceId }, tab === "audit" && canAudit);
  const security = useRpcQuery<any>(["workspace", workspaceId, "security"], workspaceSecurity, { workspaceId }, tab === "security" && canAudit);

  return (
    <Panel title="Atividade, auditoria e segurança" description="O que aconteceu (linguagem simples) e o registro técnico completo.">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.id} size="sm" variant={tab === t.id ? "default" : "outline"} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "activity" && (
        <AsyncArea query={activity} isEmpty={(d: any) => !d.items.length} emptyLabel="Nada aconteceu neste workspace ainda.">
          {(d: any) => (
            <div className="space-y-2">
              {d.items.map((a: any) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                  <div className="min-w-0 text-sm">
                    <span className="font-medium">{a.actorName ?? "Alguém"}</span>{" "}
                    <span className="text-muted-foreground">{ACTION_LABEL[a.action] ?? a.action}</span>
                    {a.targetLabel && <span> — {a.targetLabel}</span>}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{new Date(a.at).toLocaleString("pt-BR")}</div>
                </div>
              ))}
            </div>
          )}
        </AsyncArea>
      )}

      {tab === "audit" && (!canAudit ? (
        <EmptyState>Sua função atual não permite ver a auditoria técnica.</EmptyState>
      ) : (
        <AsyncArea query={audit} isEmpty={(d: any) => !d.items.length} emptyLabel="Nenhum registro de auditoria ainda.">
          {(d: any) => (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Quando</th>
                    <th className="px-2 py-2 font-medium">Categoria</th>
                    <th className="px-2 py-2 font-medium">Evento</th>
                    <th className="px-2 py-2 font-medium">Recurso</th>
                    <th className="px-2 py-2 font-medium">Resultado</th>
                    <th className="px-2 py-2 font-medium">Gravidade</th>
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((r: any) => (
                    <tr key={r.id} className="border-t border-border/40">
                      <td className="py-2 pr-3 whitespace-nowrap">{new Date(r.created_at).toLocaleString("pt-BR")}</td>
                      <td className="px-2 py-2">{r.category}</td>
                      <td className="px-2 py-2">{r.event}</td>
                      <td className="px-2 py-2 max-w-[200px] truncate">{r.resource_id ?? r.resource ?? "—"}</td>
                      <td className="px-2 py-2">{r.outcome}</td>
                      <td className="px-2 py-2"><StatusPill status={normalizeStatus(r.severity === "info" ? "pass" : r.severity)} label={String(r.severity).toUpperCase()} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AsyncArea>
      ))}

      {tab === "security" && (!canAudit ? (
        <EmptyState>Sua função atual não permite ver a segurança do workspace.</EmptyState>
      ) : (
        <AsyncArea query={security}>
          {(d: any) => (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Administradores" value={d.adminCount} hint="pessoas com poder total sobre o espaço" />
                <Metric label="Links abertos" value={d.openShares.length} hint="links de visualização válidos" />
                <Metric label="Convites pendentes" value={d.pendingInvites.length} hint="acessos ainda não aceitos" />
              </div>
              <Block title="Eventos sensíveis">
                {d.events.length === 0 ? (
                  <EmptyState>Nenhum evento sensível registrado.</EmptyState>
                ) : (
                  <div className="space-y-2">
                    {d.events.map((e: any) => (
                      <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3 text-xs">
                        <span className="min-w-0 truncate">{e.category} · {e.event}</span>
                        <span className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px]">{e.severity}</Badge>
                          {new Date(e.created_at).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
            </div>
          )}
        </AsyncArea>
      ))}
    </Panel>
  );
}
