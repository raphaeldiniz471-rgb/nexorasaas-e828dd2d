import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, Clock, Cpu, Loader2, RefreshCw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminGatewayMetrics } from "@/lib/admin-ai-gateway.functions";

export function AdminAiGatewayPanel() {
  const fn = useServerFn(adminGatewayMetrics);
  const [hours, setHours] = useState(24);
  const q = useQuery({
    queryKey: ["admin-gateway-metrics", hours],
    queryFn: () => fn({ data: { hours } }),
    refetchInterval: 30_000,
  });
  const m = q.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-semibold flex items-center gap-2"><Activity className="h-4 w-4" /> Nexora AI Gateway</h3>
          <p className="text-xs text-muted-foreground">Telemetria de chamadas, latência, erros e custo por provider.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(hours)} onValueChange={(v) => setHours(+v)}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Última hora</SelectItem>
              <SelectItem value="24">24 horas</SelectItem>
              <SelectItem value="72">3 dias</SelectItem>
              <SelectItem value="168">7 dias</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => q.refetch()}>
            <RefreshCw className={`h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {q.isLoading || !m ? (
        <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={<Cpu className="h-4 w-4" />} label="Chamadas" value={m.total.toLocaleString("pt-BR")} hint={`${m.rpm.toFixed(2)} RPM`} />
            <Stat icon={<AlertTriangle className="h-4 w-4" />} label="Taxa de erro" value={`${(m.errorRate * 100).toFixed(1)}%`} hint={`${m.errors} erros`} tone={m.errorRate > 0.1 ? "danger" : m.errorRate > 0.03 ? "warn" : "ok"} />
            <Stat icon={<Clock className="h-4 w-4" />} label="Latência p95" value={`${m.latency.p95} ms`} hint={`p50 ${m.latency.p50} · avg ${m.latency.avg}`} />
            <Stat icon={<Users className="h-4 w-4" />} label="Usuários ativos" value={m.topUsers.length.toString()} hint="Top 10 listados abaixo" />
          </div>

          <Section title="Providers / modelos">
            <Table head={["Provider", "Modelo", "Chamadas", "Erros", "Latência média", "Créditos"]}>
              {m.byProvider.map((p) => (
                <tr key={p.provider + p.model} className="border-t border-white/5">
                  <td className="px-3 py-2 text-sm">{p.provider}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{p.model}</td>
                  <td className="px-3 py-2 text-sm">{p.calls}</td>
                  <td className="px-3 py-2 text-sm">{p.errors > 0 ? <Badge variant="destructive">{p.errors}</Badge> : p.errors}</td>
                  <td className="px-3 py-2 text-sm">{p.avgLatency} ms</td>
                  <td className="px-3 py-2 text-sm">{p.credits}</td>
                </tr>
              ))}
            </Table>
          </Section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Por tipo de tarefa">
              <Table head={["Tarefa", "Chamadas", "Erros"]}>
                {m.byTask.map((t) => (
                  <tr key={t.task_type} className="border-t border-white/5">
                    <td className="px-3 py-2 text-sm">{t.task_type}</td>
                    <td className="px-3 py-2 text-sm">{t.calls}</td>
                    <td className="px-3 py-2 text-sm">{t.errors}</td>
                  </tr>
                ))}
              </Table>
            </Section>

            <Section title="Top usuários (créditos)">
              <Table head={["User", "Chamadas", "Créditos"]}>
                {m.topUsers.map((u) => (
                  <tr key={u.user_id} className="border-t border-white/5">
                    <td className="px-3 py-2 text-xs font-mono text-muted-foreground">{u.user_id.slice(0, 8)}…</td>
                    <td className="px-3 py-2 text-sm">{u.calls}</td>
                    <td className="px-3 py-2 text-sm">{u.credits}</td>
                  </tr>
                ))}
              </Table>
            </Section>
          </div>

          <Section title="Erros recentes">
            {m.recentErrors.length === 0 ? (
              <p className="text-sm text-muted-foreground px-3 py-4">Sem erros na janela selecionada.</p>
            ) : (
              <Table head={["Quando", "Provider", "Modelo", "Tarefa", "Tentativa", "Erro"]}>
                {m.recentErrors.map((e, i) => (
                  <tr key={i} className="border-t border-white/5">
                    <td className="px-3 py-2 text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("pt-BR")}</td>
                    <td className="px-3 py-2 text-sm">{e.provider}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{e.model}</td>
                    <td className="px-3 py-2 text-sm">{e.task_type}</td>
                    <td className="px-3 py-2 text-sm">{e.attempt}</td>
                    <td className="px-3 py-2 text-xs"><Badge variant="destructive">{e.error_code ?? "?"}</Badge></td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

function Stat({ icon, label, value, hint, tone = "ok" }: { icon: React.ReactNode; label: string; value: string; hint?: string; tone?: "ok" | "warn" | "danger" }) {
  const color = tone === "danger" ? "text-red-300" : tone === "warn" ? "text-amber-300" : "text-violet-300";
  return (
    <div className="card-premium rounded-2xl p-4">
      <div className={`flex items-center gap-2 text-xs ${color}`}>{icon}<span className="uppercase tracking-wide">{label}</span></div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card-premium rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 text-sm font-medium">{title}</div>
      {children}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left">
        <thead><tr className="bg-white/[0.02]">
          {head.map((h) => <th key={h} className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>)}
        </tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
