import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Webhook, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionResult, AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
import { exportProject, projectEcosystem, saveProjectAutomation, saveProjectWebhook } from "@/lib/project-intelligence-phase3.functions";

export default function AutomationsPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const eco = useRpcQuery<any>(["console", projectId, "ecosystem"], projectEcosystem, { projectId });
  const addHook = useRpcAction<{ projectId: string; url: string; events: string[] }>(saveProjectWebhook);
  const addAuto = useRpcAction<{ projectId: string; name: string; trigger: string; actions: Record<string, any>[] }>(saveProjectAutomation);
  const exp = useRpcAction<{ projectId: string }>(exportProject);

  const [url, setUrl] = useState("");
  const [events, setEvents] = useState("deploy.completed");
  const [autoName, setAutoName] = useState("");
  const [trigger, setTrigger] = useState("deploy.completed");

  const refresh = () => qc.invalidateQueries({ queryKey: ["console", projectId, "ecosystem"] });

  return (
    <Panel title="Automações" description="Webhooks assinados, automações trigger→condição→ação, integrações e exportação.">
      <Block title="Novo webhook" right={<Webhook className="h-4 w-4 text-muted-foreground" />}>
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-endpoint.com/hook" />
          <Input value={events} onChange={(e) => setEvents(e.target.value)} placeholder="evento1,evento2" />
          <Button
            size="sm"
            className="gap-1"
            disabled={!url.trim() || addHook.isPending}
            onClick={() =>
              addHook.mutate(
                { projectId, url: url.trim(), events: events.split(",").map((e) => e.trim()).filter(Boolean) },
                { onSuccess: () => { toast.success("Webhook criado"); setUrl(""); refresh(); }, onError: (e) => toast.error(e.message) },
              )
            }
          >
            <Plus className="h-3.5 w-3.5" /> Criar
          </Button>
        </div>
      </Block>

      <Block title="Nova automação" right={<Zap className="h-4 w-4 text-muted-foreground" />}>
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <Input value={autoName} onChange={(e) => setAutoName(e.target.value)} placeholder="Nome da automação" />
          <Input value={trigger} onChange={(e) => setTrigger(e.target.value)} placeholder="gatilho" />
          <Button
            size="sm"
            className="gap-1"
            disabled={!autoName.trim() || addAuto.isPending}
            onClick={() =>
              addAuto.mutate(
                { projectId, name: autoName.trim(), trigger: trigger.trim(), actions: [{ type: "notify" }] },
                { onSuccess: () => { toast.success("Automação criada"); setAutoName(""); refresh(); }, onError: (e) => toast.error(e.message) },
              )
            }
          >
            <Plus className="h-3.5 w-3.5" /> Criar
          </Button>
        </div>
      </Block>

      <AsyncArea query={eco}>
        {(d: any) => (
          <div className="space-y-3">
            <Block title="Webhooks">
              {d.webhooks?.length ? (
                <div className="space-y-2">
                  {d.webhooks.map((w: any) => (
                    <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{w.url}</div>
                        <div className="text-muted-foreground truncate">{(w.events ?? []).join(", ")} · segredo armazenado com segurança</div>
                      </div>
                      <StatusPill status={normalizeStatus(w.active === false ? "fail" : "pass")} label={w.active === false ? "inativo" : "ativo"} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum webhook cadastrado.</p>
              )}
            </Block>

            <Block title="Automações e execuções">
              {d.automations?.length ? (
                <div className="space-y-2 text-xs">
                  {d.automations.map((a: any) => (
                    <div key={a.id} className="rounded-md border border-border/50 p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">{a.name}</span>
                        <StatusPill status={normalizeStatus(a.active === false ? "fail" : "pass")} label={a.trigger} />
                      </div>
                      <DataView value={{ condicoes: a.conditions, acoes: a.actions, execucoes: a.runs ?? a.run_count ?? null }} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhuma automação cadastrada.</p>
              )}
            </Block>

            <Block title="Integrações"><div className="text-xs"><DataView value={d.integrations} /></div></Block>

            <Block
              title="Exportação"
              right={
                <Button size="sm" variant="outline" className="gap-1" disabled={exp.isPending} onClick={() => exp.mutate({ projectId })}>
                  <Download className="h-3.5 w-3.5" /> Exportar projeto
                </Button>
              }
            >
              <div className="text-xs"><DataView value={d.exports} /></div>
              {(exp.data || exp.isPending || exp.error) && <ActionResult mutation={exp} />}
            </Block>

            <RawDetails value={d} />
          </div>
        )}
      </AsyncArea>
    </Panel>
  );
}
