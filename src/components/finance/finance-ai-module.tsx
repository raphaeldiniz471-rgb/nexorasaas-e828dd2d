/**
 * NEXORA FINANCE AI — interface do módulo.
 * Clareza → informação → ação. Nada é inventado: cada número vem do backend.
 */
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Activity, AlertTriangle, Bell, Bot, CreditCard, Landmark, LayoutDashboard,
  Link2, Loader2, PiggyBank, RefreshCw, Search, Settings, Target, Wallet,
} from "lucide-react";
import {
  financeOverview, financeTransactions, financeCategories, financeSetCategory,
  financeConnectToken, financeRegisterConnection, financeSync, financeDisconnect,
  financeAlerts, financeMarkAlertRead, financeSaveBudget, financeDeleteBudget,
  financeGoals, financeSaveGoal, financePreferences, financeSavePreferences,
  financeConsultant, financeRecurring,
} from "@/lib/finance/finance-ai.functions";

const brl = (v: number | null | undefined) =>
  v == null ? "—" : `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateBR = (d: string) => (d ? d.split("-").reverse().join("/") : "—");

type Tab = "overview" | "transactions" | "accounts" | "budgets" | "goals" | "consultant" | "alerts" | "settings";

const TABS: { key: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Visão geral", icon: LayoutDashboard },
  { key: "transactions", label: "Movimentações", icon: Activity },
  { key: "accounts", label: "Contas e cartões", icon: Landmark },
  { key: "budgets", label: "Orçamentos", icon: Wallet },
  { key: "goals", label: "Metas", icon: Target },
  { key: "consultant", label: "Consultor", icon: Bot },
  { key: "alerts", label: "Alertas", icon: Bell },
  { key: "settings", label: "Configurações", icon: Settings },
];

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border/60 bg-card/60 p-4 sm:p-5 ${className}`}>{children}</div>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl sm:text-2xl font-bold break-words">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <Card className="text-center text-sm text-muted-foreground">{text}</Card>;
}

export function FinanceAIModule() {
  const [tab, setTab] = useState<Tab>("overview");
  const overviewQuery = useQuery({ queryKey: ["fai", "overview"], queryFn: () => financeOverview() });

  return (
    <div className="space-y-4">
      <nav className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm w-full text-left transition-colors ${
                active
                  ? "border-primary/50 bg-primary/10 text-foreground"
                  : "border-border/60 bg-card/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.label}</span>
              {t.key === "alerts" && (overviewQuery.data?.unreadAlerts ?? 0) > 0 && (
                <span className="ml-auto rounded-full bg-rose-500/20 text-rose-300 text-[10px] px-2 py-0.5">
                  {overviewQuery.data?.unreadAlerts}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {overviewQuery.isLoading && (
        <Card className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando seus dados…
        </Card>
      )}
      {overviewQuery.isError && (
        <Card className="text-sm">
          <div className="flex items-center gap-2 text-rose-300">
            <AlertTriangle className="h-4 w-4" /> Não foi possível carregar o Finance AI agora.
          </div>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => overviewQuery.refetch()}>
            Tentar novamente
          </Button>
        </Card>
      )}

      {overviewQuery.data && (
        <>
          {tab === "overview" && <OverviewTab data={overviewQuery.data} />}
          {tab === "transactions" && <TransactionsTab />}
          {tab === "accounts" && <AccountsTab data={overviewQuery.data} />}
          {tab === "budgets" && <BudgetsTab />}
          {tab === "goals" && <GoalsTab />}
          {tab === "consultant" && <ConsultantTab />}
          {tab === "alerts" && <AlertsTab />}
          {tab === "settings" && <SettingsTab />}
        </>
      )}
    </div>
  );
}

/* ------------------------------- Visão geral ------------------------------ */

type OverviewData = Awaited<ReturnType<typeof financeOverview>>;

function OverviewTab({ data }: { data: OverviewData }) {
  const o = data.overview;
  const hasData = o.txCount > 0;

  return (
    <div className="space-y-4">
      {!hasData && (
        <Card className="border-primary/30 bg-primary/5">
          <h3 className="text-lg font-semibold">Transforme a Nexora no seu consultor financeiro.</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Conecte uma conta bancária ou importe um documento na aba Documentos. A partir dos seus dados reais, a
            Nexora organiza, categoriza e mostra o que merece atenção.
          </p>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Saldo consolidado" value={brl(o.balance)} hint={o.balance == null ? "Sem saldo disponível nas contas" : "Contas conectadas"} />
        <Metric label="Entradas do período" value={brl(o.income)} />
        <Metric label="Saídas do período" value={brl(o.expense)} />
        <Metric
          label="Economia"
          value={brl(o.saved)}
          hint={o.variation == null ? undefined : `Gastos ${o.variation >= 0 ? "acima" : "abaixo"} ${Math.abs(o.variation).toFixed(0)}% do período anterior`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold mb-3">Distribuição de gastos por categoria</h3>
          {o.byCategory.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma saída registrada no período.</p>
          ) : (
            <div className="space-y-3">
              {o.byCategory.slice(0, 7).map((c) => (
                <div key={c.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="truncate">{c.name}</span>
                    <span className="text-muted-foreground shrink-0 ml-2">{brl(c.total)} · {c.percentage.toFixed(0)}%</span>
                  </div>
                  <Progress value={c.percentage} className="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="text-sm font-semibold mb-3">Evolução das saídas</h3>
          {o.timeline.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem dados suficientes para a evolução do período.</p>
          ) : (
            <div className="flex items-end gap-1 h-32">
              {o.timeline.map((p) => {
                const max = Math.max(...o.timeline.map((x) => x.amount)) || 1;
                return (
                  <div
                    key={p.date}
                    title={`${dateBR(p.date)} · ${brl(p.amount)}`}
                    className="flex-1 min-w-[3px] rounded-t bg-primary/60"
                    style={{ height: `${Math.max(4, (p.amount / max) * 100)}%` }}
                  />
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="text-sm font-semibold mb-3">🤖 Consultor Nexora</h3>
        <div className="space-y-2">
          {data.insights.map((i, idx) => (
            <div key={idx} className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-sm font-medium">{i.title}</div>
              <div className="text-xs text-muted-foreground mt-1">{i.body}</div>
              <div className="text-[11px] text-muted-foreground/70 mt-2">
                Origem: {i.evidence} · {i.confidence === "fact" ? "dado confirmado" : "hipótese"}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------- Movimentações ----------------------------- */

function TransactionsTab() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [direction, setDirection] = useState<"all" | "inflow" | "outflow">("all");
  const [order, setOrder] = useState<"date" | "amount">("date");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);

  const query = useQuery({
    queryKey: ["fai", "tx", term, direction, order, page],
    queryFn: () =>
      financeTransactions({
        data: {
          search: term || undefined,
          direction: direction === "all" ? undefined : direction,
          order,
          page,
          pageSize: 25,
        },
      }),
  });
  const categories = useQuery({ queryKey: ["fai", "cats"], queryFn: () => financeCategories() });
  const setCategory = useServerFn(financeSetCategory);
  const askConsultant = useServerFn(financeConsultant);
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { setTerm(search); setPage(0); }
              }}
              placeholder="Buscar por descrição ou estabelecimento"
              className="pl-9"
            />
          </div>
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setTerm(search); setPage(0); }}>
            Buscar
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Select value={direction} onValueChange={(v) => { setDirection(v as typeof direction); setPage(0); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Entradas e saídas</SelectItem>
              <SelectItem value="inflow">Somente entradas</SelectItem>
              <SelectItem value="outflow">Somente saídas</SelectItem>
            </SelectContent>
          </Select>
          <Select value={order} onValueChange={(v) => { setOrder(v as typeof order); setPage(0); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Mais recentes</SelectItem>
              <SelectItem value="amount">Maiores valores</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {query.isLoading && <Card className="text-sm text-muted-foreground">Carregando movimentações…</Card>}
      {query.isError && <Card className="text-sm text-rose-300">Não foi possível carregar as movimentações.</Card>}
      {query.data && query.data.rows.length === 0 && <Empty text="Nenhuma movimentação encontrada com estes filtros." />}

      {query.data && query.data.rows.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <ul className="divide-y divide-border/50">
            {query.data.rows.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => { setDetail(t as unknown as Record<string, unknown>); setAnswer(null); }}
                  className="w-full text-left p-3 sm:p-4 hover:bg-background/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{t.description}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {dateBR(t.transaction_date)} · {t.payment_method || t.kind}
                      </div>
                    </div>
                    <div className={`text-sm font-semibold shrink-0 ${t.direction === "inflow" ? "text-emerald-400" : "text-foreground"}`}>
                      {t.direction === "inflow" ? "+" : "−"} {brl(Number(t.amount))}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {total > 25 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <span>Página {page + 1} de {pages} · {total} movimentações</span>
          <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Próxima</Button>
        </div>
      )}

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">{String(detail?.["description"] ?? "")}</DialogTitle>
            <DialogDescription>Detalhes da movimentação registrada.</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Valor" value={brl(Number(detail["amount"]))} />
                <Field label="Data" value={dateBR(String(detail["transaction_date"]))} />
                <Field label="Tipo" value={detail["direction"] === "inflow" ? "Entrada" : "Saída"} />
                <Field label="Método" value={String(detail["payment_method"] ?? detail["kind"] ?? "—")} />
                <Field label="Estabelecimento" value={String(detail["merchant"] ?? "—")} />
                <Field label="Situação" value={String(detail["status"] ?? "—")} />
                <Field label="Origem" value={String(detail["source"] ?? "—")} />
                <Field label="Categorização" value={String(detail["category_source"] ?? "—")} />
              </div>

              <div>
                <Label className="text-xs">Categoria</Label>
                <Select
                  value={String(detail["category_id"] ?? "")}
                  onValueChange={async (v) => {
                    try {
                      await setCategory({ data: { transactionId: String(detail["id"]), categoryId: v } });
                      setDetail({ ...detail, category_id: v, category_source: "user" });
                      qc.invalidateQueries({ queryKey: ["fai"] });
                      toast.success("Categoria atualizada. A Nexora vai usar essa correção nas próximas vezes.");
                    } catch {
                      toast.error("Não foi possível atualizar a categoria.");
                    }
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Escolher categoria" /></SelectTrigger>
                  <SelectContent>
                    {(categories.data ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                variant="outline"
                className="w-full"
                disabled={asking}
                onClick={async () => {
                  setAsking(true);
                  try {
                    const r = await askConsultant({ data: { transactionId: String(detail["id"]), question: "Explique esta movimentação com base nos meus dados." } });
                    setAnswer(r.answer ?? r.reason ?? null);
                  } catch {
                    setAnswer("Não foi possível consultar agora.");
                  } finally {
                    setAsking(false);
                  }
                }}
              >
                {asking ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Bot className="h-4 w-4 mr-2" />}
                Perguntar à Nexora sobre esta movimentação
              </Button>
              {answer && <div className="rounded-lg border border-border/50 bg-background/40 p-3 text-xs whitespace-pre-wrap">{answer}</div>}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-sm font-medium break-words">{value}</div>
    </div>
  );
}

/* --------------------------- Contas e cartões --------------------------- */

function AccountsTab({ data }: { data: OverviewData }) {
  const qc = useQueryClient();
  const token = useServerFn(financeConnectToken);
  const register = useServerFn(financeRegisterConnection);
  const sync = useServerFn(financeSync);
  const disconnect = useServerFn(financeDisconnect);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [itemId, setItemId] = useState("");

  const connect = async () => {
    setBusy(true);
    try {
      const t = await token({ data: {} });
      if (!t.available) {
        toast.error("A conexão bancária está indisponível agora. Nenhum dado foi inventado.");
        return;
      }
      toast.success("Consentimento liberado. Conclua a autorização no fluxo oficial do provedor.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-sm font-semibold">Conectar conta bancária</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          A Nexora acessa apenas: contas, saldos quando disponíveis e histórico de movimentações. Não guardamos senha,
          PIN ou código do banco. Você pode desconectar quando quiser, e a sincronização para na hora.
        </p>
        <label className="mt-3 flex items-start gap-2 text-xs">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>Autorizo a Nexora a receber os dados acima, pelo fluxo seguro do provedor.</span>
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Input value={itemId} onChange={(e) => setItemId(e.target.value)} placeholder="Identificador da conexão autorizada" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button disabled={!consent || busy} onClick={connect} variant="outline" className="w-full sm:w-auto">
              <Link2 className="h-4 w-4 mr-2" /> Autorizar
            </Button>
            <Button
              disabled={!consent || !itemId || busy}
              className="w-full sm:w-auto"
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await register({ data: { itemId: itemId.trim() } });
                  if (r.status === "unavailable") toast.error("O provedor bancário está indisponível agora.");
                  else if (r.status === "error") toast.error("Não foi possível concluir a conexão.");
                  else toast.success(`Conexão pronta. ${r.imported} movimentações importadas.`);
                  qc.invalidateQueries({ queryKey: ["fai"] });
                } catch {
                  toast.error("Não foi possível concluir a conexão.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Concluir conexão
            </Button>
          </div>
        </div>
        {!data.providerAvailable && (
          <p className="mt-2 text-[11px] text-amber-300">
            Conexão bancária indisponível: as credenciais do provedor ainda não estão configuradas.
          </p>
        )}
      </Card>

      {data.connections.length === 0 ? (
        <Empty text="Nenhuma conexão bancária ainda." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {data.connections.map((c) => (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{c.institution_name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Situação: {statusLabel(c.status)} ·{" "}
                    {c.last_synced_at ? `Última sincronização: ${new Date(c.last_synced_at).toLocaleString("pt-BR")}` : "Ainda não sincronizada"}
                  </div>
                  {c.last_error && <div className="text-[11px] text-amber-300 mt-1">A última tentativa não foi concluída. Tente sincronizar novamente.</div>}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={async () => {
                  const r = await sync({ data: { connectionId: c.id } });
                  if (r.status === "synced") toast.success(`Sincronizado. ${r.imported} novas movimentações.`);
                  else toast.error("Não foi possível sincronizar agora.");
                  qc.invalidateQueries({ queryKey: ["fai"] });
                }}>
                  <RefreshCw className="h-4 w-4 mr-2" /> Sincronizar
                </Button>
                <Button size="sm" variant="ghost" className="text-rose-300" onClick={async () => {
                  await disconnect({ data: { connectionId: c.id, removeData: false } });
                  toast.success("Conexão desconectada. A sincronização foi interrompida.");
                  qc.invalidateQueries({ queryKey: ["fai"] });
                }}>
                  Desconectar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-2"><Landmark className="h-4 w-4" /> Contas</h3>
          {data.accounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhuma conta sincronizada.</p>
          ) : (
            <ul className="space-y-2">
              {data.accounts.map((a) => (
                <li key={a.id} className="rounded-lg border border-border/50 bg-background/40 p-3">
                  <div className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm truncate">{a.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {a.institution_name ?? "—"} {a.masked_number ? `· ${a.masked_number}` : ""}
                      </div>
                    </div>
                    <div className="text-sm font-semibold shrink-0">{brl(a.balance == null ? null : Number(a.balance))}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-2"><CreditCard className="h-4 w-4" /> Cartões</h3>
          {data.cards.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum cartão sincronizado.</p>
          ) : (
            <ul className="space-y-2">
              {data.cards.map((c) => {
                const limit = c.credit_limit == null ? null : Number(c.credit_limit);
                const available = c.available_limit == null ? null : Number(c.available_limit);
                const usage = limit && available != null ? ((limit - available) / limit) * 100 : null;
                return (
                  <li key={c.id} className="rounded-lg border border-border/50 bg-background/40 p-3">
                    <div className="flex justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm truncate">{c.name}</div>
                        <div className="text-[11px] text-muted-foreground">{c.brand ?? c.institution_name ?? "—"}</div>
                      </div>
                      <div className="text-xs shrink-0">{limit == null ? "Limite não informado" : `Limite ${brl(limit)}`}</div>
                    </div>
                    {usage != null && <Progress value={usage} className="h-1.5 mt-2" />}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function statusLabel(s: string): string {
  switch (s) {
    case "synced": return "sincronizado";
    case "syncing": return "sincronizando";
    case "pending": return "aguardando";
    case "error": return "erro na última tentativa";
    case "revoked": return "conexão revogada";
    case "unavailable": return "conexão indisponível";
    default: return s;
  }
}

/* ------------------------------ Orçamentos ------------------------------ */

function BudgetsTab() {
  const qc = useQueryClient();
  const budgets = useQuery({ queryKey: ["fai", "budgets"], queryFn: () => financeSaveBudgetsList() });
  const categories = useQuery({ queryKey: ["fai", "cats"], queryFn: () => financeCategories() });
  const save = useServerFn(financeSaveBudget);
  const remove = useServerFn(financeDeleteBudget);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-sm font-semibold">Novo orçamento mensal</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_140px_auto]">
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger><SelectValue placeholder="Categoria" /></SelectTrigger>
            <SelectContent>
              {(categories.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Valor (R$)" />
          <Button
            disabled={!categoryId || !Number(amount)}
            onClick={async () => {
              await save({ data: { categoryId, amount: Number(amount), warnAt: 70, alertAt: 85 } });
              setAmount("");
              qc.invalidateQueries({ queryKey: ["fai"] });
              toast.success("Orçamento salvo.");
            }}
          >
            Salvar
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Avisos em 70%, 85% e 100% do valor definido.</p>
      </Card>

      {budgets.isLoading && <Card className="text-sm text-muted-foreground">Carregando orçamentos…</Card>}
      {budgets.data && budgets.data.length === 0 && <Empty text="Nenhum orçamento definido ainda." />}
      {(budgets.data ?? []).map((b) => (
        <Card key={b.id}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{b.name}</div>
              <div className="text-[11px] text-muted-foreground">
                {brl(b.used)} de {brl(b.amount)} · restam {brl(b.remaining)}
              </div>
            </div>
            <Button size="sm" variant="ghost" className="text-rose-300" onClick={async () => {
              await remove({ data: { id: b.id } });
              qc.invalidateQueries({ queryKey: ["fai"] });
            }}>Remover</Button>
          </div>
          <Progress value={Math.min(100, b.percent)} className="h-1.5 mt-3" />
          <div className="text-[11px] mt-1 text-muted-foreground">
            {b.percent.toFixed(0)}% utilizado
            {b.level === "warn" && " · boa parte do orçamento já foi usada"}
            {b.level === "alert" && " · próximo do limite"}
            {b.level === "exceeded" && " · orçamento atingido"}
          </div>
        </Card>
      ))}
    </div>
  );
}

// Reaproveita o cálculo do backend (status já vem pronto).
async function financeSaveBudgetsList() {
  const { financeBudgets } = await import("@/lib/finance/finance-ai.functions");
  return financeBudgets();
}

/* --------------------------------- Metas -------------------------------- */

function GoalsTab() {
  const qc = useQueryClient();
  const goals = useQuery({ queryKey: ["fai", "goals"], queryFn: () => financeGoals() });
  const save = useServerFn(financeSaveGoal);
  const [title, setTitle] = useState("Plano para economizar");
  const [target, setTarget] = useState("");
  const [monthly, setMonthly] = useState("");

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-sm font-semibold flex items-center gap-2"><PiggyBank className="h-4 w-4" /> Plano para economizar</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome da meta" />
          <Input type="number" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Objetivo total (R$)" />
          <Input type="number" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="Por mês (R$)" />
        </div>
        <Button
          className="mt-3 w-full sm:w-auto"
          disabled={!title || !Number(target)}
          onClick={async () => {
            await save({ data: { title, targetAmount: Number(target), monthlyTarget: Number(monthly) || undefined } });
            setTarget(""); setMonthly("");
            qc.invalidateQueries({ queryKey: ["fai"] });
            toast.success("Meta criada.");
          }}
        >
          Criar meta
        </Button>
      </Card>

      {goals.data && goals.data.length === 0 && <Empty text="Nenhuma meta criada ainda." />}
      {(goals.data ?? []).map((g) => {
        const saved = Number(g.saved_amount ?? 0);
        const targetAmount = Number(g.target_amount);
        const pct = targetAmount > 0 ? Math.min(100, (saved / targetAmount) * 100) : 0;
        return (
          <Card key={g.id}>
            <div className="text-sm font-semibold">{g.title}</div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {brl(saved)} de {brl(targetAmount)} · faltam {brl(Math.max(0, targetAmount - saved))}
            </div>
            <Progress value={pct} className="h-1.5 mt-3" />
            <div className="text-[11px] text-muted-foreground mt-1">{pct.toFixed(0)}% do objetivo</div>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------- Consultor ------------------------------ */

function ConsultantTab() {
  const ask = useServerFn(financeConsultant);
  const recurring = useQuery({ queryKey: ["fai", "recurring"], queryFn: () => financeRecurring() });
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof financeConsultant>> | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-sm font-semibold flex items-center gap-2"><Bot className="h-4 w-4" /> Consultor Nexora</h3>
        <p className="text-xs text-muted-foreground mt-1">
          A análise usa somente totais e variações do seu período. Nenhum dado bancário completo é enviado, e nada é
          inventado: sem dados suficientes, a Nexora avisa.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Pergunte algo sobre suas finanças" />
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                setResult(await ask({ data: { question: question || undefined } }));
              } catch {
                toast.error("Não foi possível analisar agora.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Analisar"}
          </Button>
        </div>
        {result?.answer && (
          <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm whitespace-pre-wrap">{result.answer}</div>
        )}
        {result && !result.answer && result.reason && (
          <div className="mt-3 text-xs text-amber-300">{result.reason}</div>
        )}
        {result?.insights?.length ? (
          <div className="mt-3 space-y-2">
            {result.insights.map((i, idx) => (
              <div key={idx} className="rounded-lg border border-border/50 bg-background/40 p-3">
                <div className="text-sm font-medium">{i.title}</div>
                <div className="text-xs text-muted-foreground mt-1">{i.body}</div>
                <div className="text-[11px] text-muted-foreground/70 mt-2">
                  Origem: {i.evidence} · {i.confidence === "fact" ? "dado confirmado" : "hipótese"}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Card>

      <Card>
        <h3 className="text-sm font-semibold">Possíveis cobranças recorrentes</h3>
        {recurring.data && recurring.data.length === 0 && (
          <p className="text-xs text-muted-foreground mt-1">Nenhum padrão recorrente identificado até agora.</p>
        )}
        <ul className="mt-2 space-y-2">
          {(recurring.data ?? []).map((r) => (
            <li key={r.id} className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-sm truncate">{r.description}</div>
              <div className="text-[11px] text-muted-foreground">
                Valor médio {brl(Number(r.average_amount))} · {r.occurrences} lançamentos · hipótese de recorrência
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* --------------------------------- Alertas ------------------------------ */

function AlertsTab() {
  const qc = useQueryClient();
  const alerts = useQuery({ queryKey: ["fai", "alerts"], queryFn: () => financeAlerts(), refetchInterval: 30_000 });
  const markRead = useServerFn(financeMarkAlertRead);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={async () => {
          await markRead({ data: {} });
          qc.invalidateQueries({ queryKey: ["fai"] });
        }}>
          Marcar tudo como lido
        </Button>
      </div>
      {alerts.isLoading && <Card className="text-sm text-muted-foreground">Carregando alertas…</Card>}
      {alerts.data && alerts.data.length === 0 && <Empty text="Nenhum alerta registrado ainda." />}
      {(alerts.data ?? []).map((a) => (
        <Card key={a.id} className={a.read_at ? "opacity-70" : "border-primary/30"}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium">{a.title}</div>
              <div className="text-xs text-muted-foreground mt-1 break-words">{a.message}</div>
              <div className="text-[11px] text-muted-foreground/70 mt-1">
                {new Date(a.created_at).toLocaleString("pt-BR")} · prioridade {a.priority} · {a.read_at ? "lido" : "não lido"}
              </div>
            </div>
            {!a.read_at && (
              <Button size="sm" variant="ghost" onClick={async () => {
                await markRead({ data: { alertId: a.id } });
                qc.invalidateQueries({ queryKey: ["fai"] });
              }}>Marcar lido</Button>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ----------------------------- Configurações ---------------------------- */

const PREF_LABELS: { key: string; label: string }[] = [
  { key: "new_transaction", label: "Novas compras e movimentações" },
  { key: "pix", label: "Pix" },
  { key: "unusual_spending", label: "Gastos fora do padrão" },
  { key: "budget", label: "Orçamentos" },
  { key: "recurring", label: "Cobranças recorrentes" },
  { key: "weekly_summary", label: "Resumo semanal" },
  { key: "monthly_summary", label: "Resumo mensal" },
  { key: "goals", label: "Metas financeiras" },
];

function SettingsTab() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ["fai", "prefs"], queryFn: () => financePreferences() });
  const save = useServerFn(financeSavePreferences);
  const [local, setLocal] = useState<Record<string, boolean | number> | null>(null);
  const current = useMemo(() => local ?? (prefs.data as unknown as Record<string, boolean | number> | undefined) ?? null, [local, prefs.data]);

  if (!current) return <Card className="text-sm text-muted-foreground">Carregando preferências…</Card>;

  const set = (k: string, v: boolean | number) => setLocal({ ...current, [k]: v });

  return (
    <Card>
      <h3 className="text-sm font-semibold">Notificações do Finance AI</h3>
      <div className="mt-3 space-y-3">
        {PREF_LABELS.map((p) => (
          <div key={p.key} className="flex items-center justify-between gap-3">
            <span className="text-sm">{p.label}</span>
            <Switch checked={Boolean(current[p.key])} onCheckedChange={(v) => set(p.key, v)} />
          </div>
        ))}
        <div className="border-t border-border/50 pt-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Receber por e-mail</span>
            <Switch checked={Boolean(current["channel_email"])} onCheckedChange={(v) => set("channel_email", v)} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Avisos dentro da Nexora</span>
            <Switch checked={Boolean(current["channel_internal"])} onCheckedChange={(v) => set("channel_internal", v)} />
          </div>
          <div>
            <Label className="text-xs">Avisar somente acima de (R$)</Label>
            <Input
              type="number"
              min={0}
              value={String(current["min_amount"] ?? 0)}
              onChange={(e) => set("min_amount", Number(e.target.value))}
            />
          </div>
        </div>
      </div>
      <Button
        className="mt-4 w-full sm:w-auto"
        onClick={async () => {
          await save({
            data: {
              new_transaction: Boolean(current["new_transaction"]),
              pix: Boolean(current["pix"]),
              unusual_spending: Boolean(current["unusual_spending"]),
              budget: Boolean(current["budget"]),
              recurring: Boolean(current["recurring"]),
              weekly_summary: Boolean(current["weekly_summary"]),
              monthly_summary: Boolean(current["monthly_summary"]),
              goals: Boolean(current["goals"]),
              channel_email: Boolean(current["channel_email"]),
              channel_internal: Boolean(current["channel_internal"]),
              min_amount: Number(current["min_amount"] ?? 0),
            },
          });
          qc.invalidateQueries({ queryKey: ["fai"] });
          toast.success("Preferências salvas.");
        }}
      >
        Salvar preferências
      </Button>
    </Card>
  );
}
