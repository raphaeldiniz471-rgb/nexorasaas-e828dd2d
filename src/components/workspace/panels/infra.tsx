import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Play, Plus, Trash2, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AsyncArea, Block, EmptyState, Metric, Panel, StatusPill, normalizeStatus, useRpcQuery } from "@/components/project-console/shared";
import {
  deleteWorkspaceAutomation, deleteWorkspaceWebhook, listWorkspaceAutomations,
  runWorkspaceAutomation, saveWorkspaceAutomation, saveWorkspaceWebhook,
  testWorkspaceWebhook, workspaceDomains, workspaceIntegrations,
} from "@/lib/workspace/infra.functions";
import { useWorkspace } from "@/lib/workspace/context";

const TABS = [
  { id: "domains", label: "Domínios" },
  { id: "integrations", label: "Integrações" },
  { id: "automations", label: "Automações" },
] as const;

export default function WorkspaceInfraPanel({ workspaceId }: { workspaceId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("domains");
  const qc = useQueryClient();
  const { allows } = useWorkspace();

  const domains = useRpcQuery<any>(["workspace", workspaceId, "domains"], workspaceDomains, { workspaceId }, tab === "domains");
  const integrations = useRpcQuery<any>(["workspace", workspaceId, "integrations"], workspaceIntegrations, { workspaceId }, tab === "integrations" && allows("integration.manage"));
  const automations = useRpcQuery<any>(["workspace", workspaceId, "automations"], listWorkspaceAutomations, { workspaceId }, tab === "automations");

  const saveHook = useServerFn(saveWorkspaceWebhook);
  const delHook = useServerFn(deleteWorkspaceWebhook);
  const testHook = useServerFn(testWorkspaceWebhook);
  const saveAuto = useServerFn(saveWorkspaceAutomation);
  const delAuto = useServerFn(deleteWorkspaceAutomation);
  const runAuto = useServerFn(runWorkspaceAutomation);

  const [hookName, setHookName] = useState("");
  const [hookUrl, setHookUrl] = useState("");
  const [autoName, setAutoName] = useState("");
  const [autoTrigger, setAutoTrigger] = useState("project_published");
  const [autoAction, setAutoAction] = useState("notify_team");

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
    <Panel title="Domínios, integrações e automações" description="A infraestrutura ligada aos projetos deste workspace.">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button key={t.id} size="sm" variant={tab === t.id ? "default" : "outline"} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "domains" && (
        <AsyncArea query={domains}>
          {(d: any) => (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Domínios" value={d.summary.total} />
                <Metric label="Ativos" value={d.summary.active} hint="com certificado válido" />
                <Metric label="Em configuração" value={d.summary.pending} hint="aguardando propagação/verificação" />
              </div>
              {d.domains.length === 0 ? (
                <EmptyState>Nenhum domínio ligado aos projetos deste workspace.</EmptyState>
              ) : (
                <div className="space-y-2">
                  {d.domains.map((dm: any) => (
                    <div key={dm.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{dm.domain}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {dm.projectName ?? "sem projeto"} · certificado {dm.ssl_status ?? "—"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {dm.is_primary && <Badge variant="outline" className="text-[10px]">principal</Badge>}
                        <StatusPill status={normalizeStatus(dm.status)} label={String(dm.status).toUpperCase()} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">
                Compra, conexão e configuração automática continuam na aba Domínios do Nexora.
              </p>
            </div>
          )}
        </AsyncArea>
      )}

      {tab === "integrations" && (!allows("integration.manage") ? (
        <EmptyState>Sua função atual não permite gerenciar integrações.</EmptyState>
      ) : (
        <AsyncArea query={integrations}>
          {(d: any) => (
            <div className="space-y-3">
              <Block title="Nova integração (envio de eventos)">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={hookName} onChange={(e) => setHookName(e.target.value)} placeholder="Nome" className="sm:w-40" />
                  <Input value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} placeholder="https://destino/webhook" className="sm:flex-1" />
                  <Button
                    className="gap-2"
                    disabled={!hookName.trim() || !hookUrl.trim()}
                    onClick={() => run(async () => {
                      await saveHook({ data: { workspaceId, name: hookName, url: hookUrl, events: ["project.published", "automation.run"] } });
                      setHookName(""); setHookUrl("");
                    }, "Integração criada.")}
                  >
                    <Plus className="h-4 w-4" /> Adicionar
                  </Button>
                </div>
              </Block>

              <Block title={`Integrações (${d.webhooks.length})`}>
                {d.webhooks.length === 0 ? <EmptyState>Nenhuma integração configurada.</EmptyState> : (
                  <div className="space-y-2">
                    {d.webhooks.map((h: any) => (
                      <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{h.name}</div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {h.url} {h.last_called_at ? `· último envio ${new Date(h.last_called_at).toLocaleString("pt-BR")} (${h.last_status ?? "?"})` : "· nunca usado"}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="outline" className="gap-1" onClick={() => run(async () => {
                            const r = await testHook({ data: { workspaceId, id: h.id } });
                            if (!r.ok) throw new Error(r.message);
                          }, "Teste entregue com sucesso.")}>
                            <Zap className="h-3.5 w-3.5" /> Testar
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => delHook({ data: { workspaceId, id: h.id } }), "Integração removida.")}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Block>

              <Block title={`Chaves de API (${d.apiKeys.length})`}>
                {d.apiKeys.length === 0 ? <EmptyState>Nenhuma chave de API criada.</EmptyState> : (
                  <div className="space-y-2">
                    {d.apiKeys.map((k: any) => (
                      <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3 text-xs">
                        <span className="truncate">{k.name} · {k.key_prefix}…{k.last4}</span>
                        <Badge variant="outline" className="text-[10px]">{k.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
            </div>
          )}
        </AsyncArea>
      ))}

      {tab === "automations" && (
        <AsyncArea query={automations}>
          {(d: any) => (
            <div className="space-y-3">
              {allows("automation.manage") && (
                <Block title="Nova automação">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input value={autoName} onChange={(e) => setAutoName(e.target.value)} placeholder="Nome" className="sm:flex-1" />
                    <Select value={autoTrigger} onValueChange={setAutoTrigger}>
                      <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="project_published">Quando um projeto é publicado</SelectItem>
                        <SelectItem value="project_created">Quando um projeto é criado</SelectItem>
                        <SelectItem value="manual">Somente manual</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={autoAction} onValueChange={setAutoAction}>
                      <SelectTrigger className="sm:w-44"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="notify_team">Avisar a equipe</SelectItem>
                        <SelectItem value="call_webhook">Chamar uma integração</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      className="gap-2"
                      disabled={!autoName.trim()}
                      onClick={() => run(async () => {
                        await saveAuto({ data: { workspaceId, name: autoName, triggerType: autoTrigger, actionType: autoAction } });
                        setAutoName("");
                      }, "Automação criada.")}
                    >
                      <Plus className="h-4 w-4" /> Criar
                    </Button>
                  </div>
                </Block>
              )}

              {d.automations.length === 0 ? <EmptyState>Nenhuma automação neste workspace.</EmptyState> : (
                <div className="space-y-2">
                  {d.automations.map((a: any) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{a.name}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {a.trigger_type} → {a.action_type}
                          {a.last_run_at ? ` · última execução ${new Date(a.last_run_at).toLocaleString("pt-BR")}` : " · nunca executada"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={!!a.enabled}
                          disabled={!allows("automation.manage")}
                          onCheckedChange={(v) => run(() => saveAuto({ data: { workspaceId, id: a.id, name: a.name, triggerType: a.trigger_type, actionType: a.action_type, config: a.config, enabled: v } }), v ? "Automação ativada." : "Automação pausada.")}
                        />
                        {allows("automation.manage") && (
                          <>
                            <Button size="sm" variant="outline" className="gap-1" onClick={() => run(() => runAuto({ data: { workspaceId, id: a.id } }), "Automação executada.")}>
                              <Play className="h-3.5 w-3.5" /> Executar
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => run(() => delAuto({ data: { workspaceId, id: a.id } }), "Automação removida.")}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Block title="Últimas execuções">
                {d.runs.length === 0 ? <EmptyState>Nenhuma execução registrada.</EmptyState> : (
                  <div className="space-y-2">
                    {d.runs.map((r: any) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3 text-xs">
                        <span className="min-w-0 truncate">{r.detail ?? "—"}</span>
                        <span className="flex items-center gap-2">
                          <StatusPill status={normalizeStatus(r.status)} label={String(r.status).toUpperCase()} />
                          {new Date(r.created_at).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Block>
            </div>
          )}
        </AsyncArea>
      )}
    </Panel>
  );
}
