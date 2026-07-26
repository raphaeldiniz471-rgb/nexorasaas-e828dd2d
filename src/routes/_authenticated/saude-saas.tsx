import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listOperationalProjects } from "@/lib/saas-operations.functions";
import { getSaasHealth, runSaasEvolutionCycle } from "@/lib/saas-evolution.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/saude-saas")({
  head: () => ({
    meta: [
      { title: "Saúde e evolução dos SaaS · Nexora" },
      {
        name: "description",
        content:
          "Acompanhe estabilidade, satisfação, performance, uso dos módulos e recomendações de evolução dos SaaS publicados com dados reais.",
      },
      { property: "og:title", content: "Saúde e evolução dos SaaS · Nexora" },
      {
        property: "og:description",
        content: "Painel de saúde pós-publicação: erros, abandono, feedback por componente e evolução contínua.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SaasHealthPage,
});

const priorityTone: Record<string, string> = {
  critical: "bg-destructive/15 text-destructive",
  high: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  medium: "bg-primary/15 text-primary",
  low: "bg-muted text-muted-foreground",
};

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

function SaasHealthPage() {
  const listProjects = useServerFn(listOperationalProjects);
  const healthFn = useServerFn(getSaasHealth);
  const evolveFn = useServerFn(runSaasEvolutionCycle);
  const [selected, setSelected] = useState("");

  const projects = useQuery({ queryKey: ["health-projects"], queryFn: () => listProjects() });
  const current = useMemo(
    () => projects.data?.find((p) => p.projectId === selected) ?? projects.data?.[0],
    [projects.data, selected],
  );

  const health = useQuery({
    queryKey: ["saas-health", current?.projectId],
    enabled: Boolean(current),
    queryFn: () => healthFn({ data: { projectId: current!.projectId } }),
  });

  const evolution = useMutation({
    mutationFn: () => evolveFn({ data: { projectId: current!.projectId } }),
    onSuccess: (r) =>
      toast.success(
        r.decision === "EVOLVE"
          ? `${r.approved.length} melhoria(s) aprovada(s) para o próximo ciclo`
          : "Nenhuma melhoria aprovada com os dados atuais",
      ),
    onError: () => toast.error("Não foi possível rodar o ciclo de evolução."),
  });

  const h = health.data;
  const recs = evolution.data?.health.recommendations ?? h?.recommendations ?? [];
  const blocked = evolution.data?.blocked ?? [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Saúde e evolução dos SaaS</h1>
          <p className="text-sm text-muted-foreground">
            Apenas dados reais coletados no SaaS publicado. Sem sinal, sem número.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={current?.projectId ?? ""} onValueChange={setSelected}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Selecione o SaaS" />
            </SelectTrigger>
            <SelectContent>
              {(projects.data ?? []).map((p) => (
                <SelectItem key={p.projectId} value={p.projectId}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button disabled={!current || evolution.isPending} onClick={() => evolution.mutate()}>
            Rodar evolução
          </Button>
        </div>
      </header>

      {!current ? (
        <p className="text-sm text-muted-foreground">Nenhum SaaS publicado encontrado.</p>
      ) : !h ? (
        <p className="text-sm text-muted-foreground">Carregando saúde do SaaS…</p>
      ) : !h.hasRealData ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Ainda não há sinais reais coletados neste SaaS. Assim que usuários navegarem, avaliarem componentes
            ou ocorrerem erros, as métricas aparecem aqui.
          </CardContent>
        </Card>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Saúde geral" value={`${h.overallScore}`} hint="0 a 100" />
            <Metric
              label="Satisfação"
              value={h.userSatisfaction.score === null ? "sem dados" : `${h.userSatisfaction.score}%`}
              hint={`${h.userSatisfaction.positive} positivos · ${h.userSatisfaction.negative} negativos`}
            />
            <Metric
              label="Estabilidade"
              value={`${h.stability.errorCount} erro(s)`}
              hint={h.stability.errorRate === null ? "sem tráfego registrado" : `taxa ${Math.round(h.stability.errorRate * 100)}%`}
            />
            <Metric
              label="Performance"
              value={h.performance.averageMs === null ? "sem dados" : `${h.performance.averageMs} ms`}
              hint={`${h.performance.samples} amostras`}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-sm">Páginas mais acessadas</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {h.usageMetrics.mostUsed.length === 0 ? (
                  <p className="text-muted-foreground">Sem dados.</p>
                ) : (
                  h.usageMetrics.mostUsed.map((u) => (
                    <div key={u.target} className="flex justify-between">
                      <span>{u.target}</span>
                      <span className="text-muted-foreground">{u.views} acessos · {u.actions} ações</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Pontos de abandono</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {h.usageMetrics.abandonPoints.length === 0 ? (
                  <p className="text-muted-foreground">Sem abandono registrado.</p>
                ) : (
                  h.usageMetrics.abandonPoints.map((a) => (
                    <div key={a.target} className="flex justify-between">
                      <span>{a.target}</span>
                      <span className="text-muted-foreground">
                        {a.abandons} {a.rate === null ? "" : `· ${Math.round(a.rate * 100)}%`}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Feedback por componente</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {h.componentFeedback.length === 0 ? (
                  <p className="text-muted-foreground">Nenhum feedback recebido.</p>
                ) : (
                  h.componentFeedback.map((c) => (
                    <div key={c.component} className="flex justify-between gap-3">
                      <span>{c.component}</span>
                      <span className="text-muted-foreground">
                        👍 {c.positive} · 👎 {c.negative}
                        {c.topReasons.length ? ` — ${c.topReasons[0]}` : ""}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Problemas recorrentes</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {h.errors.length === 0 ? (
                  <p className="text-muted-foreground">Nenhum erro registrado.</p>
                ) : (
                  h.errors.map((e) => (
                    <div key={e.target} className="flex justify-between gap-3">
                      <span>{e.target}</span>
                      <span className="text-muted-foreground">{e.occurrences}x {e.lastMessage ?? ""}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Recomendações de evolução</h2>
            {recs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma recomendação: os dados atuais não indicam problema.
              </p>
            ) : (
              recs.map((r) => (
                <Card key={r.id}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{r.title}</span>
                      <Badge className={priorityTone[r.priority]}>{r.priority}</Badge>
                      <Badge variant="outline">{r.responsibleAgent}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{r.why}</p>
                    <ul className="list-disc pl-5 text-xs text-muted-foreground">
                      {r.evidence.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">Impacto esperado: {r.expectedImpact}</p>
                  </CardContent>
                </Card>
              ))
            )}

            {blocked.length ? (
              <Card>
                <CardHeader><CardTitle className="text-sm">Bloqueadas pela auditoria</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {blocked.map((b) => (
                    <div key={b.recommendation.id}>
                      <span className="font-medium">{b.recommendation.title}</span>
                      <p className="text-xs text-destructive">{b.audit.errors.join(" | ")}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </section>
        </>
      )}
    </main>
  );
}
