import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Play, Sparkles, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ActionResult, AsyncArea, Block, DataView, Panel, RawDetails, StatusPill, normalizeStatus, useRpcAction, useRpcQuery } from "../shared";
import { createRequirementWithTasks, getTaskGraph, moveTaskState, planProjectChange } from "@/lib/project-intelligence.functions";
import { runProjectMainBrainCycle } from "@/lib/project-intelligence-phase3.functions";

const NEXT_STATE: Record<string, string> = { planning: "building", building: "testing", testing: "completed" };

export default function BuildPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState("");

  const plan = useRpcAction<{ projectId: string; request: string }>(planProjectChange);
  const create = useRpcAction<{ projectId: string; prompt: string }>(createRequirementWithTasks);
  const cycle = useRpcAction<{ projectId: string; prompt?: string }>(runProjectMainBrainCycle);
  const move = useRpcAction<{ projectId: string; taskId: string; to: any }>(moveTaskState);
  const graph = useRpcQuery<any>(["console", projectId, "tasks"], getTaskGraph, { projectId });

  const refreshTasks = () => qc.invalidateQueries({ queryKey: ["console", projectId, "tasks"] });

  return (
    <Panel title="Construir" description="Main Brain: contexto → requisitos → arquitetura → impacto → tarefas → agentes → execução → testes → segurança → qualidade.">
      <Block title="Descreva a tarefa em linguagem natural">
        <Textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ex: adicionar exportação de relatório em PDF na área de clientes"
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="gap-1" disabled={prompt.trim().length < 3 || plan.isPending} onClick={() => plan.mutate({ projectId, request: prompt.trim() })}>
            <Sparkles className="h-3.5 w-3.5" /> Interpretar e planejar
          </Button>
          <Button
            size="sm"
            className="gap-1"
            disabled={prompt.trim().length < 3 || create.isPending}
            onClick={() =>
              create.mutate({ projectId, prompt: prompt.trim() }, { onSuccess: () => { toast.success("Requisito e tarefas criados"); refreshTasks(); } })
            }
          >
            <Play className="h-3.5 w-3.5" /> Criar requisito + tarefas
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="gap-1"
            disabled={cycle.isPending}
            onClick={() => cycle.mutate({ projectId, ...(prompt.trim() ? { prompt: prompt.trim() } : {}) }, { onSuccess: () => refreshTasks() })}
          >
            <Workflow className="h-3.5 w-3.5" /> Rodar ciclo completo do Main Brain
          </Button>
        </div>
      </Block>

      {(plan.isPending || plan.data || plan.error) && (
        <Block title="Interpretação, plano e impacto">
          <ActionResult mutation={plan}>
            {(d) => (
              <div className="space-y-3 text-xs">
                <DataView value={{ requisito: d.requirement?.data ?? d.requirement, plano: d.plan?.data ?? d.plan, impacto: d.impact?.data ?? d.impact }} />
              </div>
            )}
          </ActionResult>
        </Block>
      )}

      {(create.isPending || create.data || create.error) && (
        <Block title="Requisito criado"><ActionResult mutation={create} /></Block>
      )}

      {(cycle.isPending || cycle.data || cycle.error) && (
        <Block title="Ciclo do Main Brain">
          <ActionResult mutation={cycle}>
            {(run) => (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <StatusPill status={run.blocked ? "fail" : "pass"} label={run.blocked ? "BLOQUEADO" : "APROVADO"} />
                  <span className="text-muted-foreground">health score: {run.healthScore ?? "NOT MEASURED"}</span>
                </div>
                <ol className="space-y-1.5">
                  {run.stages?.map((s: any, i: number) => (
                    <li key={i} className="flex items-start justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium">{s.stage}</div>
                        <div className="text-muted-foreground break-words">{s.detail}</div>
                      </div>
                      <StatusPill status={normalizeStatus(s.status, s.status !== "skipped")} />
                    </li>
                  ))}
                </ol>
                {!!run.feedback?.length && (
                  <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2 text-xs">
                    {run.feedback.map((f: string, i: number) => <div key={i}>• {f}</div>)}
                  </div>
                )}
                <RawDetails value={run} />
              </div>
            )}
          </ActionResult>
        </Block>
      )}

      <Block title="Tarefas e agentes">
        <AsyncArea query={graph} isEmpty={(d: any) => !d?.graph?.tasks?.length} emptyLabel="Nenhuma tarefa criada para este projeto.">
          {(d: any) => (
            <div className="space-y-3">
              <div className="space-y-2">
                {d.graph.tasks.map((t: any) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{t.title}</div>
                      <div className="text-muted-foreground">{t.layer ?? t.agent ?? "—"} · {t.state ?? t.status}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={normalizeStatus(t.state ?? t.status)} label={t.state ?? t.status} />
                      {NEXT_STATE[t.state ?? t.status] && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={move.isPending}
                          onClick={() =>
                            move.mutate(
                              { projectId, taskId: t.id, to: NEXT_STATE[t.state ?? t.status] as any },
                              { onSuccess: () => { toast.success("Tarefa avançada"); refreshTasks(); }, onError: (e) => toast.error(e.message) },
                            )
                          }
                        >
                          → {NEXT_STATE[t.state ?? t.status]}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <RawDetails value={d.execution} label="Plano de execução dos agentes" />
            </div>
          )}
        </AsyncArea>
      </Block>
    </Panel>
  );
}
