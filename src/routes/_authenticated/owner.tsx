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

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-amber-400/20 to-fuchsia-500/20 ring-1 ring-white/10">
          <Crown className="h-5 w-5 text-amber-300" />
        </div>
        <div>
          <h1 className="text-xl font-semibold">Painel do Dono</h1>
          <p className="text-xs text-muted-foreground">Controle total da plataforma Nexora.</p>
        </div>
      </header>

      {/* Dashboard */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><c.icon className="h-3.5 w-3.5" /> {c.label}</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums">{c.value}</div>
          </Card>
        ))}
      </div>

      {/* Users */}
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
          <div className="ml-auto text-xs text-muted-foreground">{rows.length} usuários</div>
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
              </div>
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
