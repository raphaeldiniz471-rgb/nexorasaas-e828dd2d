import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Crown, Users, Sparkles, TrendingUp, DollarSign, Search, ShieldCheck, Loader2, Plus, Minus, UserCog, Bell, BarChart3, ScrollText, Download, Ban, Trash2, ExternalLink } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import {
  ownerCheck, ownerMetrics, ownerListUsers, ownerSetPlan, ownerSetRole, ownerAdjustCredits,
  ownerSeries, ownerAdminLog, ownerSuspendUser, ownerDeleteUser,
  type OwnerUserRow,
} from "@/lib/owner.functions";
import { useOwnerRealtime } from "@/hooks/use-owner-realtime";

export const Route = createFileRoute("/_authenticated/owner")({
  component: OwnerPanel,
  head: () => ({ meta: [{ title: "Painel do Dono — Nexora" }, { name: "robots", content: "noindex" }] }),
});

function OwnerPanel() {
  const navigate = useNavigate();
  const checkFn = useServerFn(ownerCheck);
  const check = useQuery({ queryKey: ["owner-check"], queryFn: () => checkFn() });

  if (check.isLoading) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!check.data?.isOwner) {
    if (typeof window !== "undefined") navigate({ to: "/dashboard", replace: true });
    return (
      <div className="grid place-items-center py-24">
        <Card className="p-8 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 font-semibold">Área restrita</h1>
          <p className="mt-1 text-sm text-muted-foreground">Este painel é exclusivo do dono da plataforma.</p>
        </Card>
      </div>
    );
  }
  return <OwnerContent />;
}

function OwnerContent() {
  const qc = useQueryClient();
  const metricsFn = useServerFn(ownerMetrics);
  const listFn = useServerFn(ownerListUsers);
  const setPlanFn = useServerFn(ownerSetPlan);
  const setRoleFn = useServerFn(ownerSetRole);
  const adjustFn = useServerFn(ownerAdjustCredits);
  const seriesFn = useServerFn(ownerSeries);
  const logFn = useServerFn(ownerAdminLog);
  const suspendFn = useServerFn(ownerSuspendUser);
  const deleteFn = useServerFn(ownerDeleteUser);

  const [q, setQ] = useState("");
  const [plan, setPlan] = useState<"all" | "free" | "pro">("all");
  const [role, setRole] = useState<"all" | "owner" | "admin" | "user">("all");
  const [days, setDays] = useState<number>(30);
  const [openUser, setOpenUser] = useState<OwnerUserRow | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; description: string; onConfirm: () => void } | null>(null);
  const feed = useOwnerRealtime(true);

  const metrics = useQuery({ queryKey: ["owner-metrics"], queryFn: () => metricsFn() });
  const users = useQuery({
    queryKey: ["owner-users", q, plan, role],
    queryFn: () => listFn({ data: { q, plan, role } }),
  });

  const refetchAll = () => {
    qc.invalidateQueries({ queryKey: ["owner-users"] });
    qc.invalidateQueries({ queryKey: ["owner-metrics"] });
  };

  const changePlan = async (userId: string, next: "free" | "pro") => {
    try { await setPlanFn({ data: { userId, plan: next } }); toast.success(`Plano alterado para ${next.toUpperCase()}`); refetchAll(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const changeRole = async (userId: string, next: "admin" | "user") => {
    try { await setRoleFn({ data: { userId, role: next } }); toast.success(next === "admin" ? "Promovido a admin" : "Cargo removido"); refetchAll(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const [adj, setAdj] = useState<{ userId: string; kind: "bonus" | "daily"; sign: 1 | -1; amount: string; reason: string } | null>(null);

  const rows = users.data?.rows ?? [];

  const cards = useMemo(() => {
    const m = metrics.data;
    return [
      { icon: Users, label: "Total de usuários", value: m?.total ?? "—" },
      { icon: TrendingUp, label: "Ativos hoje", value: m?.activeToday ?? "—" },
      { icon: Sparkles, label: "Novos hoje", value: m?.newToday ?? "—" },
      { icon: Sparkles, label: "Novos na semana", value: m?.newWeek ?? "—" },
      { icon: Sparkles, label: "Novos no mês", value: m?.newMonth ?? "—" },
      { icon: TrendingUp, label: "Últimos 6 meses", value: m?.new6m ?? "—" },
      { icon: TrendingUp, label: "Últimos 12 meses", value: m?.new12m ?? "—" },
      { icon: Crown, label: "Assinantes Pro", value: m?.pro ?? "—" },
      { icon: Users, label: "Usuários Free", value: m?.free ?? "—" },
      { icon: DollarSign, label: "Receita 30d (R$)", value: m ? m.monthlyRevenue.toFixed(2) : "—" },
    ];
  }, [metrics.data]);

  const series = useQuery({ queryKey: ["owner-series", days], queryFn: () => seriesFn({ data: { days } }) });
  const adminLog = useQuery({ queryKey: ["owner-admin-log"], queryFn: () => logFn() });

  const exportCsv = () => {
    const header = ["id", "email", "full_name", "plan", "role", "daily", "bonus", "total", "created_at", "last_sign_in_at"];
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [header.join(",")].concat(
      rows.map((r) => header.map((k) => escape((r as unknown as Record<string, unknown>)[k])).join(",")),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `nexora-usuarios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success(`${rows.length} usuários exportados`);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-amber-400/20 to-fuchsia-500/20 ring-1 ring-white/10">
          <Crown className="h-5 w-5 text-amber-300" />
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Painel do Dono</h1>
          <p className="text-xs text-muted-foreground">Controle total da plataforma Nexora.</p>
        </div>
        <Badge variant="outline" className="gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> Realtime</Badge>
      </header>

      <Tabs defaultValue="dashboard">
        <TabsList className="flex-wrap">
          <TabsTrigger value="dashboard"><TrendingUp className="mr-1 h-4 w-4" />Dashboard</TabsTrigger>
          <TabsTrigger value="users"><Users className="mr-1 h-4 w-4" />Usuários</TabsTrigger>
          <TabsTrigger value="feed"><Bell className="mr-1 h-4 w-4" />Notificações{feed.length > 0 && <Badge className="ml-2 h-4 px-1">{feed.length}</Badge>}</TabsTrigger>
          <TabsTrigger value="stats"><BarChart3 className="mr-1 h-4 w-4" />Estatísticas</TabsTrigger>
          <TabsTrigger value="logs"><ScrollText className="mr-1 h-4 w-4" />Logs</TabsTrigger>
        </TabsList>

        {/* DASHBOARD */}
        <TabsContent value="dashboard" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {cards.map((c) => (
              <Card key={c.label} className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><c.icon className="h-3.5 w-3.5" /> {c.label}</div>
                <div className="mt-2 text-2xl font-semibold tabular-nums">{c.value}</div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* USERS */}
        <TabsContent value="users" className="mt-4">
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, email ou ID…" className="pl-9" />
              </div>
              <Select value={plan} onValueChange={(v) => setPlan(v as typeof plan)}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos planos</SelectItem>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                </SelectContent>
              </Select>
              <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
                <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos cargos</SelectItem>
                  <SelectItem value="owner">Dono</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="user">Cliente</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" onClick={exportCsv}><Download className="mr-1 h-4 w-4" />CSV</Button>
              <div className="text-xs text-muted-foreground">{rows.length} usuários</div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-border/40">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Plano</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead className="text-right">Créditos</TableHead>
                    <TableHead>Último login</TableHead>
                    <TableHead>Cadastro</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.isLoading ? (
                    <TableRow><TableCell colSpan={7} className="py-8 text-center"><Loader2 className="inline h-4 w-4 animate-spin" /></TableCell></TableRow>
                  ) : rows.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">Nenhum usuário</TableCell></TableRow>
                  ) : rows.map((u) => (
                    <TableRow key={u.id} className="cursor-pointer" onClick={() => setOpenUser(u)}>
                      <TableCell>
                        <div className="font-medium">{u.full_name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.plan === "pro" ? "default" : "secondary"}>{u.plan.toUpperCase()}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.role === "owner" ? "default" : u.role === "admin" ? "outline" : "secondary"}>
                          {u.role === "owner" ? "Dono" : u.role === "admin" ? "Admin" : "Cliente"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{u.total}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR") : "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{u.created_at ? new Date(u.created_at).toLocaleDateString("pt-BR") : "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setOpenUser(u); }}>Abrir</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        {/* FEED */}
        <TabsContent value="feed" className="mt-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold">Feed em tempo real</div>
              <div className="text-xs text-muted-foreground">Atualizado ao vivo via Supabase Realtime</div>
            </div>
            {feed.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <Bell className="mx-auto mb-2 h-6 w-6 opacity-40" />
                Aguardando eventos… quando alguém se cadastrar, comprar créditos ou publicar, aparece aqui.
              </div>
            ) : (
              <ul className="space-y-2">
                {feed.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/20 px-3 py-2">
                    <div className="flex-1">
                      <div className="text-sm font-medium">{e.title}</div>
                      {e.detail && <div className="text-xs text-muted-foreground">{e.detail}</div>}
                    </div>
                    <div className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleTimeString("pt-BR")}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        {/* STATS */}
        <TabsContent value="stats" className="mt-4 space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-semibold">Cadastros e consumo de créditos</div>
              <Select value={String(days)} onValueChange={(v) => setDays(parseInt(v, 10))}>
                <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 dias</SelectItem>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="90">90 dias</SelectItem>
                  <SelectItem value="180">6 meses</SelectItem>
                  <SelectItem value="365">1 ano</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series.data ?? []}>
                  <defs>
                    <linearGradient id="signups" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="consumed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="signups" name="Cadastros" stroke="hsl(var(--primary))" fill="url(#signups)" strokeWidth={2} />
                  <Area type="monotone" dataKey="consumed" name="Créditos usados" stroke="#f59e0b" fill="url(#consumed)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <div className="grid gap-3 md:grid-cols-2">
            <Card className="p-4">
              <div className="text-xs text-muted-foreground">Taxa de conversão Free → Pro</div>
              <div className="mt-2 text-3xl font-semibold tabular-nums">
                {metrics.data && metrics.data.total > 0 ? ((metrics.data.pro / metrics.data.total) * 100).toFixed(1) : "—"}%
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {metrics.data?.pro ?? 0} Pro de {metrics.data?.total ?? 0} totais
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-muted-foreground">Total consumido no período</div>
              <div className="mt-2 text-3xl font-semibold tabular-nums">
                {(series.data ?? []).reduce((s, d) => s + d.consumed, 0)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">créditos</div>
            </Card>
          </div>
        </TabsContent>

        {/* LOGS */}
        <TabsContent value="logs" className="mt-4">
          <Card className="p-4">
            <div className="mb-3 text-sm font-semibold">Logs de ações administrativas</div>
            <div className="overflow-x-auto rounded-lg border border-border/40">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Alvo</TableHead>
                    <TableHead className="text-right">Δ Diário</TableHead>
                    <TableHead className="text-right">Δ Bônus</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adminLog.isLoading ? (
                    <TableRow><TableCell colSpan={6} className="py-8 text-center"><Loader2 className="inline h-4 w-4 animate-spin" /></TableCell></TableRow>
                  ) : (adminLog.data ?? []).length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">Nenhuma ação registrada</TableCell></TableRow>
                  ) : (adminLog.data ?? []).map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{new Date(l.created_at).toLocaleString("pt-BR")}</TableCell>
                      <TableCell><Badge variant="outline">{l.action}</Badge></TableCell>
                      <TableCell className="font-mono text-xs">{l.target_user_id.slice(0, 8)}…</TableCell>
                      <TableCell className="text-right tabular-nums">{l.daily_delta ?? 0}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.bonus_delta ?? 0}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{l.reason ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>


      {/* User detail dialog */}
      <Dialog open={!!openUser} onOpenChange={(o) => !o && setOpenUser(null)}>
        <DialogContent className="max-w-lg">
          {openUser && (
            <>
              <DialogHeader>
                <DialogTitle>{openUser.full_name || openUser.email}</DialogTitle>
                <DialogDescription className="font-mono text-xs">{openUser.id}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><div className="text-xs text-muted-foreground">Email</div><div>{openUser.email}</div></div>
                  <div><div className="text-xs text-muted-foreground">Cadastro</div><div>{openUser.created_at ? new Date(openUser.created_at).toLocaleDateString("pt-BR") : "—"}</div></div>
                  <div><div className="text-xs text-muted-foreground">Diário</div><div className="tabular-nums">{openUser.daily}</div></div>
                  <div><div className="text-xs text-muted-foreground">Bônus</div><div className="tabular-nums">{openUser.bonus}</div></div>
                </div>

                {/* Plan */}
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Plano</div>
                  <div className="flex gap-2">
                    <Button size="sm" variant={openUser.plan === "free" ? "default" : "outline"}
                      onClick={() => setConfirm({
                        title: "Alterar para Free?",
                        description: `${openUser.email} passará para o plano Free.`,
                        onConfirm: () => { changePlan(openUser.id, "free"); setOpenUser({ ...openUser, plan: "free" }); },
                      })}>Free</Button>
                    <Button size="sm" variant={openUser.plan === "pro" ? "default" : "outline"}
                      onClick={() => setConfirm({
                        title: "Alterar para Pro?",
                        description: `${openUser.email} passará para o plano Pro.`,
                        onConfirm: () => { changePlan(openUser.id, "pro"); setOpenUser({ ...openUser, plan: "pro" }); },
                      })}>Pro</Button>
                  </div>
                </div>

                {/* Role */}
                {openUser.role !== "owner" && (
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cargo</div>
                    <div className="flex gap-2">
                      {openUser.role === "admin" ? (
                        <Button size="sm" variant="outline" onClick={() => setConfirm({
                          title: "Remover cargo de admin?",
                          description: `${openUser.email} voltará a ser Cliente.`,
                          onConfirm: () => { changeRole(openUser.id, "user"); setOpenUser({ ...openUser, role: "user" }); },
                        })}><UserCog className="mr-1 h-4 w-4" /> Remover Admin</Button>
                      ) : (
                        <Button size="sm" onClick={() => setConfirm({
                          title: "Promover a admin?",
                          description: `${openUser.email} ganhará acesso administrativo.`,
                          onConfirm: () => { changeRole(openUser.id, "admin"); setOpenUser({ ...openUser, role: "admin" }); },
                        })}><UserCog className="mr-1 h-4 w-4" /> Tornar Admin</Button>
                      )}
                    </div>
                  </div>
                )}

                {/* Credits */}
                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Créditos</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" onClick={() => setAdj({ userId: openUser.id, kind: "bonus", sign: 1, amount: "10", reason: "" })}>
                      <Plus className="mr-1 h-4 w-4" /> Adicionar bônus
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setAdj({ userId: openUser.id, kind: "bonus", sign: -1, amount: "10", reason: "" })}>
                      <Minus className="mr-1 h-4 w-4" /> Remover bônus
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setAdj({ userId: openUser.id, kind: "daily", sign: 1, amount: "10", reason: "" })}>
                      <Plus className="mr-1 h-4 w-4" /> Adicionar diário
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setAdj({ userId: openUser.id, kind: "daily", sign: -1, amount: "10", reason: "" })}>
                      <Minus className="mr-1 h-4 w-4" /> Remover diário
                    </Button>
                  </div>
                </div>

                {/* Danger zone */}
                {openUser.role !== "owner" && (
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Zona crítica</div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setConfirm({
                        title: "Suspender usuário?",
                        description: `${openUser.email} não conseguirá mais entrar até ser reativado.`,
                        onConfirm: async () => {
                          try { await suspendFn({ data: { userId: openUser.id, suspend: true } }); toast.success("Usuário suspenso"); setOpenUser(null); refetchAll(); }
                          catch (e) { toast.error((e as Error).message); }
                        },
                      })}><Ban className="mr-1 h-4 w-4" />Suspender</Button>
                      <Button size="sm" variant="outline" onClick={() => setConfirm({
                        title: "Reativar acesso?",
                        description: `${openUser.email} poderá entrar novamente.`,
                        onConfirm: async () => {
                          try { await suspendFn({ data: { userId: openUser.id, suspend: false } }); toast.success("Acesso reativado"); setOpenUser(null); refetchAll(); }
                          catch (e) { toast.error((e as Error).message); }
                        },
                      })}>Reativar</Button>
                      <Button size="sm" variant="destructive" onClick={() => setConfirm({
                        title: "Excluir usuário permanentemente?",
                        description: `Todos os dados de ${openUser.email} serão apagados. Ação irreversível.`,
                        onConfirm: async () => {
                          try { await deleteFn({ data: { userId: openUser.id } }); toast.success("Usuário excluído"); setOpenUser(null); refetchAll(); }
                          catch (e) { toast.error((e as Error).message); }
                        },
                      })}><Trash2 className="mr-1 h-4 w-4" />Excluir</Button>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button asChild variant="secondary">
                  <Link to="/owner/$userId" params={{ userId: openUser.id }}><ExternalLink className="mr-1 h-4 w-4" />Página completa</Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Adjust credits dialog */}
      <Dialog open={!!adj} onOpenChange={(o) => !o && setAdj(null)}>
        <DialogContent>
          {adj && (
            <>
              <DialogHeader>
                <DialogTitle>{adj.sign > 0 ? "Adicionar" : "Remover"} créditos ({adj.kind === "bonus" ? "bônus" : "diário"})</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground">Quantidade</label>
                  <Input type="number" min={1} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Motivo (opcional)</label>
                  <Input value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} placeholder="Ex.: Compensação, brinde, correção…" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setAdj(null)}>Cancelar</Button>
                <Button
                  onClick={async () => {
                    const amt = Math.max(1, parseInt(adj.amount || "0", 10)) * adj.sign;
                    try {
                      await adjustFn({
                        data: {
                          userId: adj.userId,
                          dailyDelta: adj.kind === "daily" ? amt : 0,
                          bonusDelta: adj.kind === "bonus" ? amt : 0,
                          reason: adj.reason || undefined,
                        },
                      });
                      toast.success("Créditos ajustados");
                      setAdj(null);
                      setOpenUser(null);
                      refetchAll();
                    } catch (e) { toast.error((e as Error).message); }
                  }}
                >Confirmar</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Generic confirm */}
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
                <AlertDialogDescription>{confirm.description}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={() => { confirm.onConfirm(); setConfirm(null); }}>Confirmar</AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
