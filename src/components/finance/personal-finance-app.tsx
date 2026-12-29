import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Plus, Search, Target, Wallet, TrendingUp,
  MessageCircle, Send, Loader2, Trash2, Landmark, ChevronRight, CalendarClock,
  Eye, EyeOff, ReceiptText,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  personalFinanceState, personalCreateAccount, personalAddEntry, personalDeleteEntry,
  personalSaveGoal, personalCopilot,
} from "@/lib/finance/personal.functions";
import { financeSaveBudget } from "@/lib/finance/finance-ai.functions";
import { parseNaturalEntry, today as todayIso } from "@/lib/finance/ledger";
import { FinanceAIModule } from "./finance-ai-module";

type State = Awaited<ReturnType<typeof personalFinanceState>>;
const brl = (n: number) => (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dmy = (iso: string) => iso.split("-").reverse().join("/");
const QK = ["personal-finance"];

type OptimisticEntryInput = {
  accountId: string;
  type: "inflow" | "outflow" | "transfer";
  amount: number;
  description: string;
  categoryId: string | null;
  date: string;
  paymentMethod: string | null;
  recurrence: "none" | "weekly" | "monthly" | "yearly";
  notes: string | null;
  toAccountId: string | null;
};

function applyOptimisticEntry(state: State | undefined, input: OptimisticEntryInput, id: string): State | undefined {
  if (!state) return state;
  const today = state.today;
  const scheduled = input.date > today;
  const amount = Math.round(input.amount * 100) / 100;
  const isTransfer = input.type === "transfer";
  const isInflow = input.type === "inflow";
  const kind = isTransfer ? "transfer" : isInflow ? "income" : "expense";
  const direction = isInflow ? "inflow" : "outflow";
  const category = state.categories.find((item: any) => item.id === input.categoryId);
  const tx = {
    id,
    account_id: input.accountId,
    transfer_account_id: isTransfer ? input.toAccountId : null,
    direction,
    kind,
    amount,
    description: input.description,
    transaction_date: input.date,
    status: scheduled ? "scheduled" : "posted",
    recurring: input.recurrence !== "none",
    recurrence: input.recurrence === "none" ? null : input.recurrence,
    source: "manual",
    provider: "manual",
    payment_method: input.paymentMethod,
    category_id: input.categoryId,
    category_name: category?.name ?? null,
    notes: input.notes,
    created_at: new Date().toISOString(),
    optimistic: true,
  };
  const accounts = state.accounts.map((account: any) => {
    if (scheduled) return account;
    const delta = isTransfer
      ? account.id === input.accountId ? -amount : account.id === input.toAccountId ? amount : 0
      : account.id === input.accountId ? (isInflow ? amount : -amount) : 0;
    if (!delta) return account;
    return {
      ...account,
      estimated_balance: Math.round((Number(account.estimated_balance) + delta) * 100) / 100,
      estimated_with_yield: Math.round((Number(account.estimated_with_yield) + delta) * 100) / 100,
    };
  });
  const affectsMonth = !scheduled && input.date.startsWith(today.slice(0, 7)) && input.date <= today && !isTransfer;
  const month = affectsMonth
    ? { ...state.month, income: state.month.income + (isInflow ? amount : 0), expense: state.month.expense + (isInflow ? 0 : amount) }
    : state.month;
  return {
    ...state,
    accounts,
    totalBalance: Math.round(accounts.reduce((sum: number, account: any) => sum + Number(account.estimated_with_yield), 0) * 100) / 100,
    transactions: [tx, ...state.transactions],
    month,
  } as State;
}


function rollbackOptimisticEntry(state: State | undefined, input: OptimisticEntryInput, id: string): State | undefined {
  if (!state) return state;
  // A refetch may already have replaced the provisional row with server data.
  // In that case, do not reverse the balance again or overwrite newer state.
  if (!state.transactions.some((transaction: any) => transaction.id === id)) return state;

  const scheduled = input.date > state.today;
  const amount = Math.round(input.amount * 100) / 100;
  const isTransfer = input.type === "transfer";
  const isInflow = input.type === "inflow";
  const accounts = state.accounts.map((account: any) => {
    if (scheduled) return account;
    const delta = isTransfer
      ? account.id === input.accountId ? amount : account.id === input.toAccountId ? -amount : 0
      : account.id === input.accountId ? (isInflow ? -amount : amount) : 0;
    if (!delta) return account;
    return {
      ...account,
      estimated_balance: Math.round((Number(account.estimated_balance) + delta) * 100) / 100,
      estimated_with_yield: Math.round((Number(account.estimated_with_yield) + delta) * 100) / 100,
    };
  });
  const affectsMonth = !scheduled && input.date.startsWith(state.today.slice(0, 7)) && input.date <= state.today && !isTransfer;
  const month = affectsMonth
    ? { ...state.month, income: state.month.income - (isInflow ? amount : 0), expense: state.month.expense - (isInflow ? 0 : amount) }
    : state.month;
  return {
    ...state,
    accounts,
    totalBalance: Math.round(accounts.reduce((sum: number, account: any) => sum + Number(account.estimated_with_yield), 0) * 100) / 100,
    transactions: state.transactions.filter((transaction: any) => transaction.id !== id),
    month,
  } as State;
}

function parseMoneyInput(v: string): number {
  const digits = v.replace(/\D/g, "");
  return digits ? Number(digits) / 100 : 0;
}
function MoneyInput({ value, onChange, autoFocus, id }: { value: number; onChange: (n: number) => void; autoFocus?: boolean; id?: string }) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoFocus={autoFocus}
      value={value ? brl(value) : ""}
      placeholder="R$ 0,00"
      onChange={(e) => onChange(parseMoneyInput(e.target.value))}
      className="h-14 text-2xl font-semibold tracking-tight"
    />
  );
}

export function PersonalFinanceApp() {
  const fetchState = useServerFn(personalFinanceState);
  const q = useQuery({ queryKey: QK, queryFn: () => fetchState() });
  const [justCreated, setJustCreated] = useState(false);

  if (q.isLoading) return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (q.error) return (
    <div className="rounded-2xl border border-border p-6 text-center">
      <p className="text-sm text-muted-foreground">Não foi possível carregar seu Financeiro.</p>
      <Button className="mt-3" onClick={() => q.refetch()}>Tentar novamente</Button>
    </div>
  );
  const s = q.data!;
  return (
    <AnimatePresence mode="wait">
      {s.accounts.length === 0 ? (
        <motion.div key="onb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.98 }}>
          <Onboarding onDone={async () => { await q.refetch(); setJustCreated(true); }} />
        </motion.div>
      ) : (
        <motion.div key="app" initial={{ opacity: 0, y: justCreated ? 24 : 0 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <Dashboard s={s} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─────────────────────────── Onboarding ─────────────────────────── */

type Onb = { bank: string; holder: string; balance: number; yields: boolean | null; type: "cdi" | "fixed" | "other" | null; cdi: number; fixed: number; note: string };

function Onboarding({ onDone }: { onDone: () => Promise<void> }) {
  const create = useServerFn(personalCreateAccount);
  const [v, setV] = useState<Onb>({ bank: "", holder: "", balance: 0, yields: null, type: null, cdi: 100, fixed: 0, note: "" });
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [customCdi, setCustomCdi] = useState(false);

  const steps = useMemo(() => {
    const list = ["bank", "holder", "balance", "yields"];
    if (v.yields) {
      list.push("type");
      if (v.type === "cdi") list.push("cdi");
      if (v.type === "fixed") list.push("fixed");
      if (v.type === "other") list.push("other");
    }
    list.push("confirm");
    return list;
  }, [v.yields, v.type]);
  const cur = steps[step]!;
  const next = () => setStep((i) => Math.min(i + 1, steps.length - 1));
  const back = () => setStep((i) => Math.max(0, i - 1));
  const canNext =
    (cur === "bank" && v.bank.trim()) || (cur === "holder" && v.holder.trim()) || cur === "balance" ||
    (cur === "cdi" && v.cdi > 0) || (cur === "fixed" && v.fixed > 0) || cur === "other";

  const finish = async () => {
    setSaving(true);
    try {
      await create({ data: {
        bankName: v.bank.trim(), holderName: v.holder.trim(), initialBalance: v.balance,
        yieldEnabled: !!v.yields, yieldType: v.yields ? v.type : null,
        cdiPercentage: v.yields && v.type === "cdi" ? v.cdi : null,
        fixedRate: v.yields && v.type === "fixed" ? v.fixed : null,
        yieldNote: v.yields && v.type === "other" ? v.note || null : null,
      } });
      await onDone();
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível criar a conta.");
      setSaving(false);
    }
  };

  const yieldLabel = !v.yields ? "Não rende" : v.type === "cdi" ? `${v.cdi.toLocaleString("pt-BR")}% do CDI` : v.type === "fixed" ? `${v.fixed.toLocaleString("pt-BR")}% ao ano` : v.note || "Outra forma";

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col px-3 py-6 sm:py-10">
      <div className="mb-10 flex items-center gap-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full bg-primary" animate={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">{step + 1}/{steps.length}</span>
      </div>
      <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Configurar conta</p>
      <AnimatePresence mode="wait">
        <motion.div key={cur} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }} className="flex-1">
          <form onSubmit={(e) => { e.preventDefault(); if (canNext) next(); }} className="space-y-6">
            {cur === "bank" && <Q title="Qual é o nome do seu banco?"><Input autoFocus className="h-14 text-lg" placeholder="Ex.: Nubank" value={v.bank} onChange={(e) => setV({ ...v, bank: e.target.value })} maxLength={80} /></Q>}
            {cur === "holder" && <Q title="Qual é o nome do titular da conta?"><Input autoFocus className="h-14 text-lg" placeholder="Nome completo" value={v.holder} onChange={(e) => setV({ ...v, holder: e.target.value })} maxLength={120} /></Q>}
            {cur === "balance" && <Q title="Quanto você tem atualmente nessa conta?"><MoneyInput autoFocus value={v.balance} onChange={(n) => setV({ ...v, balance: n })} /></Q>}
            {cur === "yields" && (
              <Q title="Seu dinheiro rende?">
                <div className="grid grid-cols-2 gap-3">
                  {[true, false].map((b) => (
                    <Choice key={String(b)} active={v.yields === b} onClick={() => { setV({ ...v, yields: b, type: b ? v.type : null }); setTimeout(next, 120); }}>{b ? "Sim" : "Não"}</Choice>
                  ))}
                </div>
              </Q>
            )}
            {cur === "type" && (
              <Q title="Como seu dinheiro rende?">
                <div className="grid gap-3">
                  {([["cdi", "% do CDI"], ["fixed", "Taxa fixa ao ano"], ["other", "Outra forma de rendimento"]] as const).map(([k, l]) => (
                    <Choice key={k} active={v.type === k} onClick={() => { setV({ ...v, type: k }); setTimeout(next, 120); }}>{l}</Choice>
                  ))}
                </div>
              </Q>
            )}
            {cur === "cdi" && (
              <Q title="Qual é o percentual do CDI?">
                <div className="grid grid-cols-4 gap-2">
                  {[100, 105, 110, 120].map((p) => (
                    <Choice key={p} active={!customCdi && v.cdi === p} onClick={() => { setCustomCdi(false); setV({ ...v, cdi: p }); }}>{p}%</Choice>
                  ))}
                </div>
                <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={() => setCustomCdi(true)}>Outro valor</button>
                {customCdi && <Input autoFocus inputMode="decimal" className="h-12" placeholder="Ex.: 102" onChange={(e) => setV({ ...v, cdi: Number(e.target.value.replace(",", ".")) || 0 })} />}
              </Q>
            )}
            {cur === "fixed" && <Q title="Qual é a taxa ao ano?"><Input autoFocus inputMode="decimal" className="h-14 text-lg" placeholder="Ex.: 10,5 (% ao ano)" onChange={(e) => setV({ ...v, fixed: Number(e.target.value.replace(",", ".")) || 0 })} /></Q>}
            {cur === "other" && <Q title="Descreva como seu dinheiro rende"><Input autoFocus className="h-14" placeholder="Ex.: poupança" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} maxLength={200} /><p className="text-xs text-muted-foreground">Essa forma não tem cálculo automático; o saldo seguirá seus lançamentos.</p></Q>}
            {cur === "confirm" && (
              <div className="space-y-6">
                <h2 className="text-3xl font-semibold tracking-tight">Sua conta está pronta.</h2>
                <dl className="divide-y divide-border rounded-2xl border border-border bg-card/60">
                  {[["Banco", v.bank], ["Titular", v.holder], ["Saldo informado", brl(v.balance)], ["Rendimento", yieldLabel]].map(([k, val]) => (
                    <div key={k} className="flex items-center justify-between gap-4 px-4 py-3"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="text-right font-medium">{val}</dd></div>
                  ))}
                </dl>
                <Button type="button" size="lg" className="h-14 w-full text-base" disabled={saving} onClick={finish}>
                  {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : "Entrar no Financeiro"}
                </Button>
              </div>
            )}
            {cur !== "confirm" && cur !== "yields" && cur !== "type" && (
              <Button type="submit" size="lg" className="h-12 w-full" disabled={!canNext}>Continuar</Button>
            )}
          </form>
        </motion.div>
      </AnimatePresence>
      {step > 0 && <button className="mt-6 self-start text-sm text-muted-foreground hover:text-foreground" onClick={back}>Voltar</button>}
    </div>
  );
}
function Q({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="space-y-5"><h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{title}</h2>{children}</div>;
}
function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-12 rounded-xl border px-4 py-3 text-left font-medium transition ${active ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card/50 hover:border-primary/50"}`}>
      {children}
    </button>
  );
}

/* ─────────────────────────── Dashboard ─────────────────────────── */

type Panel = null | "entry" | "moves" | "plan" | "ai" | "yield" | "connect";

function Dashboard({ s }: { s: State }) {
  const [accId, setAccId] = useState<string>("all");
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [panel, setPanel] = useState<Panel>(null);
  const [entryType, setEntryType] = useState<"inflow" | "outflow" | "transfer">("outflow");
  const [aiSeed, setAiSeed] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<ReturnType<typeof parseNaturalEntry> | null>(null);
  const [quick, setQuick] = useState("");

  const acc = accId === "all" ? null : s.accounts.find((a: any) => a.id === accId);
  const balance = acc ? acc.estimated_with_yield : s.totalBalance;
  const yieldAccs = (acc ? [acc] : s.accounts).filter((a: any) => a.yield?.available);
  const yToday = yieldAccs.reduce((t: number, a: any) => t + a.yield.today, 0);
  const txs = s.transactions.filter((t: any) => !acc || t.account_id === acc.id || t.transfer_account_id === acc.id);

  const openEntry = (t: typeof entryType, pre: typeof prefill = null) => { setEntryType(t); setPrefill(pre); setPanel("entry"); };
  const askAi = (seed: string | null) => { setAiSeed(seed); setPanel("ai"); };

  const submitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseNaturalEntry(quick);
    if (p) { openEntry(p.direction, p); setQuick(""); }
    else if (quick.trim()) { askAi(quick.trim()); setQuick(""); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28">
      {/* Minha conta */}
      <section className="nx-suite-balance relative overflow-hidden p-5 sm:p-7">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
              <Landmark className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">Minha conta</p>
              <p className="truncate text-lg font-semibold">{acc ? acc.institution_name : s.accounts.length > 1 ? "Visão consolidada" : s.accounts[0].institution_name}</p>
              <p className="truncate text-xs text-muted-foreground">{acc ? acc.holder_name : s.accounts.length > 1 ? `${s.accounts.length} contas` : s.accounts[0].holder_name}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" onClick={() => setBalanceVisible((visible) => !visible)} aria-label={balanceVisible ? "Ocultar saldo" : "Mostrar saldo"}>
            {balanceVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </Button>
        </div>

        {s.accounts.length > 1 && (
          <select aria-label="Conta" value={accId} onChange={(e) => setAccId(e.target.value)} className="mt-5 h-10 w-full rounded-xl border border-border bg-background/70 px-3 text-sm sm:w-auto">
            <option value="all">Todas as contas</option>
            {s.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.institution_name}</option>)}
          </select>
        )}

        <div className="mt-7">
          <p className="text-sm text-muted-foreground">Saldo estimado</p>
          <p className="nx-suite-balance-value min-h-12 font-semibold tabular-nums">{balanceVisible ? brl(balance) : "••••••"}</p>
          {yieldAccs.length > 0 && <p className="mt-1 text-sm font-medium text-primary">{balanceVisible ? `+ ${brl(yToday)} de rendimento estimado hoje` : "Rendimento oculto"}</p>}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-border/60 pt-4">
          <div><p className="text-xs text-muted-foreground">Entradas neste mês</p><p className="mt-1 font-semibold tabular-nums">{balanceVisible ? brl(s.month.income) : "••••"}</p></div>
          <div><p className="text-xs text-muted-foreground">Saídas neste mês</p><p className="mt-1 font-semibold tabular-nums">{balanceVisible ? brl(s.month.expense) : "••••"}</p></div>
        </div>
        <p className="mt-4 text-[11px] text-muted-foreground">Calculado com base nos seus lançamentos · Atualizado agora</p>
      </section>

      {/* Ações rápidas */}
      <section className="grid grid-cols-4 gap-2">
        <Action icon={ArrowUpRight} label="Despesa" onClick={() => openEntry("outflow")} />
        <Action icon={ArrowDownLeft} label="Entrada" onClick={() => openEntry("inflow")} />
        <Action icon={ReceiptText} label="Extrato" onClick={() => setPanel("moves")} />
        <Action icon={Target} label="Planejar" onClick={() => setPanel("plan")} />
      </section>

      <form onSubmit={submitQuick} className="flex gap-2">
        <Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder='Ex.: "Gastei R$ 35 no mercado hoje"' className="h-12" aria-label="Lançamento rápido" />
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0" aria-label="Enviar"><Send className="h-4 w-4" /></Button>
      </form>

      {/* Nexora IA */}
      <button onClick={() => askAi(null)} className="flex w-full items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-left transition hover:bg-primary/10">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground"><MessageCircle className="h-5 w-5" /></div>
        <div className="flex-1"><p className="font-semibold">Nexora IA</p><p className="text-sm text-muted-foreground">Pergunte sobre suas finanças</p></div>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </button>

      {/* Rendimento */}
      {s.accounts.some((a: any) => a.yield_enabled) && (
        <YieldCard accounts={acc ? [acc] : s.accounts} cdi={s.cdi} />
      )}

      {/* Insights */}
      {s.insights.length > 0 && (
        <section className="space-y-2">
          <h3 className="px-1 text-sm font-semibold">Insights</h3>
          {s.insights.map((i) => (
            <div key={i.id} className="rounded-2xl border border-border bg-card/60 p-4">
              <p className={`text-sm font-semibold ${i.level === "alert" ? "text-destructive" : ""}`}>{i.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{i.text}</p>
              <button className="mt-2 text-xs font-medium text-primary" onClick={() => askAi(i.ask)}>Perguntar à IA →</button>
            </div>
          ))}
        </section>
      )}

      {/* Recentes */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold">Movimentações recentes</h3>
          <button className="text-xs font-medium text-primary" onClick={() => setPanel("moves")}>Ver todas</button>
        </div>
        <TxList txs={txs.slice(0, 8)} accounts={s.accounts} />
      </section>

      <button onClick={() => setPanel("connect")} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-border p-4 text-left text-sm text-muted-foreground hover:text-foreground">
        <Landmark className="h-4 w-4" /> Conectar banco (Open Finance), importar extrato e análises avançadas
      </button>

      {/* Botão fixo */}
      <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 sm:bottom-6">
        <Button size="lg" className="h-14 rounded-full px-7 text-base shadow-xl" onClick={() => openEntry("outflow")}>
          <Plus className="mr-1 h-5 w-5" /> Novo lançamento
        </Button>
      </div>

      <Sheet open={panel !== null} onOpenChange={(o) => !o && setPanel(null)}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl sm:mx-auto sm:max-w-2xl">
          {panel === "entry" && <EntryForm s={s} initialType={entryType} prefill={prefill} defaultAccount={acc?.id ?? s.accounts[0].id} onClose={() => setPanel(null)} />}
          {panel === "moves" && <Movements s={s} />}
          {panel === "plan" && <Plan s={s} />}
          {panel === "ai" && <Copilot seed={aiSeed} onEntry={(p) => openEntry(p.direction, p)} />}
          {panel === "connect" && <><SheetHeader><SheetTitle>Conexões e análises</SheetTitle></SheetHeader><div className="mt-4"><FinanceAIModule /></div></>}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Action({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <Button variant="outline" onClick={onClick} className="h-auto min-w-0 flex-col gap-2 rounded-2xl bg-card/60 px-1 py-3 text-xs">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted"><Icon className="h-5 w-5" /></span>
      <span className="w-full truncate text-center">{label}</span>
    </Button>
  );
}

function YieldCard({ accounts, cdi }: { accounts: any[]; cdi: State["cdi"] }) {
  const av = accounts.filter((a) => a.yield?.available);
  const unavailable = accounts.find((a) => a.yield_enabled && !a.yield?.available);
  const sum = (k: "today" | "month" | "year") => av.reduce((t, a) => t + a.yield[k], 0);
  const series = av[0]?.yield.series ?? [];
  const label = accounts.length === 1
    ? accounts[0].yield_type === "cdi" ? `${Number(accounts[0].cdi_percentage).toLocaleString("pt-BR")}% do CDI` : accounts[0].yield_type === "fixed" ? `${Number(accounts[0].fixed_rate).toLocaleString("pt-BR")}% ao ano` : accounts[0].yield_note || "Rendimento"
    : "Contas com rendimento";
  return (
    <section className="rounded-2xl border border-border bg-card/60 p-4">
      <div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold">Seu rendimento</h3><span className="ml-auto text-xs text-muted-foreground">{label}</span></div>
      {av.length ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([["Hoje", "today"], ["Este mês", "month"], ["Este ano", "year"]] as const).map(([l, k]) => (
              <div key={k}><p className="text-xs text-muted-foreground">{l}</p><p className="font-semibold tabular-nums text-primary">+ {brl(sum(k))}</p></div>
            ))}
          </div>
          {series.length > 1 && (
            <div className="mt-3 h-28">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series}>
                  <XAxis dataKey="date" hide /><YAxis hide domain={["dataMin", "dataMax"]} />
                  <Tooltip formatter={(v: number) => brl(v)} labelFormatter={(l: string) => dmy(l)} />
                  <Area type="monotone" dataKey="balance" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.15)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">Estimativa da Nexora (dias úteis, sem feriados){cdi ? ` · CDI ${cdi.annual_rate.toLocaleString("pt-BR")}% a.a., Banco Central, ref. ${dmy(cdi.reference_date)}` : ""}. Não é uma transação bancária.</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{unavailable?.yield?.reason ?? "Sem rendimento calculável."}</p>
      )}
    </section>
  );
}

function sourceBadge(t: any) {
  if (t.status === "scheduled") return "Previsto";
  if (t.source === "manual") return "Informado";
  if (t.source === "import") return "Importado";
  return "Sincronizado";
}

function TxList({ txs, accounts, onDelete }: { txs: any[]; accounts: any[]; onDelete?: (id: string) => void }) {
  if (!txs.length) return <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhuma movimentação ainda. Toque em "Novo lançamento".</p>;
  const t0 = todayIso();
  const groups = new Map<string, any[]>();
  for (const t of txs) { const k = t.transaction_date; groups.set(k, [...(groups.get(k) ?? []), t]); }
  const accName = (id: string) => accounts.find((a) => a.id === id)?.institution_name ?? "";
  return (
    <div className="space-y-3">
      {[...groups.entries()].map(([d, list]) => (
        <div key={d}>
          <p className="px-1 pb-1 text-xs font-medium text-muted-foreground">{d === t0 ? "Hoje" : d > t0 ? `Previsto · ${dmy(d)}` : dmy(d)}</p>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card/60">
            {list.map((t) => {
              const inflow = t.kind !== "transfer" && t.direction === "inflow";
              const Icon = t.kind === "transfer" ? ArrowLeftRight : inflow ? ArrowDownLeft : ArrowUpRight;
              return (
                <div key={t.id} className="flex items-center gap-3 px-3 py-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${inflow ? "bg-primary/15 text-primary" : "bg-destructive/10 text-destructive"}`}><Icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.description}</p>
                    <p className="truncate text-xs text-muted-foreground">{[t.category_name, accounts.length > 1 ? accName(t.account_id) : null, sourceBadge(t), t.recurring ? "Recorrente" : null].filter(Boolean).join(" · ")}</p>
                  </div>
                  <p className={`shrink-0 text-sm font-semibold tabular-nums ${inflow ? "text-primary" : ""} ${t.status === "scheduled" ? "opacity-60" : ""}`}>{inflow ? "+" : "−"} {brl(Number(t.amount))}</p>
                  {onDelete && t.source === "manual" && <button aria-label="Excluir" onClick={() => onDelete(t.id)} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── Novo lançamento ─────────────────────────── */

const IN_SOURCES = ["Salário", "Freelance", "Transferência", "Venda", "Presente", "Investimento", "Outros"];
const IN_CAT: Record<string, string> = { "Salário": "salario", Freelance: "freelance", Transferência: "transferencias", Investimento: "investimentos" };
const OUT_CATS = ["alimentacao", "transporte", "moradia", "saude", "educacao", "lazer", "assinaturas", "compras", "servicos", "impostos", "outros"];

function EntryForm({ s, initialType, prefill, defaultAccount, onClose }: { s: State; initialType: "inflow" | "outflow" | "transfer"; prefill: ReturnType<typeof parseNaturalEntry> | null; defaultAccount: string; onClose: () => void }) {
  const add = useServerFn(personalAddEntry);
  const qc = useQueryClient();
  const bySlug = (slug: string) => s.categories.find((c: any) => c.slug === slug && !c.user_id)?.id ?? null;
  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState(prefill?.amount ?? 0);
  const [desc, setDesc] = useState(prefill?.description ?? "");
  const [cat, setCat] = useState<string | null>(prefill ? bySlug(prefill.categorySlug) : null);
  const [date, setDate] = useState(prefill?.date ?? todayIso());
  const [method, setMethod] = useState("");
  const [rec, setRec] = useState<"none" | "weekly" | "monthly" | "yearly">("none");
  const [notes, setNotes] = useState("");
  const [account, setAccount] = useState(defaultAccount);
  const [toAccount, setToAccount] = useState(s.accounts.find((a: any) => a.id !== defaultAccount)?.id ?? "");
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const submittingRef = useRef(false);
  const [done, setDone] = useState<null | { title: string; amount: number; balance: number; scheduled: boolean }>(null);

  const before = s.accounts.find((a: any) => a.id === account)?.estimated_with_yield ?? 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(amount > 0)) return toast.error("Informe um valor maior que zero.");
    if (!desc.trim()) return toast.error(type === "inflow" ? "Informe de onde veio." : "Informe a descrição.");
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    const feedbackId = toast.loading("Salvando lançamento...");
    try {
      const input: OptimisticEntryInput = {
        accountId: account, type, amount, description: desc.trim(), categoryId: cat, date,
        paymentMethod: method || null, recurrence: rec, notes: notes || null,
        toAccountId: type === "transfer" ? toAccount : null,
      };
      await qc.cancelQueries({ queryKey: QK });
      const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      qc.setQueryData<State>(QK, (current) => applyOptimisticEntry(current, input, optimisticId));
      try {
        const r = await add({ data: { ...input, origin: prefill ? "natural" : "form" } });
        qc.setQueryData(QK, r.state);
        const nb = r.state.accounts.find((a: any) => a.id === account)?.estimated_with_yield ?? before;
        setDone({ title: desc.trim(), amount, balance: nb, scheduled: r.scheduled });
        setTimeout(onClose, 1800);
      } catch (error) {
        qc.setQueryData<State>(QK, (current) => rollbackOptimisticEntry(current, input, optimisticId));
        throw error;
      }
      toast.dismiss(feedbackId);
    } catch (err) {
      toast.error((err as Error).message || "Não foi possível salvar.", { id: feedbackId });
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  if (done) return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-10 text-center">
      <p className="text-sm text-muted-foreground">{done.scheduled ? "Lançamento previsto registrado" : type === "inflow" ? "Entrada registrada" : type === "transfer" ? "Transferência registrada" : "Despesa registrada"}</p>
      <p className="mt-2 text-xl font-semibold">{done.title}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${type === "inflow" ? "text-primary" : ""}`}>{type === "inflow" ? "+" : "−"} {brl(done.amount)}</p>
      <p className="mt-4 text-sm text-muted-foreground">Saldo estimado: <span className="font-semibold text-foreground">{brl(done.balance)}</span></p>
      {done.scheduled && <p className="mt-1 text-xs text-muted-foreground">Só entra no saldo na data prevista.</p>}
    </motion.div>
  );

  const catOptions = type === "inflow"
    ? s.categories.filter((c: any) => ["salario", "freelance", "investimentos", "transferencias", "outros"].includes(c.slug) || c.user_id)
    : s.categories.filter((c: any) => OUT_CATS.includes(c.slug) || c.user_id);

  return (
    <form onSubmit={submit} className="space-y-5">
      <SheetHeader><SheetTitle>{type === "inflow" ? "Nova entrada" : type === "transfer" ? "Transferência" : "Nova despesa"}</SheetTitle></SheetHeader>
      <div className="grid grid-cols-3 gap-2">
        {([["outflow", "Saída"], ["inflow", "Entrada"], ["transfer", "Transferência"]] as const).map(([k, l]) => (
          <button type="button" key={k} disabled={k === "transfer" && s.accounts.length < 2} onClick={() => { setType(k); setCat(null); }}
            className={`h-11 rounded-xl border text-sm font-medium disabled:opacity-40 ${type === k ? "border-primary bg-primary/10" : "border-border"}`}>{l}</button>
        ))}
      </div>
      <div className="space-y-2"><Label htmlFor="amt">{type === "inflow" ? "Quanto entrou?" : type === "transfer" ? "Quanto transferir?" : "Quanto você gastou?"}</Label><MoneyInput id="amt" autoFocus={!prefill} value={amount} onChange={setAmount} /></div>
      <div className="space-y-2">
        <Label htmlFor="desc">{type === "inflow" ? "De onde veio?" : type === "transfer" ? "Descrição" : "Com o que você gastou?"}</Label>
        {type === "inflow" && (
          <div className="flex flex-wrap gap-2">
            {IN_SOURCES.map((x) => <button type="button" key={x} onClick={() => { setDesc(x); setCat(bySlug(IN_CAT[x] ?? "outros")); }} className={`rounded-full border px-3 py-1.5 text-xs ${desc === x ? "border-primary bg-primary/10" : "border-border"}`}>{x}</button>)}
          </div>
        )}
        <Input id="desc" className="h-12" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={type === "inflow" ? "Ou descreva" : "Ex.: Mercado"} maxLength={160} />
      </div>
      {type !== "transfer" && (
        <div className="space-y-2">
          <Label>Categoria</Label>
          <div className="flex flex-wrap gap-2">
            {catOptions.map((c: any) => <button type="button" key={c.id} onClick={() => setCat(c.id)} className={`rounded-full border px-3 py-1.5 text-xs ${cat === c.id ? "border-primary bg-primary/10" : "border-border"}`}>{c.name}</button>)}
          </div>
        </div>
      )}
      {s.accounts.length > 1 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label>{type === "transfer" ? "De" : "Conta"}</Label>
            <select value={account} onChange={(e) => setAccount(e.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">{s.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.institution_name}</option>)}</select></div>
          {type === "transfer" && <div className="space-y-1"><Label>Para</Label>
            <select value={toAccount} onChange={(e) => setToAccount(e.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">{s.accounts.filter((a: any) => a.id !== account).map((a: any) => <option key={a.id} value={a.id}>{a.institution_name}</option>)}</select></div>}
        </div>
      )}
      <button type="button" className="text-sm text-primary" onClick={() => setMore((m) => !m)}>{more ? "Menos opções" : "Data, recorrência e mais"}</button>
      {more && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label htmlFor="dt">Data</Label><Input id="dt" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11" /></div>
          <div className="space-y-1"><Label htmlFor="rc">Recorrência</Label>
            <select id="rc" value={rec} onChange={(e) => setRec(e.target.value as any)} className="h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">
              <option value="none">Não se repete</option><option value="weekly">Semanal</option><option value="monthly">Mensal</option><option value="yearly">Anual</option>
            </select></div>
          {type === "outflow" && <div className="space-y-1"><Label htmlFor="pm">Método de pagamento</Label>
            <select id="pm" value={method} onChange={(e) => setMethod(e.target.value)} className="h-11 w-full rounded-lg border border-border bg-background px-2 text-sm">
              <option value="">—</option><option value="pix">Pix</option><option value="debit">Débito</option><option value="credit">Crédito</option><option value="cash">Dinheiro</option><option value="boleto">Boleto</option>
            </select></div>}
          <div className="space-y-1 sm:col-span-2"><Label htmlFor="nt">Observação</Label><Input id="nt" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} className="h-11" /></div>
        </div>
      )}
      {date > todayIso() && <p className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarClock className="h-4 w-4" /> Data futura: ficará como previsto e não altera o saldo atual.</p>}
      <Button type="submit" size="lg" className="h-14 w-full text-base" disabled={saving}>
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : type === "inflow" ? "Confirmar entrada" : type === "transfer" ? "Confirmar transferência" : "Confirmar despesa"}
      </Button>
    </form>
  );
}

/* ─────────────────────────── Movimentações ─────────────────────────── */

function Movements({ s }: { s: State }) {
  const del = useServerFn(personalDeleteEntry);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [type, setType] = useState<"all" | "inflow" | "outflow" | "scheduled">("all");
  const [cat, setCat] = useState("all");
  const [acc, setAcc] = useState("all");
  const [period, setPeriod] = useState<"month" | "30" | "90" | "all">("all");
  const [min, setMin] = useState("");
  const t0 = todayIso();
  const cutoff = period === "month" ? t0.slice(0, 7) + "-01" : period === "all" ? "0000" : new Date(Date.now() - Number(period) * 864e5).toISOString().slice(0, 10);
  const list = s.transactions.filter((t: any) => {
    if (type === "scheduled" ? t.status !== "scheduled" : type !== "all" && (t.direction !== type || t.kind === "transfer")) return false;
    if (cat !== "all" && t.category_id !== cat) return false;
    if (acc !== "all" && t.account_id !== acc && t.transfer_account_id !== acc) return false;
    if (t.transaction_date < cutoff) return false;
    if (min && Number(t.amount) < Number(min)) return false;
    if (q && !`${t.description} ${t.category_name ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const onDelete = async (id: string) => {
    if (!confirm("Excluir este lançamento?")) return;
    await del({ data: { id } });
    await qc.invalidateQueries({ queryKey: QK });
  };
  const sel = "h-10 rounded-lg border border-border bg-background px-2 text-sm";
  return (
    <div className="space-y-4">
      <SheetHeader><SheetTitle>Movimentações</SheetTitle></SheetHeader>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar" className="h-11" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <select className={sel} value={period} onChange={(e) => setPeriod(e.target.value as any)} aria-label="Período"><option value="all">Todo período</option><option value="month">Este mês</option><option value="30">30 dias</option><option value="90">90 dias</option></select>
        <select className={sel} value={type} onChange={(e) => setType(e.target.value as any)} aria-label="Tipo"><option value="all">Tudo</option><option value="inflow">Entradas</option><option value="outflow">Saídas</option><option value="scheduled">Previstos</option></select>
        <select className={sel} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria"><option value="all">Categorias</option>{s.categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className={sel} value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Conta"><option value="all">Contas</option>{s.accounts.map((a: any) => <option key={a.id} value={a.id}>{a.institution_name}</option>)}</select>
        <Input className="h-10" inputMode="decimal" placeholder="Valor mín." value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} />
      </div>
      <TxList txs={list} accounts={s.accounts} onDelete={onDelete} />
    </div>
  );
}

/* ─────────────────────────── Planejar ─────────────────────────── */

function Plan({ s }: { s: State }) {
  const saveBudget = useServerFn(financeSaveBudget);
  const saveGoal = useServerFn(personalSaveGoal);
  const qc = useQueryClient();
  const [bCat, setBCat] = useState("");
  const [bAmt, setBAmt] = useState(0);
  const [g, setG] = useState({ title: "", target: 0, saved: 0, monthly: 0, deadline: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: QK });
  const addBudget = async (e: React.FormEvent) => {
    e.preventDefault(); if (!bCat || !(bAmt > 0)) return toast.error("Escolha a categoria e o valor.");
    try { await saveBudget({ data: { categoryId: bCat, amount: bAmt, warnAt: 70, alertAt: 90 } }); setBAmt(0); setBCat(""); await refresh(); toast.success("Orçamento salvo"); } catch { toast.error("Não foi possível salvar."); }
  };
  const addGoal = async (e: React.FormEvent) => {
    e.preventDefault(); if (g.title.trim().length < 2 || !(g.target > 0)) return toast.error("Informe nome e valor do objetivo.");
    try { await saveGoal({ data: { title: g.title.trim(), targetAmount: g.target, savedAmount: g.saved, monthlyTarget: g.monthly || null, deadline: g.deadline || null } }); setG({ title: "", target: 0, saved: 0, monthly: 0, deadline: "" }); await refresh(); toast.success("Objetivo criado"); } catch { toast.error("Não foi possível salvar."); }
  };
  return (
    <div className="space-y-6">
      <SheetHeader><SheetTitle>Planejar</SheetTitle></SheetHeader>
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Wallet className="h-4 w-4" /> Orçamento mensal</h3>
        {s.budgets.map((b: any) => (
          <div key={b.id} className="rounded-xl border border-border p-3">
            <div className="flex justify-between text-sm"><span className="font-medium">{b.category_name}</span><span className="tabular-nums">{brl(b.spent)} / {brl(Number(b.amount))}</span></div>
            <Progress value={Math.min(100, b.pct)} className="mt-2 h-2" />
            {b.pct >= 100 && <p className="mt-1 text-xs text-destructive">Orçamento ultrapassado</p>}
          </div>
        ))}
        <form onSubmit={addBudget} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <select value={bCat} onChange={(e) => setBCat(e.target.value)} className="h-11 rounded-lg border border-border bg-background px-2 text-sm" aria-label="Categoria"><option value="">Categoria</option>{s.categories.filter((c: any) => OUT_CATS.includes(c.slug) || c.user_id).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <Input inputMode="numeric" value={bAmt ? brl(bAmt) : ""} placeholder="R$ / mês" onChange={(e) => setBAmt(parseMoneyInput(e.target.value))} className="h-11" />
          <Button type="submit" className="h-11">Salvar</Button>
        </form>
      </section>
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Target className="h-4 w-4" /> Objetivos</h3>
        {s.goals.map((x: any) => {
          const pct = Number(x.target_amount) > 0 ? Math.round((Number(x.saved_amount) / Number(x.target_amount)) * 100) : 0;
          const rest = Math.max(0, Number(x.target_amount) - Number(x.saved_amount));
          const months = Number(x.monthly_target) > 0 ? Math.ceil(rest / Number(x.monthly_target)) : null;
          return (
            <div key={x.id} className="rounded-xl border border-border p-3">
              <div className="flex justify-between text-sm"><span className="font-medium">{x.title}</span><span className="tabular-nums">{pct}%</span></div>
              <Progress value={Math.min(100, pct)} className="mt-2 h-2" />
              <p className="mt-1 text-xs text-muted-foreground">{brl(Number(x.saved_amount))} de {brl(Number(x.target_amount))}{x.deadline ? ` · prazo ${dmy(x.deadline)}` : ""}{months ? ` · Projeção: ~${months} mês(es) no ritmo planejado` : ""}</p>
            </div>
          );
        })}
        <form onSubmit={addGoal} className="grid gap-2 sm:grid-cols-2">
          <Input className="h-11 sm:col-span-2" placeholder="Nome do objetivo" value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} maxLength={120} />
          <Input className="h-11" inputMode="numeric" placeholder="Valor do objetivo" value={g.target ? brl(g.target) : ""} onChange={(e) => setG({ ...g, target: parseMoneyInput(e.target.value) })} />
          <Input className="h-11" inputMode="numeric" placeholder="Valor atual" value={g.saved ? brl(g.saved) : ""} onChange={(e) => setG({ ...g, saved: parseMoneyInput(e.target.value) })} />
          <Input className="h-11" inputMode="numeric" placeholder="Contribuição / mês" value={g.monthly ? brl(g.monthly) : ""} onChange={(e) => setG({ ...g, monthly: parseMoneyInput(e.target.value) })} />
          <Input className="h-11" type="date" aria-label="Prazo" value={g.deadline} onChange={(e) => setG({ ...g, deadline: e.target.value })} />
          <Button type="submit" className="h-11 sm:col-span-2">Criar objetivo</Button>
        </form>
      </section>
    </div>
  );
}

/* ─────────────────────────── Nexora IA ─────────────────────────── */

const SUGGESTIONS = ["Posso comprar isso?", "Como estão meus gastos?", "Quanto posso gastar?", "Como posso economizar?", "Onde estou gastando mais?", "Como está minha evolução?"];

function Copilot({ seed, onEntry }: { seed: string | null; onEntry: (p: NonNullable<ReturnType<typeof parseNaturalEntry>>) => void }) {
  const ask = useServerFn(personalCopilot);
  const [msgs, setMsgs] = useState<{ role: "user" | "ai"; text: string; entry?: any }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    setMsgs((m) => [...m, { role: "user", text: t }]); setInput(""); setBusy(true);
    try { const r = await ask({ data: { question: t } }); setMsgs((m) => [...m, { role: "ai", text: r.text, entry: r.entry }]); }
    catch { setMsgs((m) => [...m, { role: "ai", text: "Não consegui analisar agora. Tente novamente." }]); }
    finally { setBusy(false); inputRef.current?.focus(); }
  };
  useEffect(() => { if (seed) void send(seed); else inputRef.current?.focus(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  return (
    <div className="flex min-h-[60vh] flex-col">
      <SheetHeader><SheetTitle>Nexora IA</SheetTitle><p className="text-sm text-muted-foreground">Seu copiloto financeiro</p></SheetHeader>
      <div className="flex-1 space-y-3 py-4">
        {!msgs.length && (
          <>
            <p className="text-lg font-medium">O que você quer entender sobre suas finanças?</p>
            <div className="flex flex-wrap gap-2">{SUGGESTIONS.map((x) => <button key={x} onClick={() => x === "Posso comprar isso?" ? (setInput("Posso comprar algo de R$ "), inputRef.current?.focus()) : send(x)} className="rounded-full border border-border px-3 py-2 text-sm hover:border-primary/50">{x}</button>)}</div>
          </>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
            <div className={m.role === "user" ? "max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground" : "whitespace-pre-line text-sm leading-relaxed"}>
              {m.text}
              {m.entry && <Button size="sm" className="mt-2 block" onClick={() => onEntry(m.entry)}>Revisar e confirmar</Button>}
            </div>
          </div>
        ))}
        {busy && <p className="text-sm text-muted-foreground animate-pulse">Analisando seus dados…</p>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="sticky bottom-0 flex gap-2 bg-background pt-2">
        <Input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Pergunte qualquer coisa sobre suas finanças..." className="h-12" maxLength={600} />
        <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={busy || !input.trim()} aria-label="Enviar">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</Button>
      </form>
      <p className="pt-2 text-[11px] text-muted-foreground">Respostas baseadas apenas nos dados que você registrou. Valores estimados são indicados como tal.</p>
    </div>
  );
}

