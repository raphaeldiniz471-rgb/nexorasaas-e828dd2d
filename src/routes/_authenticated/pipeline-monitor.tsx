import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Activity, CheckCircle2, XCircle, Wrench, Timer, Brain, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { getPipelineDashboard } from "@/lib/pipeline-monitor.functions";
import { ownerCheck } from "@/lib/owner.functions";
import { seedBrainKnowledgeFn } from "@/lib/brain-seed.functions";

export const Route = createFileRoute("/_authenticated/pipeline-monitor")({
  component: PipelineMonitor,
  head: () => ({ meta: [{ title: "Pipeline Monitor — Nexora" }, { name: "robots", content: "noindex" }] }),
});

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function PipelineMonitor() {
  const checkFn = useServerFn(ownerCheck);
  const check = useQuery({ queryKey: ["owner-check"], queryFn: () => checkFn() });
  const dashFn = useServerFn(getPipelineDashboard);
  const seedFn = useServerFn(seedBrainKnowledgeFn);
  const [lastSeed, setLastSeed] = useState<{ brains: number; blocks: number; templates: number; patterns: number; components: number; skipped: number; at: string } | null>(null);
  const seedMut = useMutation({
    mutationFn: () => seedFn({ data: {} }),
    onSuccess: (stats) => {
      setLastSeed({ ...stats, at: new Date().toLocaleString("pt-BR") });
      toast.success(`Seed concluído: ${stats.blocks} blocks, ${stats.templates} templates, ${stats.patterns} patterns.`);
    },
    onError: (e: Error) => toast.error(`Falha no seed: ${e.message}`),
  });
  const q = useQuery({
    queryKey: ["pipeline-dashboard"],
    queryFn: () => dashFn(),
    enabled: !!check.data?.isOwner,
    refetchInterval: 15000,
  });

  if (check.isLoading || q.isLoading) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!check.data?.isOwner) {
    return <div className="p-8 text-sm text-muted-foreground">Área restrita ao proprietário.</div>;
  }
  const d = q.data;
  if (!d) return null;

  const cards = [
    { label: "Execuções", value: d.total, icon: Activity },
    { label: "Aprovação 1ª tentativa", value: pct(d.firstPassApprovalRate), icon: CheckCircle2 },
    { label: "Sucesso do Auto Repair", value: pct(d.repairSuccessRate), icon: Wrench },
    { label: "Tempo médio", value: `${d.avgDurationMs} ms`, icon: Timer },
    { label: "Bloqueios", value: d.blocked, icon: XCircle },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold">Pipeline Monitor</h1>
          <p className="text-sm text-muted-foreground">Monitoramento e aprendizado do pipeline de geração.</p>
        </div>
        <Button onClick={() => seedMut.mutate()} disabled={seedMut.isPending} className="gap-2">
          {seedMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {seedMut.isPending ? "Semeando cérebros..." : "Executar Seed dos Cérebros"}
        </Button>
      </div>

      {lastSeed && (
        <Card className="p-4 border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Brain className="h-4 w-4 text-emerald-600" />
            Último seed: {lastSeed.at}
          </div>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
            <div><div className="text-muted-foreground">Cérebros</div><div className="text-lg font-semibold">{lastSeed.brains}</div></div>
            <div><div className="text-muted-foreground">Blocks</div><div className="text-lg font-semibold">{lastSeed.blocks}</div></div>
            <div><div className="text-muted-foreground">Templates</div><div className="text-lg font-semibold">{lastSeed.templates}</div></div>
            <div><div className="text-muted-foreground">Patterns</div><div className="text-lg font-semibold">{lastSeed.patterns}</div></div>
            <div><div className="text-muted-foreground">Components</div><div className="text-lg font-semibold">{lastSeed.components}</div></div>
            <div><div className="text-muted-foreground">Idempotentes</div><div className="text-lg font-semibold">{lastSeed.skipped}</div></div>
          </div>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <c.icon className="h-4 w-4" /> {c.label}
            </div>
            <div className="mt-2 text-2xl font-semibold">{c.value}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <h2 className="font-medium mb-3">Ranking por Nicho</h2>
          <Table>
            <TableHeader><TableRow><TableHead>Nicho</TableHead><TableHead>Total</TableHead><TableHead>Aprov.</TableHead><TableHead>Bloq.</TableHead></TableRow></TableHeader>
            <TableBody>
              {d.byNiche.map((n) => (
                <TableRow key={n.niche}>
                  <TableCell>{n.niche}</TableCell>
                  <TableCell>{n.total}</TableCell>
                  <TableCell className="text-emerald-600">{n.approved}</TableCell>
                  <TableCell className="text-red-600">{n.blocked}</TableCell>
                </TableRow>
              ))}
              {!d.byNiche.length && <TableRow><TableCell colSpan={4} className="text-muted-foreground text-sm">Sem dados.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Card>

        <Card className="p-4">
          <h2 className="font-medium mb-3">Erros mais frequentes</h2>
          <Table>
            <TableHeader><TableRow><TableHead>Código</TableHead><TableHead className="text-right">Ocorrências</TableHead></TableRow></TableHeader>
            <TableBody>
              {d.topErrors.map((e) => (
                <TableRow key={e.code}>
                  <TableCell><Badge variant="destructive">{e.code}</Badge></TableCell>
                  <TableCell className="text-right">{e.count}</TableCell>
                </TableRow>
              ))}
              {!d.topErrors.length && <TableRow><TableCell colSpan={2} className="text-muted-foreground text-sm">Nenhum erro registrado.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="font-medium mb-3">Execuções recentes</h2>
        <Table>
          <TableHeader><TableRow>
            <TableHead>Quando</TableHead><TableHead>Nicho</TableHead><TableHead>Status</TableHead>
            <TableHead>Erro</TableHead><TableHead>Reparo</TableHead><TableHead className="text-right">Tempo</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {d.recent.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
                <TableCell>{r.niche ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant={r.status === "APPROVED" ? "default" : "destructive"}>{r.status}</Badge>
                </TableCell>
                <TableCell className="text-xs">{r.error_code ?? "—"}</TableCell>
                <TableCell>{r.repaired ? "sim" : "não"}</TableCell>
                <TableCell className="text-right">{r.duration_ms} ms</TableCell>
              </TableRow>
            ))}
            {!d.recent.length && <TableRow><TableCell colSpan={6} className="text-muted-foreground text-sm">Nenhuma execução registrada.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
