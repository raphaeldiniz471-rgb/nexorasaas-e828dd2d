import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, AlertTriangle, CheckCircle2, Loader2, RefreshCw, ShieldAlert, Wrench, Zap, Undo2, FlaskConical, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  healthAmIAdmin, healthDashboard, healthRunCheck, healthListErrors, healthGetError,
  healthFixError, healthFixAll, healthRunTests, healthListLog, healthListBackups, healthRestoreBackup,
} from "@/lib/health.functions";

export const Route = createFileRoute("/_authenticated/saude-nexora")({
  component: SaudeNexora,
  head: () => ({ meta: [{ title: "Saúde da Nexora" }, { name: "robots", content: "noindex" }] }),
});

const SEV_COLOR: Record<string, string> = {
  low: "bg-slate-500/20 text-slate-300",
  medium: "bg-amber-500/20 text-amber-300",
  high: "bg-orange-500/20 text-orange-300",
  critical: "bg-red-500/20 text-red-300",
};
const STATUS_DOT: Record<string, string> = {
  healthy: "bg-emerald-500", warning: "bg-amber-500", critical: "bg-red-500", unknown: "bg-slate-500",
};

function SaudeNexora() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const amI = useServerFn(healthAmIAdmin);
  const dash = useServerFn(healthDashboard);
  const runCheck = useServerFn(healthRunCheck);
  const listErr = useServerFn(healthListErrors);
  const getErr = useServerFn(healthGetError);
  const fixErr = useServerFn(healthFixError);
  const fixAll = useServerFn(healthFixAll);
  const runTests = useServerFn(healthRunTests);
  const listLog = useServerFn(healthListLog);
  const listBk = useServerFn(healthListBackups);
  const restore = useServerFn(healthRestoreBackup);

  const admin = useQuery({ queryKey: ["health-admin"], queryFn: () => amI() });
  useEffect(() => {
    if (admin.data && !admin.data.isAdmin) {
      toast.error("Acesso restrito");
      navigate({ to: "/dashboard" });
    }
  }, [admin.data, navigate]);

  const dashboard = useQuery({
    queryKey: ["health-dash"],
    queryFn: () => dash(),
    refetchInterval: 30_000,
    enabled: !!admin.data?.isAdmin,
  });
  const [filterStatus, setFilterStatus] = useState("open");
  const [filterSev, setFilterSev] = useState("all");
  const [filterMod, setFilterMod] = useState("all");
  const errors = useQuery({
    queryKey: ["health-errors", filterStatus, filterSev, filterMod],
    queryFn: () => listErr({ data: { status: filterStatus, severity: filterSev, module: filterMod } }),
    enabled: !!admin.data?.isAdmin,
  });
  const log = useQuery({ queryKey: ["health-log"], queryFn: () => listLog(), enabled: !!admin.data?.isAdmin });
  const backups = useQuery({ queryKey: ["health-backups"], queryFn: () => listBk(), enabled: !!admin.data?.isAdmin });

  const [openErrId, setOpenErrId] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ["health-err-detail", openErrId],
    queryFn: () => getErr({ data: { id: openErrId! } }),
    enabled: !!openErrId,
  });

  const checkMut = useMutation({
    mutationFn: () => runCheck(),
    onSuccess: () => { toast.success("Diagnóstico concluído"); qc.invalidateQueries({ queryKey: ["health-dash"] }); qc.invalidateQueries({ queryKey: ["health-errors"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const fixOneMut = useMutation({
    mutationFn: (id: string) => fixErr({ data: { id } }),
    onSuccess: (r) => { toast[r.ok ? "success" : "warning"](r.detail); qc.invalidateQueries({ queryKey: ["health-errors"] }); qc.invalidateQueries({ queryKey: ["health-dash"] }); qc.invalidateQueries({ queryKey: ["health-err-detail"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const fixAllMut = useMutation({
    mutationFn: () => fixAll({ data: { confirm: true } }),
    onSuccess: (r) => { toast.success(`Corrigidos ${r.success} | Falhas ${r.failed} | Ignorados ${r.skipped}`); qc.invalidateQueries(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const testsMut = useMutation({
    mutationFn: () => runTests(),
    onSuccess: (r) => { toast.success(`Testes: ${r.filter((t) => t.ok).length}/${r.length} OK`); },
    onError: (e: Error) => toast.error(e.message),
  });
  const restoreMut = useMutation({
    mutationFn: (id: string) => restore({ data: { id } }),
    onSuccess: () => { toast.success("Backup restaurado"); qc.invalidateQueries(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const [confirmText, setConfirmText] = useState("");

  if (admin.isLoading || !admin.data) {
    return <div className="grid place-items-center p-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (!admin.data.isAdmin) return null;

  const d = dashboard.data;
  const globalBadge = d?.global ?? "unknown";
  const globalLabel = { healthy: "🟢 Sistema Saudável", warning: "🟡 Atenção Necessária", critical: "🔴 Problemas Críticos", unknown: "⚪ Sem dados" }[globalBadge];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Activity className="h-6 w-6 text-primary" /> Saúde da Nexora</h1>
          <p className="text-sm text-muted-foreground">Centro de monitoramento, diagnóstico e correção 24/7</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => testsMut.mutate()} disabled={testsMut.isPending}>
            <FlaskConical className="h-4 w-4 mr-2" /> Rodar Testes
          </Button>
          <Button onClick={() => checkMut.mutate()} disabled={checkMut.isPending}>
            {checkMut.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />} Rodar Diagnóstico
          </Button>
        </div>
      </div>

      <Tabs defaultValue="dashboard">
        <TabsList className="flex-wrap">
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="errors">Erros</TabsTrigger>
          <TabsTrigger value="modules">Módulos</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
          <TabsTrigger value="backups">Backups</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-3xl">{globalLabel}</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Stat label="Erros abertos" value={d?.totals.openErrors ?? 0} />
              <Stat label="Resolvidos" value={d?.totals.resolvedErrors ?? 0} />
              <Stat label="Críticos" value={d?.totals.critical ?? 0} />
              <Stat label="Tempo médio fix" value={formatMs(d?.totals.avgFixMs ?? 0)} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Erros Recentes</CardTitle></CardHeader>
            <CardContent>
              {(d?.recent ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Nenhum erro recente.</p> :
                <ul className="space-y-2">
                  {d!.recent.map((e) => (
                    <li key={e.id} className="flex items-center justify-between border-b border-border/40 pb-2">
                      <div><div className="font-medium">{e.title}</div><div className="text-xs text-muted-foreground">{e.module_key} · {new Date(e.occurred_at).toLocaleString()}</div></div>
                      <Badge className={SEV_COLOR[e.severity]}>{e.severity}</Badge>
                    </li>
                  ))}
                </ul>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          <div className="flex gap-2 flex-wrap items-center justify-between">
            <div className="flex gap-2 flex-wrap">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos status</SelectItem>
                  <SelectItem value="open">Abertos</SelectItem>
                  <SelectItem value="investigating">Investigando</SelectItem>
                  <SelectItem value="resolved">Resolvidos</SelectItem>
                  <SelectItem value="ignored">Ignorados</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterSev} onValueChange={setFilterSev}>
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas severidades</SelectItem>
                  <SelectItem value="low">Baixo</SelectItem>
                  <SelectItem value="medium">Médio</SelectItem>
                  <SelectItem value="high">Alto</SelectItem>
                  <SelectItem value="critical">Crítico</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterMod} onValueChange={setFilterMod}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos módulos</SelectItem>
                  {(d?.modules ?? []).map((m) => <SelectItem key={m.key} value={m.key}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive"><Zap className="h-4 w-4 mr-2" /> Resolver Todos os Problemas</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-400" /> Confirmação obrigatória</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação cria um backup completo e tenta corrigir apenas erros marcados como seguros. Nenhuma alteração será feita em <strong>usuários, créditos, pagamentos, assinaturas ou permissões</strong>. Digite <code>CONFIRMAR</code> para prosseguir.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="CONFIRMAR" />
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={() => setConfirmText("")}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction disabled={confirmText !== "CONFIRMAR" || fixAllMut.isPending} onClick={() => { fixAllMut.mutate(); setConfirmText(""); }}>
                    Executar correção em massa
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Severidade</TableHead><TableHead>Título</TableHead><TableHead>Módulo</TableHead><TableHead>Tipo</TableHead><TableHead>Status</TableHead><TableHead>Quando</TableHead><TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(errors.data ?? []).map((e) => (
                    <TableRow key={e.id} className="cursor-pointer" onClick={() => setOpenErrId(e.id)}>
                      <TableCell><Badge className={SEV_COLOR[e.severity]}>{e.severity}</Badge></TableCell>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell>{e.module_key}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{e.type}</TableCell>
                      <TableCell>{e.status}</TableCell>
                      <TableCell className="text-xs">{new Date(e.occurred_at).toLocaleString()}</TableCell>
                      <TableCell onClick={(ev) => ev.stopPropagation()}>
                        {e.status !== "resolved" && (
                          <Button size="sm" variant="outline" onClick={() => fixOneMut.mutate(e.id)} disabled={fixOneMut.isPending}>
                            <Wrench className="h-3.5 w-3.5 mr-1" /> Resolver
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(errors.data ?? []).length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8 flex items-center justify-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Nenhum erro nesse filtro</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(d?.modules ?? []).map((m) => (
              <Card key={m.key}>
                <CardContent className="p-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[m.status]}`} />
                    <span className="font-semibold">{m.name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">Categoria: {m.category}</div>
                  <div className="text-xs">Status: <strong>{m.status}</strong></div>
                  <div className="text-xs">Latência: {m.latency_ms ?? "-"} ms</div>
                  <div className="text-xs text-muted-foreground">Última checagem: {m.last_check_at ? new Date(m.last_check_at).toLocaleString() : "nunca"}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader><CardTitle>Histórico permanente</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Quando</TableHead><TableHead>Ação</TableHead><TableHead>Módulo</TableHead><TableHead>Resultado</TableHead><TableHead>Detalhes</TableHead></TableRow></TableHeader>
                <TableBody>
                  {(log.data ?? []).map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs">{new Date(l.created_at).toLocaleString()}</TableCell>
                      <TableCell>{l.action}</TableCell>
                      <TableCell>{l.module_key ?? "-"}</TableCell>
                      <TableCell><Badge variant={l.result === "success" ? "default" : "destructive"}>{l.result}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-md truncate">{JSON.stringify(l.details ?? l.tests ?? {})}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="backups">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Quando</TableHead><TableHead>Escopo</TableHead><TableHead>Restaurado em</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {(backups.data ?? []).map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="text-xs">{new Date(b.created_at).toLocaleString()}</TableCell>
                      <TableCell>{b.scope}</TableCell>
                      <TableCell className="text-xs">{b.restored_at ? new Date(b.restored_at).toLocaleString() : "-"}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => restoreMut.mutate(b.id)} disabled={restoreMut.isPending}>
                          <Undo2 className="h-3.5 w-3.5 mr-1" /> Restaurar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(backups.data ?? []).length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">Sem backups ainda</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={!!openErrId} onOpenChange={(o) => !o && setOpenErrId(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{detail.data?.error?.title ?? "Detalhes"}</SheetTitle>
            <SheetDescription>{detail.data?.error?.module_key} · {detail.data?.error?.type}</SheetDescription>
          </SheetHeader>
          {detail.data?.error && (
            <div className="space-y-3 mt-4 text-sm">
              <Row label="Severidade"><Badge className={SEV_COLOR[detail.data.error.severity]}>{detail.data.error.severity}</Badge></Row>
              <Row label="Status">{detail.data.error.status}</Row>
              <Row label="Mensagem">{detail.data.error.message ?? "-"}</Row>
              <Row label="Causa provável">{detail.data.error.suggested_cause ?? "-"}</Row>
              <Row label="Impacto">{detail.data.error.impact ?? "-"}</Row>
              <Row label="Solução sugerida">{detail.data.error.suggested_fix ?? "-"}</Row>
              <Row label="Auto-corrigível">{detail.data.error.auto_fixable ? "Sim" : "Não (revisão manual)"}</Row>
              <Row label="Arquivo">{detail.data.error.file_path ?? "-"}</Row>
              <Row label="Função">{detail.data.error.function_name ?? "-"}</Row>
              <Row label="Ocorrências">{detail.data.error.occurrences}</Row>
              <div className="pt-2">
                <Button className="w-full" onClick={() => fixOneMut.mutate(detail.data!.error!.id)} disabled={fixOneMut.isPending || detail.data.error.status === "resolved"}>
                  <Wrench className="h-4 w-4 mr-2" /> Resolver Erro
                </Button>
                <p className="text-xs text-muted-foreground mt-2 flex items-start gap-1"><ShieldCheck className="h-3.5 w-3.5 mt-0.5 text-emerald-500" /> Cria backup antes. Nunca altera usuários, créditos, pagamentos, assinaturas ou permissões.</p>
              </div>
              {(detail.data.log ?? []).length > 0 && (
                <div className="pt-3 border-t border-border/40">
                  <div className="font-semibold mb-2">Tentativas anteriores</div>
                  <ul className="space-y-1 text-xs">
                    {detail.data.log.map((l) => (
                      <li key={l.id} className="flex justify-between"><span>{new Date(l.created_at).toLocaleString()}</span><span>{l.action} · {l.result}</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return <div><div className="text-xs text-muted-foreground">{label}</div><div className="text-2xl font-bold">{value}</div></div>;
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-4"><span className="text-muted-foreground">{label}</span><span className="text-right">{children}</span></div>;
}
function formatMs(ms: number) {
  if (!ms) return "-";
  const s = Math.round(ms / 1000);
  if (s < 60) return s + "s";
  const m = Math.floor(s / 60); return `${m}m ${s % 60}s`;
}
