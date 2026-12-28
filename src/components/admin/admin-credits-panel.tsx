import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, Minus, Settings2, Users, Sparkles, TrendingUp, DollarSign, History } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  adminListUsers, adminGetUserDetail, adminAdjustCredits,
  adminSetBalance, adminBulkAdjust, adminCreditMetrics,
} from "@/lib/admin-credits.functions";

type Action = "add" | "remove" | "set" | "bulk";

export function AdminCreditsPanel() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminListUsers);
  const detailFn = useServerFn(adminGetUserDetail);
  const adjustFn = useServerFn(adminAdjustCredits);
  const setFn = useServerFn(adminSetBalance);
  const bulkFn = useServerFn(adminBulkAdjust);
  const metricsFn = useServerFn(adminCreditMetrics);

  const [q, setQ] = useState("");
  const [plan, setPlan] = useState<"all" | "free" | "pro" | "pro_plus">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openUser, setOpenUser] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);

  const users = useQuery({
    queryKey: ["admin-users", q, plan],
    queryFn: () => listFn({ data: { q, plan, page: 1 } }),
  });
  const metrics = useQuery({ queryKey: ["admin-credit-metrics"], queryFn: () => metricsFn() });
  const detail = useQuery({
    queryKey: ["admin-user-detail", openUser],
    queryFn: () => detailFn({ data: { userId: openUser! } }),
    enabled: !!openUser,
  });

  const allIds = useMemo(() => (users.data?.rows ?? []).map((r) => r.id), [users.data]);
  const toggleAll = () => setSelected((s) => (s.size === allIds.length ? new Set() : new Set(allIds)));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["admin-users"] }),
      qc.invalidateQueries({ queryKey: ["admin-user-detail"] }),
      qc.invalidateQueries({ queryKey: ["admin-credit-metrics"] }),
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric icon={<Sparkles className="h-4 w-4" />} label="Distribuídos" value={metrics.data?.distributed ?? 0} />
        <Metric icon={<TrendingUp className="h-4 w-4" />} label="Consumidos" value={metrics.data?.consumed ?? 0} />
        <Metric icon={<Users className="h-4 w-4" />} label="Comprados (créditos)" value={metrics.data?.purchasedCredits ?? 0} />
        <Metric icon={<DollarSign className="h-4 w-4" />} label="Receita compras" value={`R$ ${Number(metrics.data?.revenue ?? 0).toFixed(2).replace(".", ",")}`} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Buscar por nome, e-mail ou ID" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={plan} onValueChange={(v) => setPlan(v as typeof plan)}>
          <SelectTrigger className="w-full sm:w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os planos</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
            <SelectItem value="pro_plus">Pro+</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" disabled={!selected.size} onClick={() => setAction("bulk")}>
          Ação em massa ({selected.size})
        </Button>
      </div>

      {/* Table */}
      <div className="card-premium rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-muted-foreground bg-white/[0.02]">
              <tr>
                <th className="p-3 text-left"><input type="checkbox" checked={!!allIds.length && selected.size === allIds.length} onChange={toggleAll} /></th>
                <th className="p-3 text-left">Usuário</th>
                <th className="p-3 text-left">Plano</th>
                <th className="p-3 text-right">Diário</th>
                <th className="p-3 text-right">Bônus</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-left">Último acesso</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {users.isLoading && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">Carregando…</td></tr>}
              {!users.isLoading && !users.data?.rows.length && <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">Nenhum usuário.</td></tr>}
              {users.data?.rows.map((u) => (
                <tr key={u.id} className="border-t border-white/5 hover:bg-white/[0.02]">
                  <td className="p-3"><input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} /></td>
                  <td className="p-3">
                    <div className="font-medium">{u.full_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="p-3"><Badge variant={u.plan === "pro" ? "default" : "outline"}>{u.plan}</Badge></td>
                  <td className="p-3 text-right font-mono">{u.daily}</td>
                  <td className="p-3 text-right font-mono">{u.bonus}</td>
                  <td className="p-3 text-right font-mono font-semibold">{u.total}</td>
                  <td className="p-3 text-xs text-muted-foreground">{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString("pt-BR") : "—"}</td>
                  <td className="p-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setOpenUser(u.id)}>Gerenciar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User detail dialog */}
      <Dialog open={!!openUser} onOpenChange={(o) => { if (!o) { setOpenUser(null); setAction(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerenciar créditos</DialogTitle>
          </DialogHeader>
          {detail.data && (
            <div className="space-y-4">
              <div className="card-premium rounded-xl p-4">
                <div className="font-semibold">{detail.data.full_name || "—"}</div>
                <div className="text-xs text-muted-foreground">{detail.data.email}</div>
                <div className="text-[10px] text-muted-foreground mt-1">{detail.data.id}</div>
                <Badge className="mt-2" variant={detail.data.plan === "pro" ? "default" : "outline"}>Plano {detail.data.plan}</Badge>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Metric label="Diários" value={detail.data.credits.daily_balance} />
                <Metric label="Bônus" value={detail.data.credits.bonus_balance} />
                <Metric label="Total" value={detail.data.credits.daily_balance + detail.data.credits.bonus_balance} />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setAction("add")}><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
                <Button size="sm" variant="outline" onClick={() => setAction("remove")}><Minus className="h-4 w-4 mr-1" /> Remover</Button>
                <Button size="sm" variant="outline" onClick={() => setAction("set")}><Settings2 className="h-4 w-4 mr-1" /> Definir saldo</Button>
              </div>

              <div>
                <div className="flex items-center gap-2 font-semibold text-sm mb-2"><History className="h-4 w-4" /> Movimentações</div>
                <div className="max-h-48 overflow-y-auto space-y-1 text-xs">
                  {detail.data.ledger.length === 0 && <div className="text-muted-foreground">Sem movimentações.</div>}
                  {detail.data.ledger.map((l) => (
                    <div key={l.id} className="flex justify-between border-b border-white/5 py-1">
                      <div>
                        <span className={l.delta < 0 ? "text-rose-400 font-mono" : "text-emerald-400 font-mono"}>{l.delta > 0 ? "+" : ""}{l.delta}</span>
                        <span className="ml-2">{l.description ?? l.kind}</span>
                      </div>
                      <span className="text-muted-foreground">{new Date(l.created_at).toLocaleString("pt-BR")}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 font-semibold text-sm mb-2"><History className="h-4 w-4" /> Ações administrativas</div>
                <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                  {detail.data.actions.length === 0 && <div className="text-muted-foreground">Nenhuma ação registrada.</div>}
                  {detail.data.actions.map((a) => (
                    <div key={a.id} className="border-b border-white/5 py-1">
                      <div className="flex justify-between">
                        <span className="font-medium">{a.action} · diário {a.daily_delta >= 0 ? "+" : ""}{a.daily_delta} · bônus {a.bonus_delta >= 0 ? "+" : ""}{a.bonus_delta}</span>
                        <span className="text-muted-foreground">{new Date(a.created_at).toLocaleString("pt-BR")}</span>
                      </div>
                      {a.reason && <div className="text-muted-foreground">Motivo: {a.reason}</div>}
                      {a.note && <div className="text-muted-foreground">Obs: {a.note}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Action dialog */}
      <ActionDialog
        action={action}
        onClose={() => setAction(null)}
        currentDaily={detail.data?.credits.daily_balance ?? 0}
        currentBonus={detail.data?.credits.bonus_balance ?? 0}
        onSubmit={async (payload) => {
          try {
            if (action === "bulk") {
              const r = await bulkFn({ data: { userIds: Array.from(selected), ...payload } });
              toast.success(`Aplicado em ${r.ok} usuários · ${r.fail} falhas`);
              setSelected(new Set());
            } else if (action === "set" && openUser) {
              await setFn({ data: { userId: openUser, daily: payload.daily ?? 0, bonus: payload.bonus ?? 0, reason: payload.reason, note: payload.note } });
              toast.success("Saldo redefinido");
            } else if (openUser) {
              await adjustFn({ data: { userId: openUser, dailyDelta: payload.dailyDelta, bonusDelta: payload.bonusDelta, reason: payload.reason, note: payload.note } });
              toast.success("Créditos atualizados");
            }
            setAction(null);
            await refresh();
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}

function Metric({ icon, label, value }: { icon?: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="card-premium rounded-xl p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

type ActionPayload = { dailyDelta?: number; bonusDelta?: number; daily?: number; bonus?: number; reason?: string; note?: string };

function ActionDialog({
  action, onClose, onSubmit, currentDaily, currentBonus,
}: {
  action: Action | null;
  onClose: () => void;
  onSubmit: (p: ActionPayload) => void | Promise<void>;
  currentDaily: number;
  currentBonus: number;
}) {
  const [amount, setAmount] = useState(10);
  const [target, setTarget] = useState<"bonus" | "daily">("bonus");
  const [daily, setDaily] = useState(currentDaily);
  const [bonus, setBonus] = useState(currentBonus);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const titles: Record<Action, string> = {
    add: "Adicionar créditos",
    remove: "Remover créditos",
    set: "Definir saldo",
    bulk: "Ação em massa (selecionados)",
  };

  const submit = () => {
    if (!action) return;
    if (action === "set") return onSubmit({ daily, bonus, reason, note });
    const signed = action === "remove" ? -Math.abs(amount) : Math.abs(amount);
    return onSubmit({
      dailyDelta: target === "daily" ? signed : 0,
      bonusDelta: target === "bonus" ? signed : 0,
      reason, note,
    });
  };

  return (
    <Dialog open={!!action} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{action ? titles[action] : ""}</DialogTitle></DialogHeader>
        {action === "set" ? (
          <div className="space-y-3">
            <label className="text-xs text-muted-foreground">Créditos diários</label>
            <Input type="number" value={daily} onChange={(e) => setDaily(+e.target.value)} />
            <label className="text-xs text-muted-foreground">Créditos bônus</label>
            <Input type="number" value={bonus} onChange={(e) => setBonus(+e.target.value)} />
          </div>
        ) : (
          <div className="space-y-3">
            <label className="text-xs text-muted-foreground">Quantidade</label>
            <Input type="number" min={1} value={amount} onChange={(e) => setAmount(+e.target.value)} />
            <label className="text-xs text-muted-foreground">Aplicar em</label>
            <Select value={target} onValueChange={(v) => setTarget(v as typeof target)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bonus">Créditos bônus</SelectItem>
                <SelectItem value="daily">Créditos diários</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <label className="text-xs text-muted-foreground">Motivo</label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger><SelectValue placeholder="Selecionar motivo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Bônus promocional">Bônus promocional</SelectItem>
            <SelectItem value="Reembolso">Reembolso</SelectItem>
            <SelectItem value="Compensação por erro">Compensação por erro</SelectItem>
            <SelectItem value="Crédito manual">Crédito manual</SelectItem>
            <SelectItem value="Ajuste administrativo">Ajuste administrativo</SelectItem>
          </SelectContent>
        </Select>
        <label className="text-xs text-muted-foreground">Observação interna</label>
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>Confirmar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
