/**
 * NEXORA FINANCE AI — central financeira contextual.
 * Dados → prioridade → ação. Nenhum número é inventado.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bot,
  CircleDollarSign,
  CreditCard,
  Landmark,
  Link2,
  Loader2,
  PiggyBank,
  RefreshCw,
  Search,
  Settings,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  financeOverview,
  financeTransactions,
  financeCategories,
  financeSetCategory,
  financeStartConnection,
  financeInstitutions,
  financeCompleteConnection,
  financeSync,
  financeDisconnect,
  financeAlerts,
  financeMarkAlertRead,
  financeSaveBudget,
  financeDeleteBudget,
  financeGoals,
  financeSaveGoal,
  financePreferences,
  financeSavePreferences,
  financeConsultant,
  financeRecurring,
} from "@/lib/finance/finance-ai.functions";

const brl = (v: number | null | undefined) =>
  v == null
    ? "—"
    : `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateBR = (d: string) => (d ? d.split("-").reverse().join("/") : "—");

type PanelKey =
  | "transactions"
  | "accounts"
  | "budgets"
  | "goals"
  | "alerts"
  | "settings"
  | "recurring";
type OverviewData = Awaited<ReturnType<typeof financeOverview>>;
type PriorityCard = {
  id: string;
  priority: number;
  eyebrow: string;
  title: string;
  body: string;
  evidence: string;
  tone: "danger" | "warning" | "positive" | "neutral";
  panel?: PanelKey;
};

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-border/60 bg-card/60 p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <Card className="text-center text-sm text-muted-foreground">{text}</Card>;
}

export function FinanceAIModule() {
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const overviewQuery = useQuery({
    queryKey: ["fai", "overview"],
    queryFn: () => financeOverview(),
    refetchInterval: 60_000,
  });
  const recentQuery = useQuery({
    queryKey: ["fai", "command-center", "recent"],
    queryFn: () => financeTransactions({ data: { page: 0, pageSize: 5, order: "date" } }),
  });
  const alertsQuery = useQuery({
    queryKey: ["fai", "alerts"],
    queryFn: () => financeAlerts(),
    refetchInterval: 30_000,
  });
  const goalsQuery = useQuery({ queryKey: ["fai", "goals"], queryFn: () => financeGoals() });
  const recurringQuery = useQuery({
    queryKey: ["fai", "recurring"],
    queryFn: () => financeRecurring(),
  });

  if (overviewQuery.isLoading) {
    return (
      <Card className="flex items-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> A Nexora está organizando sua vida financeira…
      </Card>
    );
  }
  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <Card className="text-sm">
        <div className="flex items-center gap-2 text-rose-300">
          <AlertTriangle className="h-4 w-4" /> Não foi possível carregar sua central financeira
          agora.
        </div>
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          onClick={() => overviewQuery.refetch()}
        >
          Tentar novamente
        </Button>
      </Card>
    );
  }

  const data = overviewQuery.data;
  const priorityCards = buildPriorityCards(
    data,
    alertsQuery.data ?? [],
    goalsQuery.data ?? [],
    recurringQuery.data ?? [],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20 sm:space-y-6 sm:pb-8">
      <FinancialBrief data={data} onOpen={setPanel} />
      <ConsultantComposer />

      <section aria-labelledby="priority-title" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-primary">Agora</p>
            <h2 id="priority-title" className="text-lg font-semibold">
              O que merece sua atenção
            </h2>
          </div>
          {(data.unreadAlerts ?? 0) > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setPanel("alerts")}>
              {data.unreadAlerts} não lidos
            </Button>
          )}
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {priorityCards.slice(0, 4).map((item, index) => (
            <PriorityInsight key={item.id} item={item} prominent={index === 0} onOpen={setPanel} />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
        <RecentActivity
          rows={recentQuery.data?.rows ?? []}
          loading={recentQuery.isLoading}
          onOpen={() => setPanel("transactions")}
        />
        <FinancialContext
          data={data}
          goals={goalsQuery.data ?? []}
          recurringCount={recurringQuery.data?.length ?? 0}
          onOpen={setPanel}
        />
      </div>

      <ContextPanel panel={panel} onClose={() => setPanel(null)} data={data} />
    </div>
  );
}

function FinancialBrief({
  data,
  onOpen,
}: {
  data: OverviewData;
  onOpen: (panel: PanelKey) => void;
}) {
  const o = data.overview;
  const hasData = o.txCount > 0;
  const top = o.byCategory
    .slice(0, 3)
    .map((c) => c.name)
    .join(", ");
  const summary = hasData
    ? `${o.saved >= 0 ? "Seu mês está sob controle." : "Suas saídas pedem atenção."} Você recebeu ${brl(o.income)}, gastou ${brl(o.expense)} e ${o.saved >= 0 ? `preservou ${brl(o.saved)}` : `ficou com fluxo de ${brl(o.saved)}`}.${top ? ` Seus maiores gastos foram ${top}.` : ""}`
    : "Ainda não há movimentações suficientes para interpretar seu mês. Conecte uma conta ou importe um documento para começar.";

  return (
    <section className="relative overflow-hidden rounded-lg border border-border/70 bg-card/80 p-5 sm:p-7">
      <div className="absolute inset-y-0 left-0 w-1 bg-primary" />
      <div className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-primary">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" /> Leitura atualizada
              do período
            </div>
            <h2 className="mt-2 max-w-3xl text-xl font-semibold leading-snug sm:text-2xl">
              {summary}
            </h2>
            <p className="mt-2 text-xs text-muted-foreground">
              Baseado em {o.txCount} movimentações entre {dateBR(o.period.start)} e{" "}
              {dateBR(o.period.end)}.
            </p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Configurar avisos financeiros"
            onClick={() => onOpen("settings")}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">
          <BriefMetric label="Disponível" value={brl(o.balance)} icon={Wallet} />
          <BriefMetric label="Entradas" value={brl(o.income)} icon={ArrowUpRight} positive />
          <BriefMetric label="Saídas" value={brl(o.expense)} icon={ArrowDownRight} />
          <BriefMetric
            label="Fluxo"
            value={brl(o.saved)}
            icon={o.saved >= 0 ? TrendingUp : TrendingDown}
            positive={o.saved >= 0}
          />
        </div>
        {!hasData && (
          <Button className="w-full sm:w-fit" onClick={() => onOpen("accounts")}>
            <Link2 className="mr-2 h-4 w-4" /> Conectar conta bancária
          </Button>
        )}
      </div>
    </section>
  );
}

function BriefMetric({
  label,
  value,
  icon: Icon,
  positive = false,
}: {
  label: string;
  value: string;
  icon: typeof Wallet;
  positive?: boolean;
}) {
  return (
    <div className="min-w-0 border-l border-border/60 pl-3">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className={`h-3.5 w-3.5 ${positive ? "text-emerald-400" : "text-primary"}`} />
        {label}
      </div>
      <div className="mt-1 truncate text-base font-semibold sm:text-xl" title={value}>
        {value}
      </div>
    </div>
  );
}

function ConsultantComposer() {
  const ask = useServerFn(financeConsultant);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof financeConsultant>> | null>(null);
  const [status, setStatus] = useState<"ready" | "submitted" | "error">("ready");

  const submit = async (text: string) => {
    const clean = text.trim();
    if (!clean || status === "submitted") return;
    setQuestion(clean);
    setStatus("submitted");
    try {
      setResult(await ask({ data: { question: clean } }));
      setStatus("ready");
    } catch {
      setStatus("error");
      toast.error("Não foi possível consultar suas finanças agora.");
    } finally {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  return (
    <section
      aria-labelledby="consultant-title"
      className="rounded-lg border border-primary/30 bg-primary/5 p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
          <Bot className="h-5 w-5" />
        </div>
        <div>
          <h2 id="consultant-title" className="font-semibold">
            Consultor Nexora
          </h2>
          <p className="text-xs text-muted-foreground">
            Pergunte usando seus dados financeiros reais.
          </p>
        </div>
      </div>
      {question && (
        <div className="mb-4 space-y-3" aria-live="polite">
          <Message from="user">
            <MessageContent>{question}</MessageContent>
          </Message>
          <Message from="assistant">
            <MessageContent>
              {status === "submitted" ? (
                <Shimmer>Consultando seus dados…</Shimmer>
              ) : result?.answer ? (
                <MessageResponse>{result.answer}</MessageResponse>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {result?.reason ?? "Não foi possível concluir a análise."}
                </p>
              )}
            </MessageContent>
          </Message>
        </div>
      )}
      <PromptInput onSubmit={(message) => submit(message.text)} className="bg-background/80">
        <PromptInputTextarea
          ref={inputRef}
          value={question && status === "submitted" ? "" : undefined}
          onChange={(e) => {
            if (question && status !== "submitted") setQuestion("");
          }}
          placeholder="Pergunte qualquer coisa sobre suas finanças..."
          autoFocus
        />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit status={status} disabled={status === "submitted"} />
        </PromptInputFooter>
      </PromptInput>
      <div className="mt-2 flex flex-wrap gap-2">
        {[
          "Quanto gastei este mês?",
          "Quais são meus maiores gastos?",
          "Como posso economizar?",
        ].map((suggestion) => (
          <Button
            key={suggestion}
            size="sm"
            variant="ghost"
            className="h-auto whitespace-normal px-2 py-1 text-left text-xs text-muted-foreground"
            onClick={() => submit(suggestion)}
          >
            {suggestion}
          </Button>
        ))}
      </div>
    </section>
  );
}

function PriorityInsight({
  item,
  prominent,
  onOpen,
}: {
  item: PriorityCard;
  prominent: boolean;
  onOpen: (panel: PanelKey) => void;
}) {
  const tone =
    item.tone === "danger"
      ? "border-rose-500/35 bg-rose-500/5"
      : item.tone === "warning"
        ? "border-amber-500/30 bg-amber-500/5"
        : item.tone === "positive"
          ? "border-emerald-500/25 bg-emerald-500/5"
          : "border-border/60 bg-card/60";
  return (
    <Card className={`${tone} ${prominent ? "lg:col-span-2" : ""}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-muted-foreground">{item.eyebrow}</p>
          <h3 className={`${prominent ? "text-lg" : "text-base"} mt-1 font-semibold`}>
            {item.title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
          <p className="mt-3 text-[11px] text-muted-foreground/80">Origem: {item.evidence}</p>
        </div>
        {item.panel && (
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Abrir detalhes: ${item.title}`}
            onClick={() => onOpen(item.panel as PanelKey)}
          >
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </Card>
  );
}

function RecentActivity({
  rows,
  loading,
  onOpen,
}: {
  rows: Awaited<ReturnType<typeof financeTransactions>>["rows"];
  loading: boolean;
  onOpen: () => void;
}) {
  return (
    <section aria-labelledby="recent-title" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="recent-title" className="text-lg font-semibold">
          Movimentações recentes
        </h2>
        <Button size="sm" variant="ghost" onClick={onOpen}>
          Ver detalhes <ArrowRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="p-4 text-sm text-muted-foreground">Atualizando movimentações…</div>
        ) : rows.length === 0 ? (
          <div className="p-5 text-sm text-muted-foreground">
            Nenhuma movimentação registrada. A Nexora não exibirá dados fictícios.
          </div>
        ) : (
          <ul className="divide-y divide-border/50">
            {rows.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-3 p-3 sm:p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{tx.description}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {dateBR(tx.transaction_date)} · {tx.payment_method || tx.kind}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-sm font-semibold ${tx.direction === "inflow" ? "text-emerald-400" : "text-foreground"}`}
                >
                  {tx.direction === "inflow" ? "+" : "−"} {brl(Number(tx.amount))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

function FinancialContext({
  data,
  goals,
  recurringCount,
  onOpen,
}: {
  data: OverviewData;
  goals: Awaited<ReturnType<typeof financeGoals>>;
  recurringCount: number;
  onOpen: (panel: PanelKey) => void;
}) {
  const items: { label: string; value: string; icon: typeof Wallet; panel: PanelKey }[] = [
    {
      label: "Orçamentos ativos",
      value: String(data.budgets.length),
      icon: CircleDollarSign,
      panel: "budgets",
    },
    { label: "Metas em andamento", value: String(goals.length), icon: Target, panel: "goals" },
    {
      label: "Contas e cartões",
      value: String(data.accounts.length + data.cards.length),
      icon: CreditCard,
      panel: "accounts",
    },
    {
      label: "Possíveis recorrências",
      value: String(recurringCount),
      icon: RefreshCw,
      panel: "recurring",
    },
  ];
  return (
    <section aria-labelledby="context-title" className="space-y-3">
      <h2 id="context-title" className="text-lg font-semibold">
        Seu contexto
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {items.map(({ label, value, icon: Icon, panel }) => (
          <Button
            key={panel}
            variant="outline"
            className="h-auto min-h-24 flex-col items-start gap-2 whitespace-normal p-3 text-left"
            onClick={() => onOpen(panel)}
          >
            <div className="flex w-full items-center justify-between">
              <Icon className="h-4 w-4 text-primary" />
              <span className="text-xl font-semibold">{value}</span>
            </div>
            <span className="text-xs text-muted-foreground">{label}</span>
          </Button>
        ))}
      </div>
    </section>
  );
}

function buildPriorityCards(
  data: OverviewData,
  alerts: Awaited<ReturnType<typeof financeAlerts>>,
  goals: Awaited<ReturnType<typeof financeGoals>>,
  recurring: Awaited<ReturnType<typeof financeRecurring>>,
): PriorityCard[] {
  const cards: PriorityCard[] = [];
  for (const alert of alerts.filter((a) => !a.read_at).slice(0, 2))
    cards.push({
      id: `alert-${alert.id}`,
      priority: alert.priority === "high" ? 1 : 2,
      eyebrow: "Alerta importante",
      title: alert.title,
      body: alert.message,
      evidence: `alerta registrado em ${new Date(alert.created_at).toLocaleDateString("pt-BR")}`,
      tone: alert.priority === "high" ? "danger" : "warning",
      panel: "alerts",
    });
  for (const budget of data.budgets.filter((b) => b.level !== "ok"))
    cards.push({
      id: `budget-${budget.id}`,
      priority: budget.level === "exceeded" ? 1 : 3,
      eyebrow: "Orçamento",
      title:
        budget.level === "exceeded"
          ? `Você ultrapassou o orçamento de ${budget.name}`
          : `${budget.name} está próximo do limite`,
      body: `${brl(budget.used)} utilizados de ${brl(budget.amount)} (${budget.percent.toFixed(0)}%).`,
      evidence: "soma das saídas desta categoria no mês",
      tone: budget.level === "exceeded" ? "danger" : "warning",
      panel: "budgets",
    });
  if (recurring.length)
    cards.push({
      id: "recurring",
      priority: 3,
      eyebrow: "Compromissos",
      title: `${recurring.length} possível${recurring.length === 1 ? " cobrança recorrente" : " cobranças recorrentes"}`,
      body: "A recorrência é uma hipótese baseada na repetição observada no seu histórico.",
      evidence: "padrões repetidos em três ou mais meses",
      tone: "warning",
      panel: "recurring",
    });
  for (const insight of data.insights)
    cards.push({
      id: `insight-${cards.length}`,
      priority:
        insight.title.includes("superaram") || insight.title.includes("aumentaram")
          ? 2
          : insight.title.includes("positivo")
            ? 6
            : 4,
      eyebrow: insight.confidence === "fact" ? "Leitura confirmada" : "Possível oportunidade",
      title: insight.title,
      body: insight.body,
      evidence: insight.evidence,
      tone: insight.title.includes("positivo") ? "positive" : "neutral",
    });
  for (const goal of goals.slice(0, 1)) {
    const target = Number(goal.target_amount);
    const saved = Number(goal.saved_amount ?? 0);
    const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
    cards.push({
      id: `goal-${goal.id}`,
      priority: pct >= 80 ? 5 : 6,
      eyebrow: "Meta financeira",
      title: `${goal.title}: ${pct.toFixed(0)}% concluída`,
      body: `Faltam ${brl(Math.max(0, target - saved))} para atingir o objetivo.`,
      evidence: `${brl(saved)} acumulados de ${brl(target)}`,
      tone: pct >= 80 ? "positive" : "neutral",
      panel: "goals",
    });
  }
  return cards.sort((a, b) => a.priority - b.priority).slice(0, 6);
}

function ContextPanel({
  panel,
  onClose,
  data,
}: {
  panel: PanelKey | null;
  onClose: () => void;
  data: OverviewData;
}) {
  const title: Record<PanelKey, string> = {
    transactions: "Movimentações",
    accounts: "Contas e cartões",
    budgets: "Orçamentos",
    goals: "Metas",
    alerts: "Alertas",
    settings: "Preferências de avisos",
    recurring: "Compromissos recorrentes",
  };
  return (
    <Dialog open={panel !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{panel ? title[panel] : "Detalhes"}</DialogTitle>
          <DialogDescription>
            Informações e ações abertas no contexto da sua central financeira.
          </DialogDescription>
        </DialogHeader>
        {panel === "transactions" && <TransactionsTab />}
        {panel === "accounts" && <AccountsTab data={data} />}
        {panel === "budgets" && <BudgetsTab />}
        {panel === "goals" && <GoalsTab />}
        {panel === "alerts" && <AlertsTab />}
        {panel === "settings" && <SettingsTab />}
        {panel === "recurring" && <RecurringPanel />}
      </DialogContent>
    </Dialog>
  );
}

function RecurringPanel() {
  const recurring = useQuery({ queryKey: ["fai", "recurring"], queryFn: () => financeRecurring() });
  if (recurring.isLoading)
    return <p className="text-sm text-muted-foreground">Analisando recorrências…</p>;
  if (!recurring.data?.length)
    return <Empty text="Nenhum padrão recorrente identificado até agora." />;
  return (
    <div className="space-y-2">
      {recurring.data.map((item) => (
        <Card key={item.id}>
          <div className="text-sm font-medium">{item.description}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            Valor médio {brl(Number(item.average_amount))} · {item.occurrences} lançamentos ·
            hipótese de recorrência
          </div>
        </Card>
      ))}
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
                if (e.key === "Enter") {
                  setTerm(search);
                  setPage(0);
                }
              }}
              placeholder="Buscar por descrição ou estabelecimento"
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              setTerm(search);
              setPage(0);
            }}
          >
            Buscar
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Select
            value={direction}
            onValueChange={(v) => {
              setDirection(v as typeof direction);
              setPage(0);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Entradas e saídas</SelectItem>
              <SelectItem value="inflow">Somente entradas</SelectItem>
              <SelectItem value="outflow">Somente saídas</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={order}
            onValueChange={(v) => {
              setOrder(v as typeof order);
              setPage(0);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Mais recentes</SelectItem>
              <SelectItem value="amount">Maiores valores</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {query.isLoading && (
        <Card className="text-sm text-muted-foreground">Carregando movimentações…</Card>
      )}
      {query.isError && (
        <Card className="text-sm text-rose-300">Não foi possível carregar as movimentações.</Card>
      )}
      {query.data && query.data.rows.length === 0 && (
        <Empty text="Nenhuma movimentação encontrada com estes filtros." />
      )}

      {query.data && query.data.rows.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <ul className="divide-y divide-border/50">
            {query.data.rows.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => {
                    setDetail(t as unknown as Record<string, unknown>);
                    setAnswer(null);
                  }}
                  className="w-full text-left p-3 sm:p-4 hover:bg-background/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{t.description}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {dateBR(t.transaction_date)} · {t.payment_method || t.kind}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-semibold shrink-0 ${t.direction === "inflow" ? "text-emerald-400" : "text-foreground"}`}
                    >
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
          <Button
            size="sm"
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </Button>
          <span>
            Página {page + 1} de {pages} · {total} movimentações
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      )}

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words">
              {String(detail?.["description"] ?? "")}
            </DialogTitle>
            <DialogDescription>Detalhes da movimentação registrada.</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Valor" value={brl(Number(detail["amount"]))} />
                <Field label="Data" value={dateBR(String(detail["transaction_date"]))} />
                <Field
                  label="Tipo"
                  value={detail["direction"] === "inflow" ? "Entrada" : "Saída"}
                />
                <Field
                  label="Método"
                  value={String(detail["payment_method"] ?? detail["kind"] ?? "—")}
                />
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
                      await setCategory({
                        data: { transactionId: String(detail["id"]), categoryId: v },
                      });
                      setDetail({ ...detail, category_id: v, category_source: "user" });
                      qc.invalidateQueries({ queryKey: ["fai"] });
                      toast.success(
                        "Categoria atualizada. A Nexora vai usar essa correção nas próximas vezes.",
                      );
                    } catch {
                      toast.error("Não foi possível atualizar a categoria.");
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {(categories.data ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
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
                    const r = await askConsultant({
                      data: {
                        transactionId: String(detail["id"]),
                        question: "Explique esta movimentação com base nos meus dados.",
                      },
                    });
                    setAnswer(r.answer ?? r.reason ?? null);
                  } catch {
                    setAnswer("Não foi possível consultar agora.");
                  } finally {
                    setAsking(false);
                  }
                }}
              >
                {asking ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Bot className="h-4 w-4 mr-2" />
                )}
                Perguntar à Nexora sobre esta movimentação
              </Button>
              {answer && (
                <div className="rounded-lg border border-border/50 bg-background/40 p-3 text-xs whitespace-pre-wrap">
                  {answer}
                </div>
              )}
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

type ConnectState =
  | "idle"
  | "connecting"
  | "redirecting"
  | "waiting"
  | "syncing"
  | "connected"
  | "reconnect_required"
  | "cancelled"
  | "error";

const CONNECT_LABEL: Record<ConnectState, string> = {
  idle: "Conectar conta",
  connecting: "Preparando conexão segura...",
  redirecting: "Redirecionando para sua instituição financeira...",
  waiting: "Aguardando autorização...",
  syncing: "Sincronizando seus dados...",
  connected: "Conta conectada",
  reconnect_required: "É necessário reconectar sua conta",
  cancelled: "Conexão cancelada",
  error: "Não foi possível conectar sua conta",
};

function useBankConnectFlow() {
  const qc = useQueryClient();
  const start = useServerFn(financeStartConnection);
  const complete = useServerFn(financeCompleteConnection);
  const [state, setState] = useState<ConnectState>("idle");
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const sessionState = useRef<string | null>(null);
  const timers = useRef<ReturnType<typeof setInterval>[]>([]);

  const clearTimers = () => {
    for (const t of timers.current) clearInterval(t);
    timers.current = [];
  };

  const close = () => {
    clearTimers();
    setAuthUrl(null);
    sessionState.current = null;
  };

  const finalize = async (payload: { itemId?: string; cancelled?: boolean }) => {
    const st = sessionState.current;
    if (!st) return;
    setState("syncing");
    try {
      const r = await complete({
        data: {
          state: st,
          ...(payload.itemId ? { itemId: payload.itemId } : {}),
          ...(payload.cancelled ? { cancelled: true } : {}),
        },
      });
      if (r.status === "connected") {
        close();
        setState("connected");
        setDetail(`${r.institution} conectada. ${r.imported} movimentações importadas.`);
        toast.success("Conta conectada com sucesso.");
      } else if (r.status === "reconnect_required") {
        close();
        setState("reconnect_required");
        setDetail("Precisamos que você autorize novamente a conexão com sua instituição financeira.");
      } else if (r.status === "cancelled") {
        close();
        setState("cancelled");
        setDetail("A autorização foi cancelada.");
      } else if (r.status === "expired") {
        close();
        setState("error");
        setDetail("A conexão expirou. Reconecte sua conta.");
      } else if (r.status === "waiting") {
        setState("waiting");
        setDetail("Seu banco ainda não concluiu a autorização.");
        return;
      } else if (r.status === "unavailable") {
        close();
        setState("error");
        setDetail("A conexão bancária está indisponível agora.");
      } else {
        close();
        setState("error");
        setDetail("Não conseguimos concluir a conexão.");
      }
    } catch {
      close();
      setState("error");
      setDetail("Não conseguimos concluir a conexão.");
    } finally {
      qc.invalidateQueries({ queryKey: ["fai"] });
    }
  };

  // Retorno do fluxo oficial do provedor (mensagem da própria janela segura).
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!sessionState.current) return;
      const raw = event.data as unknown;
      if (!raw || typeof raw !== "object") return;
      const msg = raw as Record<string, unknown>;
      const kind = String(msg["event"] ?? msg["type"] ?? "").toUpperCase();
      const nested = (msg["data"] ?? msg["item"] ?? {}) as Record<string, unknown>;
      const item = (nested["item"] ?? nested) as Record<string, unknown>;
      const itemId = typeof item["id"] === "string" ? item["id"] : undefined;
      if (kind.includes("SUCCESS") || (itemId && kind.includes("ITEM"))) {
        void finalize(itemId ? { itemId } : {});
      } else if (kind.includes("EXIT") || kind.includes("CLOSE") || kind.includes("CANCEL")) {
        void finalize({ cancelled: true });
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = async (
    opts: { connectionId?: string; institutionId?: string; institutionName?: string } = {},
  ) => {
    setDetail(null);
    setState("connecting");
    try {
      const r = await start({ data: opts });
      if (r.status !== "ready") {
        setState("error");
        setDetail(
          "A conexão bancária está indisponível agora. Nenhum dado foi criado ou simulado.",
        );
        return;
      }
      sessionState.current = r.state;
      setAuthUrl(r.authorizationUrl);
      setState("redirecting");
      setTimeout(() => setState((s) => (s === "redirecting" ? "waiting" : s)), 1500);

      clearTimers();
      // Reconciliação no servidor: o identificador é descoberto sozinho.
      const poll = setInterval(() => void finalize({}), 8000);
      timers.current.push(poll);
      // Nunca deixa a interface presa: tempo limite explícito.
      const timeout = setInterval(() => {
        close();
        setState("error");
        setDetail("A autorização demorou demais. Tente conectar novamente.");
      }, 8 * 60000);
      timers.current.push(timeout);
    } catch {
      setState("error");
      setDetail("Não conseguimos preparar a conexão agora.");
    }
  };

  const cancel = () => void finalize({ cancelled: true });

  return { state, detail, authUrl, begin, cancel, close, label: CONNECT_LABEL[state] };
}

function BankConnectCard({ providerAvailable }: { providerAvailable: boolean }) {
  const flow = useBankConnectFlow();
  const [picking, setPicking] = useState(false);
  const [term, setTerm] = useState("");
  const listInstitutions = useServerFn(financeInstitutions);
  const busy = ["connecting", "redirecting", "waiting", "syncing"].includes(flow.state);

  const institutions = useQuery({
    queryKey: ["fai", "institutions"],
    queryFn: () => listInstitutions({}),
    enabled: picking,
    staleTime: 10 * 60_000,
  });

  const options = (institutions.data?.institutions ?? []).filter((i) =>
    i.name.toLowerCase().includes(term.trim().toLowerCase()),
  );

  const choose = (institution?: { id: string; name: string }) => {
    setPicking(false);
    setTerm("");
    void flow.begin(
      institution ? { institutionId: institution.id, institutionName: institution.name } : {},
    );
  };

  return (
    <>
      <Card>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Landmark className="h-4 w-4" /> Conectar conta bancária
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Conecte sua conta com segurança para permitir que a Nexora organize seus saldos, contas e
          movimentações autorizadas. Você autoriza direto na sua instituição financeira: a Nexora
          nunca pede senha, PIN ou código do banco.
        </p>
        <Button
          className="mt-3 h-11 w-full text-sm"
          disabled={busy}
          onClick={() => setPicking(true)}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Link2 className="h-4 w-4 mr-2" />
          )}
          {flow.state === "idle" ? "+ Conectar conta" : flow.label}
        </Button>
        <p className="mt-2 text-[11px] text-muted-foreground">🔒 Conexão segura</p>
        {flow.detail && (
          <p
            className={`mt-2 text-[11px] ${flow.state === "connected" ? "text-emerald-300" : "text-amber-300"}`}
          >
            {flow.detail}
          </p>
        )}
        {!providerAvailable && (
          <p className="mt-2 text-[11px] text-amber-300">
            A conexão bancária está indisponível no momento.
          </p>
        )}
      </Card>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="max-w-[min(100vw-1rem,420px)]">
          <DialogHeader>
            <DialogTitle className="text-sm">Escolha seu banco</DialogTitle>
            <DialogDescription className="text-xs">
              Selecione sua instituição. Em seguida você preenche os dados de acesso na tela oficial
              dela, com segurança.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar banco"
            className="h-10 text-sm"
          />
          <div className="grid grid-cols-1 gap-2 max-h-[48vh] overflow-y-auto pr-1">
            {institutions.isLoading && (
              <p className="text-xs text-muted-foreground">Carregando bancos disponíveis...</p>
            )}
            {!institutions.isLoading && options.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhum banco encontrado com esse nome. Use o botão abaixo para escolher na tela
                oficial.
              </p>
            )}
            {options.map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => choose(inst)}
                className="flex w-full items-center gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-3 text-left text-sm transition hover:bg-muted/40"
              >
                {inst.logoUrl ? (
                  <img
                    src={inst.logoUrl}
                    alt={inst.name}
                    className="h-8 w-8 shrink-0 rounded-lg object-contain bg-white/5"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-semibold text-primary">
                    {inst.name.charAt(0)}
                  </span>
                )}
                <span className="truncate">{inst.name}</span>
              </button>
            ))}
          </div>
          <Button className="h-11 w-full text-sm" onClick={() => choose()}>
            <Landmark className="h-4 w-4 mr-2" /> O meu banco
          </Button>
          <p className="text-[11px] text-muted-foreground">
            🔒 Os dados de acesso são informados direto na instituição. A Nexora nunca vê sua senha,
            PIN ou código.
          </p>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(flow.authUrl)}
        onOpenChange={(open) => {
          if (!open) flow.cancel();
        }}
      >
        <DialogContent className="max-w-[min(100vw-1rem,720px)] p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4">
            <DialogTitle className="text-sm">Autorização segura</DialogTitle>
            <DialogDescription className="text-xs">{flow.label}</DialogDescription>
          </DialogHeader>
          {flow.authUrl && (
            <iframe
              title="Autorização da instituição financeira"
              src={flow.authUrl}
              className="h-[70vh] w-full border-0 bg-background"
              allow="clipboard-write"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ConnectionCard({ connection }: { connection: OverviewData["connections"][number] }) {
  const qc = useQueryClient();
  const sync = useServerFn(financeSync);
  const disconnect = useServerFn(financeDisconnect);
  const flow = useBankConnectFlow();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const c = connection;

  const doSync = async () => {
    setBusy(true);
    try {
      const r = await sync({ data: { connectionId: c.id } });
      if (r.status === "synced") toast.success("Dados atualizados agora.");
      else if (r.status === "unavailable")
        toast.error("A conexão bancária está indisponível agora.");
      else
        toast.error("Não conseguimos atualizar seus dados agora. Tente novamente mais tarde.");
      qc.invalidateQueries({ queryKey: ["fai"] });
    } catch {
      toast.error("Não conseguimos atualizar seus dados agora. Tente novamente mais tarde.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card>
        <div className="flex items-start gap-2">
          <Landmark className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{c.institution_name}</div>
            <div className="text-[11px] text-muted-foreground">
              ● {statusLabel(c.status)} ·{" "}
              {c.last_synced_at
                ? `Última sincronização: ${new Date(c.last_synced_at).toLocaleString("pt-BR")}`
                : "Ainda não sincronizada"}
            </div>
            {c.status === "reconnect_required" && (
              <p className="mt-1 text-[11px] text-amber-300">
                Precisamos que você autorize novamente a conexão com sua instituição financeira.
              </p>
            )}
            {c.status === "error" && (
              <p className="mt-1 text-[11px] text-amber-300">
                Não conseguimos sincronizar os dados neste momento. Tentaremos novamente.
              </p>
            )}
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void doSync()}>
            {busy ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            {busy ? "Sincronizando..." : "Sincronizar agora"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void flow.begin({ connectionId: c.id })}>
            <Link2 className="h-4 w-4 mr-2" /> Reconectar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-300"
            onClick={() => setConfirming(true)}
          >
            Desconectar
          </Button>
        </div>
        {flow.detail && <p className="mt-2 text-[11px] text-amber-300">{flow.detail}</p>}
      </Card>

      <Dialog
        open={Boolean(flow.authUrl)}
        onOpenChange={(open) => {
          if (!open) flow.cancel();
        }}
      >
        <DialogContent className="max-w-[min(100vw-1rem,720px)] p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4">
            <DialogTitle className="text-sm">Autorização segura</DialogTitle>
            <DialogDescription className="text-xs">{flow.label}</DialogDescription>
          </DialogHeader>
          {flow.authUrl && (
            <iframe
              title="Autorização da instituição financeira"
              src={flow.authUrl}
              className="h-[70vh] w-full border-0 bg-background"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="max-w-[min(100vw-1rem,420px)]">
          <DialogHeader>
            <DialogTitle className="text-sm">Desconectar esta conta?</DialogTitle>
            <DialogDescription className="text-xs">
              Isso interromperá a sincronização automática dos dados desta instituição com a
              Nexora. Seu histórico já registrado é preservado.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              className="bg-rose-500/90 hover:bg-rose-500"
              onClick={async () => {
                setConfirming(false);
                await disconnect({ data: { connectionId: c.id, removeData: false } });
                toast.success("Conexão desconectada. A sincronização foi interrompida.");
                qc.invalidateQueries({ queryKey: ["fai"] });
              }}
            >
              Desconectar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AccountsTab({ data }: { data: OverviewData }) {
  const active = data.connections.filter((c) => c.status !== "revoked");

  return (
    <div className="space-y-4">
      {active.length === 0 && <BankConnectCard providerAvailable={data.providerAvailable} />}

      {active.length > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          {active.map((c) => (
            <ConnectionCard key={c.id} connection={c} />
          ))}
        </div>
      )}

      {active.length > 0 && <BankConnectCard providerAvailable={data.providerAvailable} />}

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <Landmark className="h-4 w-4" /> Contas
          </h3>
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
                    <div className="text-sm font-semibold shrink-0">
                      {brl(a.balance == null ? null : Number(a.balance))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <CreditCard className="h-4 w-4" /> Cartões
          </h3>
          {data.cards.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum cartão sincronizado.</p>
          ) : (
            <ul className="space-y-2">
              {data.cards.map((c) => {
                const limit = c.credit_limit == null ? null : Number(c.credit_limit);
                const available = c.available_limit == null ? null : Number(c.available_limit);
                const usage =
                  limit && available != null ? ((limit - available) / limit) * 100 : null;
                return (
                  <li
                    key={c.id}
                    className="rounded-lg border border-border/50 bg-background/40 p-3"
                  >
                    <div className="flex justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm truncate">{c.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {c.brand ?? c.institution_name ?? "—"}
                        </div>
                      </div>
                      <div className="text-xs shrink-0">
                        {limit == null ? "Limite não informado" : `Limite ${brl(limit)}`}
                      </div>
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
    case "synced":
      return "sincronizado";
    case "syncing":
      return "sincronizando";
    case "pending":
      return "aguardando";
    case "error":
      return "erro na última tentativa";
    case "revoked":
      return "conexão revogada";
    case "reconnect_required":
      return "reconexão necessária";
    case "unavailable":
      return "conexão indisponível";
    default:
      return s;
  }
}

/* ------------------------------ Orçamentos ------------------------------ */

function BudgetsTab() {
  const qc = useQueryClient();
  const budgets = useQuery({
    queryKey: ["fai", "budgets"],
    queryFn: () => financeSaveBudgetsList(),
  });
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
            <SelectTrigger>
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              {(categories.data ?? []).map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Valor (R$)"
          />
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
        <p className="mt-2 text-[11px] text-muted-foreground">
          Avisos em 70%, 85% e 100% do valor definido.
        </p>
      </Card>

      {budgets.isLoading && (
        <Card className="text-sm text-muted-foreground">Carregando orçamentos…</Card>
      )}
      {budgets.data && budgets.data.length === 0 && (
        <Empty text="Nenhum orçamento definido ainda." />
      )}
      {(budgets.data ?? []).map((b) => (
        <Card key={b.id}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{b.name}</div>
              <div className="text-[11px] text-muted-foreground">
                {brl(b.used)} de {brl(b.amount)} · restam {brl(b.remaining)}
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="text-rose-300"
              onClick={async () => {
                await remove({ data: { id: b.id } });
                qc.invalidateQueries({ queryKey: ["fai"] });
              }}
            >
              Remover
            </Button>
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
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <PiggyBank className="h-4 w-4" /> Plano para economizar
        </h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nome da meta"
          />
          <Input
            type="number"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="Objetivo total (R$)"
          />
          <Input
            type="number"
            value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
            placeholder="Por mês (R$)"
          />
        </div>
        <Button
          className="mt-3 w-full sm:w-auto"
          disabled={!title || !Number(target)}
          onClick={async () => {
            await save({
              data: {
                title,
                targetAmount: Number(target),
                monthlyTarget: Number(monthly) || undefined,
              },
            });
            setTarget("");
            setMonthly("");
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
            <div className="text-[11px] text-muted-foreground mt-1">
              {pct.toFixed(0)}% do objetivo
            </div>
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
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Bot className="h-4 w-4" /> Consultor Nexora
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          A análise usa somente totais e variações do seu período. Nenhum dado bancário completo é
          enviado, e nada é inventado: sem dados suficientes, a Nexora avisa.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pergunte algo sobre suas finanças"
          />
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
          <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm whitespace-pre-wrap">
            {result.answer}
          </div>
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
          <p className="text-xs text-muted-foreground mt-1">
            Nenhum padrão recorrente identificado até agora.
          </p>
        )}
        <ul className="mt-2 space-y-2">
          {(recurring.data ?? []).map((r) => (
            <li key={r.id} className="rounded-lg border border-border/50 bg-background/40 p-3">
              <div className="text-sm truncate">{r.description}</div>
              <div className="text-[11px] text-muted-foreground">
                Valor médio {brl(Number(r.average_amount))} · {r.occurrences} lançamentos · hipótese
                de recorrência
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
  const alerts = useQuery({
    queryKey: ["fai", "alerts"],
    queryFn: () => financeAlerts(),
    refetchInterval: 30_000,
  });
  const markRead = useServerFn(financeMarkAlertRead);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await markRead({ data: {} });
            qc.invalidateQueries({ queryKey: ["fai"] });
          }}
        >
          Marcar tudo como lido
        </Button>
      </div>
      {alerts.isLoading && (
        <Card className="text-sm text-muted-foreground">Carregando alertas…</Card>
      )}
      {alerts.data && alerts.data.length === 0 && <Empty text="Nenhum alerta registrado ainda." />}
      {(alerts.data ?? []).map((a) => (
        <Card key={a.id} className={a.read_at ? "opacity-70" : "border-primary/30"}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-medium">{a.title}</div>
              <div className="text-xs text-muted-foreground mt-1 break-words">{a.message}</div>
              <div className="text-[11px] text-muted-foreground/70 mt-1">
                {new Date(a.created_at).toLocaleString("pt-BR")} · prioridade {a.priority} ·{" "}
                {a.read_at ? "lido" : "não lido"}
              </div>
            </div>
            {!a.read_at && (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await markRead({ data: { alertId: a.id } });
                  qc.invalidateQueries({ queryKey: ["fai"] });
                }}
              >
                Marcar lido
              </Button>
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
  const current = useMemo(
    () => local ?? (prefs.data as unknown as Record<string, boolean | number> | undefined) ?? null,
    [local, prefs.data],
  );

  if (!current)
    return <Card className="text-sm text-muted-foreground">Carregando preferências…</Card>;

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
            <Switch
              checked={Boolean(current["channel_email"])}
              onCheckedChange={(v) => set("channel_email", v)}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Avisos dentro da Nexora</span>
            <Switch
              checked={Boolean(current["channel_internal"])}
              onCheckedChange={(v) => set("channel_internal", v)}
            />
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
