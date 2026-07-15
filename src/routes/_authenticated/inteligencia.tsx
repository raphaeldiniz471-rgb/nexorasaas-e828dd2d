import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brain, Activity, Zap, Sparkles, Users } from "lucide-react";
import { getIntelligenceMetrics } from "@/lib/intelligence-metrics.functions";

export const Route = createFileRoute("/_authenticated/inteligencia")({
  component: IntelligencePage,
  head: () => ({ meta: [{ title: "Nexora Intelligence Metrics" }, { name: "robots", content: "noindex" }] }),
});

function IntelligencePage() {
  const fn = useServerFn(getIntelligenceMetrics);
  const { data, isLoading, error } = useQuery({
    queryKey: ["intelligence-metrics"],
    queryFn: () => fn(),
    refetchInterval: 30_000,
  });

  if (isLoading) return <div className="p-10 text-center text-muted-foreground">Carregando métricas…</div>;
  if (error) return <div className="p-10 text-center text-red-400">Acesso restrito</div>;
  if (!data) return null;

  const { overview, topBrains, reputation, creativeJobs } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Brain className="h-6 w-6 text-primary" /> Nexora Intelligence Metrics</h1>
        <p className="text-sm text-muted-foreground">Autonomia real, qualidade, execuções e latência — últimos 7 dias</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric icon={<Zap className="h-4 w-4" />} label="Autonomia nativa" value={`${overview.nativeRate}%`} sub={`${overview.native}/${overview.total} execuções`} />
        <Metric icon={<Sparkles className="h-4 w-4" />} label="Qualidade média" value={overview.avgQuality.toFixed(3)} sub="0–1" />
        <Metric icon={<Activity className="h-4 w-4" />} label="Latência média" value={`${overview.avgLatencyMs}ms`} sub="por execução" />
        <Metric icon={<Brain className="h-4 w-4" />} label="Cérebros ativos" value={overview.brainsActive} sub={`${overview.evolutionCycles} ciclos evolutivos (30d)`} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle>Top cérebros por execução</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {topBrains.length === 0 && <p className="text-sm text-muted-foreground">Sem execuções.</p>}
            {topBrains.map((b) => (
              <div key={b.brain} className="flex items-center justify-between text-sm border-b border-border/40 pb-1.5">
                <span className="font-mono text-xs">{b.brain}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{b.count} execs</Badge>
                  <Badge className="bg-emerald-500/20 text-emerald-300">q {b.avgQuality.toFixed(2)}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Reputation ranking</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {reputation.length === 0 && <p className="text-sm text-muted-foreground">Sem dados de reputação ainda.</p>}
            {reputation.map((r) => (
              <div key={r.brain_name} className="flex items-center justify-between text-sm border-b border-border/40 pb-1.5">
                <span className="font-mono text-xs">{r.brain_name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">trust {Number(r.trust_score ?? 0).toFixed(2)}</Badge>
                  <Badge className="bg-emerald-500/20 text-emerald-300">q {Number(r.quality_score ?? 0).toFixed(2)}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle>Fila Creative Jobs (30d)</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-5 gap-2 text-center">
            <QueueStat label="queued" value={creativeJobs.queued} />
            <QueueStat label="pending" value={creativeJobs.pending} />
            <QueueStat label="processing" value={creativeJobs.processing} />
            <QueueStat label="done" value={creativeJobs.done} tone="ok" />
            <QueueStat label="failed" value={creativeJobs.failed} tone="err" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Aquisição</CardTitle></CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{overview.leads30d}</div>
            <div className="text-xs text-muted-foreground">Leads capturados nos últimos 30 dias</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Metric({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
        <div className="text-2xl font-bold mt-1">{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function QueueStat({ label, value, tone }: { label: string; value: number; tone?: "ok" | "err" }) {
  const color = tone === "ok" ? "text-emerald-400" : tone === "err" ? "text-red-400" : "text-foreground";
  return (
    <div>
      <div className={`text-xl font-bold ${color}`}>{value}</div>
      <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
    </div>
  );
}
