import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageShell } from "@/components/page-shell";
import { Plus, Trash2, TrendingUp, TrendingDown, Wallet, Landmark } from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import { toast } from "sonner";
import { createConnectToken, syncPluggyItem, listBankConnections } from "@/lib/pluggy.functions";
import { FinanceInsights } from "@/components/finance-insights";

export const Route = createFileRoute("/_authenticated/financas")({
  component: Financas,
});

type Tx = {
  id: string; type: "income" | "expense"; category: string | null;
  description: string; amount: number; occurred_at: string;
};

function Financas() {
  const qc = useQueryClient();
  const { data: txs = [] } = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transactions").select("*").order("occurred_at", { ascending: false });
      if (error) throw error;
      return data as Tx[];
    },
  });

  const totals = txs.reduce(
    (acc, t) => {
      if (t.type === "income") acc.income += Number(t.amount);
      else acc.expense += Number(t.amount);
      return acc;
    },
    { income: 0, expense: 0 }
  );
  const profit = totals.income - totals.expense;

  // chart by date
  const byDate = new Map<string, { d: string; Receitas: number; Gastos: number }>();
  [...txs].reverse().forEach((t) => {
    const d = t.occurred_at;
    const cur = byDate.get(d) ?? { d, Receitas: 0, Gastos: 0 };
    if (t.type === "income") cur.Receitas += Number(t.amount);
    else cur.Gastos += Number(t.amount);
    byDate.set(d, cur);
  });
  const chartData = Array.from(byDate.values());

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("transactions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Excluído");
    },
  });

  return (
    <PageShell title="Finanças" description="Receitas, gastos e fluxo de caixa em tempo real." actions={<div className="flex gap-2"><PluggyButton /><NewTxDialog /></div>}>
      <BankList />
      <FinanceInsights txs={txs} />
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="Receita total" value={totals.income} icon={TrendingUp} color="text-emerald-400" ring="bg-emerald-500/10" />
        <StatCard label="Gastos totais" value={totals.expense} icon={TrendingDown} color="text-rose-400" ring="bg-rose-500/10" />
        <StatCard label="Lucro líquido" value={profit} icon={Wallet} color="text-violet-400" ring="bg-violet-500/10" />
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-5 mb-6">
        <h3 className="font-semibold mb-4">Fluxo de caixa</h3>
        <div className="h-[260px]">
          {chartData.length === 0 ? (
            <div className="h-full grid place-items-center text-sm text-muted-foreground">
              Nenhuma transação ainda. Adicione a primeira para ver o gráfico.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="d" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} tickFormatter={(v) => `R$ ${v}`} />
                <Tooltip contentStyle={{ background: "#1f1b2e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }} />
                <Legend />
                <Line type="monotone" dataKey="Receitas" stroke="#10b981" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="Gastos" stroke="#ef4444" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
        <h3 className="font-semibold mb-4">Lançamentos ({txs.length})</h3>
        {txs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Nenhum lançamento. Clique em "Novo" para começar.</p>
        ) : (
          <div className="divide-y divide-border/40">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center gap-3 py-3">
                <div className={`h-9 w-9 rounded-lg grid place-items-center ${t.type === "income" ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                  {t.type === "income" ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{t.description}</div>
                  <div className="text-xs text-muted-foreground">{t.category ?? "—"} · {new Date(t.occurred_at).toLocaleDateString("pt-BR")}</div>
                </div>
                <div className={`text-sm font-semibold ${t.type === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                  {t.type === "income" ? "+" : "-"} R$ {Number(t.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </div>
                <Button size="icon" variant="ghost" onClick={() => del.mutate(t.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function StatCard({ label, value, icon: Icon, color, ring }: { label: string; value: number; icon: any; color: string; ring: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5">
      <div className="flex items-center gap-3">
        <div className={`h-9 w-9 rounded-lg grid place-items-center ${ring} ${color}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <div className="mt-4 text-3xl font-bold tracking-tight">
        R$ {value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
      </div>
    </div>
  );
}

function NewTxDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"income" | "expense">("income");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredAt, setOccurredAt] = useState(new Date().toISOString().slice(0, 10));

  const create = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Sem usuário");
      const { error } = await supabase.from("transactions").insert({
        user_id: u.user.id, type, description, category: category || null,
        amount: Number(amount), occurred_at: occurredAt,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast.success("Lançamento criado");
      setOpen(false); setDescription(""); setCategory(""); setAmount("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" />Novo lançamento</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Novo lançamento</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Tipo</Label>
            <Select value={type} onValueChange={(v) => setType(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="income">Receita</SelectItem>
                <SelectItem value="expense">Gasto</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Descrição</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div><Label>Categoria</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ex: Vendas, Software..." /></div>
          <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div><Label>Data</Label><Input type="date" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!description || !amount || create.isPending}>
            {create.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PluggyButton() {
  const qc = useQueryClient();
  const getToken = useServerFn(createConnectToken);
  const sync = useServerFn(syncPluggyItem);
  const [status, setStatus] = useState<"idle" | "loading" | "connecting" | "syncing">("idle");
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const handleItem = async (itemId: string) => {
    setStatus("syncing");
    const tid = toast.loading("Importando transações...");
    try {
      const r = await sync({ data: { itemId } });
      toast.dismiss(tid);
      toast.success(`${r.bankName}: ${r.imported} transações importadas`);
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["bank_connections"] });
    } catch (e: any) {
      toast.dismiss(tid);
      toast.error(e.message);
    } finally {
      setStatus("idle");
    }
  };

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const origin = ev.origin || "";
      if (!origin.includes("pluggy.ai")) return;
      const d: any = ev.data || {};
      const evt = d.event || d.type;
      if (evt === "ITEM_RESPONSE" || evt === "ITEM_CREATED" || evt === "ITEM_UPDATED" || d.item?.id) {
        const itemId = d.item?.id || d.itemId;
        if (itemId) {
          try { popupRef.current?.close(); } catch {}
          popupRef.current = null;
          if (pollRef.current) { window.clearInterval(pollRef.current); pollRef.current = null; }
          handleItem(itemId);
        }
      } else if (evt === "EXIT" || evt === "CLOSE") {
        setStatus("idle");
      }
    };
    window.addEventListener("message", onMsg);
    return () => {
      window.removeEventListener("message", onMsg);
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  const start = async () => {
    setStatus("loading");
    setFallbackUrl(null);
    try {
      const r = await getToken({ data: {} });
      const url = `https://connect.pluggy.ai/?connect_token=${encodeURIComponent(r.accessToken)}&includeSandbox=true`;
      const w = window.open(url, "pluggy_connect", "width=480,height=720,menubar=no,toolbar=no");
      if (!w || w.closed || typeof w.closed === "undefined") {
        // Popup bloqueado — oferecer fallback
        setFallbackUrl(url);
        setStatus("idle");
        toast.message("Popup bloqueado", { description: "Clique em 'Continuar' para abrir em nova aba." });
        return;
      }
      popupRef.current = w;
      setStatus("connecting");
      // Detecta fechamento manual
      pollRef.current = window.setInterval(() => {
        if (popupRef.current && popupRef.current.closed) {
          window.clearInterval(pollRef.current!);
          pollRef.current = null;
          popupRef.current = null;
          setStatus((s) => (s === "connecting" ? "idle" : s));
        }
      }, 800);
    } catch (e: any) {
      toast.error(e.message);
      setStatus("idle");
    }
  };

  const label =
    status === "loading" ? "Preparando..." :
    status === "connecting" ? "Autenticação em andamento..." :
    status === "syncing" ? "Sincronizando..." :
    "Conectar banco";

  return (
    <>
      <Button variant="outline" onClick={start} disabled={status !== "idle"}>
        <Landmark className="h-4 w-4 mr-1" />
        {label}
      </Button>
      {fallbackUrl && (
        <Button
          variant="link"
          onClick={() => {
            const w = window.open(fallbackUrl, "_blank", "noopener,noreferrer");
            if (!w) window.location.href = fallbackUrl;
            setFallbackUrl(null);
            setStatus("connecting");
          }}
        >
          Continuar conexão →
        </Button>
      )}
    </>
  );
}

function BankList() {
  const list = useServerFn(listBankConnections);
  const sync = useServerFn(syncPluggyItem);
  const qc = useQueryClient();
  const { data: banks = [] } = useQuery({ queryKey: ["bank_connections"], queryFn: () => list() });

  if (!banks.length) return null;
  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-5 mb-6">
      <h3 className="font-semibold mb-3 flex items-center gap-2"><Landmark className="h-4 w-4" /> Contas conectadas</h3>
      <div className="space-y-2">
        {banks.map((b: any) => (
          <div key={b.id} className="flex items-center gap-3 p-3 rounded-lg bg-background/40">
            <div className="flex-1">
              <div className="text-sm font-medium">{b.account_name}</div>
              <div className="text-xs text-muted-foreground">
                Saldo: R$ {Number(b.balance || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                {b.last_synced_at && ` · sincronizado ${new Date(b.last_synced_at).toLocaleString("pt-BR")}`}
              </div>
            </div>
            <Button size="sm" variant="ghost" onClick={async () => {
              const tid = toast.loading("Sincronizando...");
              try {
                const r = await sync({ data: { itemId: b.api_key } });
                toast.dismiss(tid);
                toast.success(`${r.imported} novas transações`);
                qc.invalidateQueries({ queryKey: ["transactions"] });
                qc.invalidateQueries({ queryKey: ["bank_connections"] });
              } catch (e: any) { toast.dismiss(tid); toast.error(e.message); }
            }}>Sincronizar</Button>
          </div>
        ))}
      </div>
    </div>
  );
}
