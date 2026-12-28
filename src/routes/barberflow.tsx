import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { LayoutDashboard, CalendarDays, Users, Scissors, Wallet, Crown, Settings, Search, Bell, LogOut, Menu, X, Plus, MapPin, MessageCircle, Check, Clock, Pencil, Trash2, ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { bfCheckout, bfConfirm, bfCancel } from "@/lib/barberflow/bf.functions";

export const Route = createFileRoute("/barberflow")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "BarberFlow — gestão premium para barbearias" },
      { name: "description", content: "Agenda, clientes, serviços e financeiro da sua barbearia em uma única plataforma simples e premium." },
      { property: "og:title", content: "BarberFlow — Sua barbearia organizada" },
      { property: "og:description", content: "Gerencie agendamentos, clientes, serviços e pagamentos em poucos cliques." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BarberFlow,
});

const WA = "5521997002538";
const PHONE = "+55 21 99700-2538";
const ADDRESS = "Rua Fulgêncio Pereira Antunes";
const wa = (msg = "Olá! Gostaria de saber mais sobre a BarberFlow.") => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const brl = (n: number) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const db = supabase as any;
const ST: Record<string, [string, string]> = {
  agendado: ["Agendado", "bf-st-a"], confirmado: ["Confirmado", "bf-st-c"], concluido: ["Concluído", "bf-st-d"], cancelado: ["Cancelado", "bf-st-x"],
};

const CSS = `
.bf{--bg:#0a0a0b;--s1:#121214;--s2:#18181b;--line:#26262b;--fg:#f4f4f5;--mut:#a1a1aa;--gold:#c9a45c;--gold2:#e6c88a;background:var(--bg);color:var(--fg);font-family:'Manrope',system-ui,sans-serif;min-height:100vh;overflow-x:hidden}
.bf h1,.bf h2,.bf h3,.bf .serif{font-family:'Fraunces',Georgia,serif;letter-spacing:-.02em}
.bf .card{background:linear-gradient(180deg,var(--s2),var(--s1));border:1px solid var(--line);border-radius:18px;transition:transform .2s,border-color .2s}
.bf .card.hov:hover{transform:translateY(-2px);border-color:#3a3a40}
.bf .btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;border-radius:12px;padding:.7rem 1.1rem;font-weight:600;font-size:.9rem;transition:all .18s;cursor:pointer;white-space:nowrap}
.bf .btn:active{transform:scale(.97)}
.bf .gold{background:linear-gradient(135deg,var(--gold2),var(--gold));color:#141008}
.bf .gold:hover{filter:brightness(1.08);box-shadow:0 8px 30px -8px var(--gold)}
.bf .ghost{border:1px solid var(--line);background:var(--s1);color:var(--fg)}.bf .ghost:hover{border-color:var(--gold)}
.bf .wa{background:#1f9d55;color:#fff}.bf .wa:hover{filter:brightness(1.1)}
.bf .mut{color:var(--mut)}.bf .gtxt{color:var(--gold)}
.bf input,.bf select,.bf textarea{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:.65rem .8rem;color:var(--fg);font-size:.9rem;outline:none;transition:border-color .15s}
.bf input:focus,.bf select:focus,.bf textarea:focus{border-color:var(--gold)}
.bf label{font-size:.75rem;color:var(--mut);display:block;margin-bottom:.3rem}
.bf .pill{font-size:.7rem;font-weight:600;padding:.2rem .55rem;border-radius:999px;border:1px solid}
.bf-st-a{color:#93c5fd;border-color:#1e3a5f;background:#0f1d2e}.bf-st-c{color:var(--gold2);border-color:#5c4a24;background:#1f1a0e}.bf-st-d{color:#86efac;border-color:#1f4d32;background:#0d1f15}.bf-st-x{color:#fca5a5;border-color:#5c2424;background:#1f0e0e}
.bf .nav{display:flex;align-items:center;gap:.7rem;padding:.65rem .8rem;border-radius:10px;color:var(--mut);font-size:.9rem;transition:all .15s;width:100%;text-align:left}
.bf .nav:hover{color:var(--fg);background:var(--s2)}.bf .nav.on{color:var(--fg);background:var(--s2);box-shadow:inset 2px 0 0 var(--gold)}
.bf .fade{animation:bfIn .35s ease both}@keyframes bfIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.bf .sk{background:linear-gradient(90deg,var(--s1),var(--s2),var(--s1));background-size:200% 100%;animation:bfSk 1.2s infinite;border-radius:12px}@keyframes bfSk{to{background-position:-200% 0}}
.bf .glow{position:absolute;inset:auto;width:600px;height:600px;border-radius:50%;background:radial-gradient(circle,rgba(201,164,92,.16),transparent 65%);pointer-events:none}
@media (prefers-reduced-motion:reduce){.bf *{animation:none!important;transition:none!important}}
`;

function Fonts() {
  return (<><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Manrope:wght@400;500;600;700&display=swap" /><style>{CSS}</style><Toaster theme="dark" position="top-center" /></>);
}

function BarberFlow() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [mode, setMode] = useState<"landing" | "login" | "signup" | "forgot">("landing");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <div className="bf"><Fonts />
      {session === undefined ? <div className="p-10"><div className="sk h-40" /></div>
        : session ? <AppShell session={session} />
        : mode === "landing" ? <Landing go={setMode} /> : <Auth mode={mode} setMode={setMode} />}
      <a href={wa()} target="_blank" rel="noreferrer" aria-label="Falar pelo WhatsApp" className="btn wa fixed bottom-5 right-5 z-40 !rounded-full !p-3.5 shadow-xl"><MessageCircle className="h-5 w-5" /></a>
    </div>
  );
}

/* ---------------- LANDING ---------------- */
function Landing({ go }: { go: (m: "login" | "signup") => void }) {
  const benefits = [
    [CalendarDays, "Agenda organizada", "Tenha controle dos seus horários e atendimentos."],
    [Users, "Clientes", "Mantenha todos os clientes organizados."],
    [Scissors, "Serviços", "Cadastre seus serviços, preços e duração."],
    [Wallet, "Financeiro", "Acompanhe o faturamento da barbearia."],
    [LayoutDashboard, "Gestão simples", "Controle sua barbearia em poucos cliques."],
  ] as const;
  return (
    <div>
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <div className="flex gap-2"><button className="btn ghost !py-2" onClick={() => go("login")}>Entrar</button><span className="hidden sm:block"><button className="btn gold !py-2" onClick={() => go("signup")}>Começar agora</button></span></div>
        </div>
      </header>
      <section className="relative mx-auto max-w-6xl px-5 pb-16 pt-14 md:pt-24">
        <div className="glow -left-40 -top-40" />
        <div className="fade relative grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="pill bf-st-c">Plataforma para barbeiros</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] md:text-6xl">Sua barbearia organizada. <span className="gtxt">Seus horários sob controle.</span></h1>
            <p className="mut mt-5 max-w-lg text-lg">Gerencie agendamentos, clientes, serviços e pagamentos em uma única plataforma.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button className="btn gold" onClick={() => go("signup")}>Começar agora <ArrowRight className="h-4 w-4" /></button>
              <a href="#demo" className="btn ghost">Ver demonstração</a>
              <a href={wa()} target="_blank" rel="noreferrer" className="btn wa"><MessageCircle className="h-4 w-4" />Falar pelo WhatsApp</a>
            </div>
          </div>
          <div id="demo"><DashPreview /></div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-semibold md:text-4xl">Tudo o que a sua cadeira precisa.</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {benefits.map(([I, t, d]) => (<div key={t} className="card hov p-5"><I className="gtxt h-6 w-6" /><h3 className="mt-4 text-lg">{t}</h3><p className="mut mt-1 text-sm">{d}</p></div>))}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16"><Plan onSubscribe={() => go("signup")} /></section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="card grid gap-6 p-8 md:grid-cols-[auto_1fr_auto] md:items-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[var(--line)]"><MapPin className="gtxt h-6 w-6" /></div>
          <div><p className="mut text-xs uppercase tracking-[.2em]">Onde estamos</p><h3 className="mt-1 text-2xl">{ADDRESS}</h3><p className="mut mt-1 text-sm">Atendimento e contato: {PHONE}</p></div>
          <a href={wa("Olá! Gostaria de saber como chegar.")} target="_blank" rel="noreferrer" className="btn wa"><MessageCircle className="h-4 w-4" />WhatsApp</a>
        </div>
      </section>
      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div><Logo /><p className="mut mt-2 text-xs">{ADDRESS} · {PHONE}</p></div>
          <a href={wa()} target="_blank" rel="noreferrer" className="btn wa !py-2"><MessageCircle className="h-4 w-4" />Falar pelo WhatsApp</a>
        </div>
      </footer>
    </div>
  );
}

function Logo() {
  return <div className="flex items-center gap-2"><div className="gold grid h-8 w-8 place-items-center rounded-lg"><Scissors className="h-4 w-4" /></div><span className="serif text-lg font-semibold">BarberFlow</span></div>;
}

function DashPreview() {
  const rows = [["João Silva", "Corte + Barba", "09:30", 55, "confirmado"], ["Pedro Lima", "Degradê", "10:30", 40, "agendado"], ["Rafael Costa", "Corte", "11:15", 35, "concluido"]] as const;
  return (
    <div className="card relative p-4 shadow-[0_30px_80px_-30px_rgba(201,164,92,.35)]">
      <div className="mb-3 flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--line)]" /><span className="h-2.5 w-2.5 rounded-full bg-[var(--line)]" /><span className="h-2.5 w-2.5 rounded-full bg-[var(--line)]" /></div>
      <div className="grid grid-cols-3 gap-2">{[["Hoje", "8"], ["Clientes", "124"], ["Mês", "R$ 6.480"]].map(([a, b]) => <div key={a} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3"><p className="mut text-[10px]">{a}</p><p className="serif mt-1 text-base sm:text-xl">{b}</p></div>)}</div>
      <div className="mt-3 space-y-2">{rows.map(([c, s, h, v, st]) => <div key={c} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs"><div className="min-w-0"><p className="truncate font-semibold">{c}</p><p className="mut truncate">{s} · {h}</p></div><div className="flex shrink-0 items-center gap-2"><span>{brl(v)}</span><span className={`pill ${ST[st][1]}`}>{ST[st][0]}</span></div></div>)}</div>
    </div>
  );
}

function Plan({ onSubscribe, busy, active }: { onSubscribe: () => void; busy?: boolean; active?: boolean }) {
  const items = ["Agendamentos ilimitados", "Clientes ilimitados", "Serviços ilimitados", "Dashboard", "Histórico de clientes", "Controle financeiro", "Agenda completa", "Suporte", "Acesso completo ao sistema"];
  return (
    <div className="card relative mx-auto max-w-md overflow-hidden p-8">
      <div className="glow -right-60 -top-60" />
      <p className="gtxt text-xs font-bold tracking-[.25em]">PRO</p>
      <p className="mt-2"><span className="serif text-5xl">R$ 29,90</span><span className="mut">/mês</span></p>
      <ul className="mt-6 space-y-2.5 text-sm">{items.map((i) => <li key={i} className="flex items-center gap-2"><Check className="gtxt h-4 w-4" />{i}</li>)}</ul>
      <button className="btn gold mt-8 w-full" disabled={busy || active} onClick={onSubscribe}>{active ? "Plano PRO ativo" : busy ? "Abrindo checkout…" : "Assinar por R$ 29,90/mês"}</button>
    </div>
  );
}

/* ---------------- AUTH ---------------- */
function Auth({ mode, setMode }: { mode: "login" | "signup" | "forgot"; setMode: (m: any) => void }) {
  const [f, setF] = useState({ name: "", email: "", pw: "", shop: "" });
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email: f.email, password: f.pw, options: { emailRedirectTo: `${location.origin}/barberflow`, data: { full_name: f.name, barbershop: f.shop } } });
        if (error) throw error; toast.success("Conta criada! Confirme seu e-mail para entrar.");
      } else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.pw });
        if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${location.origin}/reset-password` });
        if (error) throw error; toast.success("Enviamos o link de recuperação para seu e-mail.");
      }
    } catch (err: any) { toast.error(err.message ?? "Não foi possível continuar."); } finally { setBusy(false); }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="relative grid min-h-screen place-items-center p-5">
      <div className="glow -left-40 top-0" />
      <form onSubmit={submit} className="card fade relative w-full max-w-sm space-y-4 p-7">
        <button type="button" onClick={() => setMode("landing")} className="mut flex items-center gap-1 text-xs"><ChevronLeft className="h-3 w-3" />Voltar</button>
        <Logo />
        <h1 className="text-2xl">{mode === "signup" ? "Crie sua conta" : mode === "login" ? "Bem-vindo de volta" : "Recuperar senha"}</h1>
        {mode === "signup" && <div><label>Nome</label><input required value={f.name} onChange={set("name")} /></div>}
        <div><label>E-mail</label><input type="email" required value={f.email} onChange={set("email")} /></div>
        {mode !== "forgot" && <div><label>Senha</label><input type="password" required minLength={8} value={f.pw} onChange={set("pw")} /></div>}
        {mode === "signup" && <div><label>Nome da barbearia</label><input required value={f.shop} onChange={set("shop")} /></div>}
        <button className="btn gold w-full" disabled={busy}>{busy ? "Aguarde…" : mode === "signup" ? "Criar conta" : mode === "login" ? "Entrar" : "Enviar link"}</button>
        <div className="flex justify-between text-xs">
          <button type="button" className="gtxt" onClick={() => setMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? "Criar conta" : "Já tenho conta"}</button>
          {mode === "login" && <button type="button" className="mut" onClick={() => setMode("forgot")}>Esqueci a senha</button>}
        </div>
      </form>
    </div>
  );
}

/* ---------------- APP ---------------- */
type View = "dash" | "agenda" | "clientes" | "servicos" | "fin" | "sub" | "cfg";
const NAV: [View, string, any][] = [["dash", "Dashboard", LayoutDashboard], ["agenda", "Agenda", CalendarDays], ["clientes", "Clientes", Users], ["servicos", "Serviços", Scissors], ["fin", "Financeiro", Wallet], ["sub", "Assinatura", Crown], ["cfg", "Configurações", Settings]];

function useData(uid: string, meta: any) {
  const [d, setD] = useState<any>(null);
  const load = useCallback(async () => {
    let { data: shop } = await db.from("bf_barbershops").select("*").eq("user_id", uid).maybeSingle();
    if (!shop) {
      ({ data: shop } = await db.from("bf_barbershops").insert({ user_id: uid, name: meta?.barbershop || "Minha Barbearia", owner_name: meta?.full_name || null }).select().single());
      await db.from("bf_services").insert([["Corte", 30, 35], ["Barba", 20, 25], ["Corte + Barba", 50, 55], ["Degradê", 40, 40]].map(([name, duration_min, price]) => ({ name, duration_min, price, user_id: uid })));
    }
    const [c, s, a, sub, p] = await Promise.all([
      db.from("bf_clients").select("*").order("name"), db.from("bf_services").select("*").order("price"),
      db.from("bf_appointments").select("*").order("starts_at"), db.from("bf_subscriptions").select("*").maybeSingle(),
      db.from("bf_payments").select("*").order("created_at", { ascending: false }),
    ]);
    setD({ shop, clients: c.data ?? [], services: s.data ?? [], appts: a.data ?? [], sub: sub.data, pays: p.data ?? [] });
  }, [uid, meta]);
  useEffect(() => { void load(); }, [load]);
  return [d, load] as const;
}

function AppShell({ session }: { session: Session }) {
  const [view, setView] = useState<View>("dash");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [d, reload] = useData(session.user.id, session.user.user_metadata);
  const confirm = useServerFn(bfConfirm);
  useEffect(() => {
    const u = new URL(location.href);
    const pid = u.searchParams.get("payment_id") ?? u.searchParams.get("collection_id");
    if (u.searchParams.get("pago") && pid) {
      setView("sub");
      confirm({ data: { paymentId: pid } }).then((r) => { r.status === "aprovado" ? toast.success("Pagamento confirmado! Plano PRO ativo.") : toast.message("Pagamento em análise. Atualizaremos automaticamente."); void reload(); }).catch(() => {});
      history.replaceState(null, "", "/barberflow");
    }
  }, []);
  const today = useMemo(() => (d?.appts ?? []).filter((a: any) => sameDay(new Date(a.starts_at), new Date()) && a.status !== "cancelado"), [d]);
  const go = (v: View) => { setView(v); setOpen(false); };
  return (
    <div className="flex min-h-screen">
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[var(--line)] bg-[var(--s1)] p-4 transition-transform lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-6 flex items-center justify-between"><Logo /><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Fechar menu"><X className="h-5 w-5" /></button></div>
        <nav className="space-y-1">{NAV.map(([k, l, I]) => <button key={k} className={`nav ${view === k ? "on" : ""}`} onClick={() => go(k)}><I className="h-4 w-4" />{l}</button>)}</nav>
        <div className="mt-auto space-y-2">
          <a href={wa()} target="_blank" rel="noreferrer" className="nav"><MessageCircle className="h-4 w-4" />Suporte WhatsApp</a>
          <button className="nav" onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" />Sair</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--line)] bg-[var(--bg)]/85 px-4 py-3 backdrop-blur md:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu className="h-5 w-5" /></button>
          <div className="relative max-w-sm flex-1"><Search className="mut absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" /><input className="!pl-9" placeholder="Pesquisar cliente…" value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value) setView("clientes"); }} /></div>
          <button className="relative ml-auto" title={`${today.length} atendimentos hoje`} onClick={() => go("agenda")}><Bell className="h-5 w-5" />{today.length > 0 && <span className="gold absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold">{today.length}</span>}</button>
          <button onClick={() => go("cfg")} title="Perfil" className="gold grid h-8 w-8 place-items-center rounded-full text-sm font-bold">{(session.user.user_metadata?.full_name || session.user.email || "B")[0].toUpperCase()}</button>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-8">
          {!d ? <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="sk h-28" />)}<div className="sk h-64 md:col-span-3" /></div> : (
            <div key={view} className="fade">
              {view === "dash" && <Dash d={d} today={today} go={go} reload={reload} />}
              {view === "agenda" && <Agenda d={d} reload={reload} />}
              {view === "clientes" && <Clients d={d} reload={reload} q={q} setQ={setQ} />}
              {view === "servicos" && <Services d={d} reload={reload} />}
              {view === "fin" && <Finance d={d} />}
              {view === "sub" && <Subscription d={d} reload={reload} />}
              {view === "cfg" && <Config d={d} reload={reload} session={session} />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const hhmm = (s: string) => new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const Title = ({ t, s, children }: { t: string; s?: string; children?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl">{t}</h1>{s && <p className="mut mt-1 text-sm">{s}</p>}</div>{children}</div>
);
const Kpi = ({ l, v, I }: { l: string; v: string; I: any }) => (
  <div className="card hov p-5"><div className="flex items-center justify-between"><p className="mut text-sm">{l}</p><I className="gtxt h-4 w-4" /></div><p className="serif mt-3 text-3xl">{v}</p></div>
);
const Empty = ({ t, cta }: { t: string; cta?: React.ReactNode }) => (
  <div className="card grid place-items-center gap-3 p-10 text-center"><Scissors className="gtxt h-8 w-8 opacity-70" /><p className="mut text-sm">{t}</p>{cta}</div>
);
const name = (list: any[], id: string) => list.find((x) => x.id === id)?.name ?? "—";

function sumDone(appts: any[], from: Date) { return appts.filter((a) => a.status === "concluido" && new Date(a.starts_at) >= from).reduce((s, a) => s + Number(a.price), 0); }
const startOf = (k: "day" | "week" | "month") => { const d = new Date(); d.setHours(0, 0, 0, 0); if (k === "week") d.setDate(d.getDate() - d.getDay()); if (k === "month") d.setDate(1); return d; };

function Dash({ d, today, go, reload }: any) {
  const [edit, setEdit] = useState<any>(null);
  const next = d.appts.filter((a: any) => new Date(a.starts_at) >= new Date(Date.now() - 3600e3) && a.status !== "cancelado" && a.status !== "concluido").slice(0, 6);
  return (
    <>
      <Title t={`Olá, ${d.shop?.name ?? "barbearia"}`} s={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}><button className="btn gold" onClick={() => setEdit({})}><Plus className="h-4 w-4" />Novo agendamento</button></Title>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi l="Agendamentos hoje" v={String(today.length)} I={CalendarDays} />
        <Kpi l="Atendidos hoje" v={String(today.filter((a: any) => a.status === "concluido").length)} I={Check} />
        <Kpi l="Clientes" v={String(d.clients.length)} I={Users} />
        <Kpi l="Faturamento do mês" v={brl(sumDone(d.appts, startOf("month")))} I={Wallet} />
      </div>
      <div className="mt-6 flex items-center justify-between"><h2 className="text-xl">Próximos horários</h2><button className="gtxt text-sm" onClick={() => go("agenda")}>Ver agenda</button></div>
      <div className="mt-3">{next.length ? <ApptList d={d} list={next} onEdit={setEdit} reload={reload} /> : <Empty t="Nenhum horário próximo. Crie o primeiro agendamento em segundos." cta={<button className="btn gold" onClick={() => setEdit({})}>Novo agendamento</button>} />}</div>
      <ApptModal d={d} value={edit} close={() => setEdit(null)} reload={reload} />
    </>
  );
}

function ApptList({ d, list, onEdit, reload }: any) {
  async function setSt(a: any, status: string) {
    const { error } = await db.from("bf_appointments").update({ status, paid: status === "concluido" ? true : a.paid }).eq("id", a.id);
    error ? toast.error("Não foi possível atualizar.") : toast.success(status === "concluido" ? "Atendimento concluído e registrado no financeiro." : `Status: ${ST[status][0]}`);
    void reload();
  }
  return (
    <div className="space-y-2">{list.map((a: any) => (
      <div key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 sm:w-24"><Clock className="gtxt h-4 w-4" /><span className="serif text-lg">{hhmm(a.starts_at)}</span></div>
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{name(d.clients, a.client_id)}</p><p className="mut truncate text-sm">{name(d.services, a.service_id)} · {new Date(a.starts_at).toLocaleDateString("pt-BR")}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{brl(a.price)}</span><span className={`pill ${ST[a.status][1]}`}>{ST[a.status][0]}</span>
          {a.status === "agendado" && <button className="btn ghost !px-2.5 !py-1.5 text-xs" onClick={() => setSt(a, "confirmado")}>Confirmar</button>}
          {a.status !== "concluido" && a.status !== "cancelado" && <><button className="btn gold !px-2.5 !py-1.5 text-xs" onClick={() => setSt(a, "concluido")}>Concluir</button>
            <button className="btn ghost !px-2.5 !py-1.5 text-xs" title="Editar / reagendar" onClick={() => onEdit(a)}><Pencil className="h-3.5 w-3.5" /></button>
            <button className="btn ghost !px-2.5 !py-1.5 text-xs" title="Cancelar" onClick={() => confirm("Cancelar este agendamento?") && setSt(a, "cancelado")}><X className="h-3.5 w-3.5" /></button></>}
        </div>
      </div>))}</div>
  );
}

function ApptModal({ d, value, close, reload }: any) {
  const [f, setF] = useState<any>({});
  useEffect(() => {
    if (!value) return;
    const dt = value.starts_at ? new Date(value.starts_at) : new Date(Date.now() + 3600e3);
    const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    setF({ client_id: value.client_id ?? "", service_id: value.service_id ?? d.services[0]?.id ?? "", when: local, newClient: "" });
  }, [value]);
  if (!value) return null;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    let client_id = f.client_id;
    if (!client_id && f.newClient.trim()) { const { data } = await db.from("bf_clients").insert({ name: f.newClient.trim() }).select("id").single(); client_id = data?.id; }
    if (!client_id) return toast.error("Escolha ou cadastre um cliente.");
    const svc = d.services.find((s: any) => s.id === f.service_id);
    const row = { client_id, service_id: f.service_id || null, starts_at: new Date(f.when).toISOString(), price: svc?.price ?? 0 };
    const { error } = value.id ? await db.from("bf_appointments").update(row).eq("id", value.id) : await db.from("bf_appointments").insert(row);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success(value.id ? "Agendamento atualizado." : "Agendamento criado."); close(); void reload();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="bf !min-h-0 border-[var(--line)] bg-[var(--s1)]">
        <DialogHeader><DialogTitle className="serif">{value.id ? "Editar / reagendar" : "Novo agendamento"}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div><label>Cliente</label><select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}><option value="">+ Novo cliente</option>{d.clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          {!f.client_id && <div><label>Nome do novo cliente</label><input value={f.newClient} onChange={(e) => setF({ ...f, newClient: e.target.value })} /></div>}
          <div><label>Serviço</label><select value={f.service_id} onChange={(e) => setF({ ...f, service_id: e.target.value })}>{d.services.map((s: any) => <option key={s.id} value={s.id}>{s.name} — {brl(s.price)}</option>)}</select></div>
          <div><label>Data e horário</label><input type="datetime-local" required value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} /></div>
          <button className="btn gold w-full">Salvar</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Agenda({ d, reload }: any) {
  const [mode, setMode] = useState<"dia" | "semana">("dia");
  const [day, setDay] = useState(() => { const x = new Date(); x.setHours(0, 0, 0, 0); return x; });
  const [edit, setEdit] = useState<any>(null);
  const days = mode === "dia" ? [day] : Array.from({ length: 7 }, (_, i) => { const x = new Date(day); x.setDate(day.getDate() - day.getDay() + i); return x; });
  const shift = (n: number) => { const x = new Date(day); x.setDate(x.getDate() + n * (mode === "dia" ? 1 : 7)); setDay(x); };
  return (
    <>
      <Title t="Agenda" s={mode === "dia" ? day.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : `Semana de ${days[0].toLocaleDateString("pt-BR")}`}>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl border border-[var(--line)] p-1">{(["dia", "semana"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`rounded-lg px-3 py-1.5 text-sm capitalize ${mode === m ? "gold" : "mut"}`}>{m}</button>)}</div>
          <button className="btn ghost !px-3" onClick={() => shift(-1)} aria-label="Anterior"><ChevronLeft className="h-4 w-4" /></button>
          <button className="btn ghost !px-3" onClick={() => shift(1)} aria-label="Próximo"><ChevronRight className="h-4 w-4" /></button>
          <button className="btn gold" onClick={() => setEdit({ starts_at: new Date(day.getTime() + 10 * 3600e3).toISOString() })}><Plus className="h-4 w-4" />Novo</button>
        </div>
      </Title>
      <div className="space-y-6">{days.map((dd) => {
        const list = d.appts.filter((a: any) => sameDay(new Date(a.starts_at), dd));
        return (<div key={dd.toISOString()}>{mode === "semana" && <p className="mut mb-2 text-sm font-semibold capitalize">{dd.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })}</p>}
          {list.length ? <ApptList d={d} list={list} onEdit={setEdit} reload={reload} /> : mode === "dia" ? <Empty t="Dia livre. Que tal encaixar um cliente?" /> : <p className="mut rounded-xl border border-dashed border-[var(--line)] p-3 text-xs">Sem agendamentos</p>}</div>);
      })}</div>
      <ApptModal d={d} value={edit} close={() => setEdit(null)} reload={reload} />
    </>
  );
}

function Clients({ d, reload, q, setQ }: any) {
  const [edit, setEdit] = useState<any>(null);
  const [view, setView] = useState<any>(null);
  const list = d.clients.filter((c: any) => (c.name + (c.email ?? "")).toLowerCase().includes(q.toLowerCase()));
  const last = (id: string) => d.appts.filter((a: any) => a.client_id === id && a.status === "concluido").at(-1);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const row = { name: edit.name, email: edit.email || null, phone: edit.phone || null, notes: edit.notes || null };
    const { error } = edit.id ? await db.from("bf_clients").update(row).eq("id", edit.id) : await db.from("bf_clients").insert(row);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success("Cliente salvo."); setEdit(null); void reload();
  }
  async function del(c: any) { if (!confirm(`Excluir ${c.name}?`)) return; await db.from("bf_clients").delete().eq("id", c.id); toast.success("Cliente excluído."); void reload(); }
  if (view) {
    const hist = d.appts.filter((a: any) => a.client_id === view.id).reverse();
    const total = hist.filter((a: any) => a.status === "concluido").reduce((s: number, a: any) => s + Number(a.price), 0);
    return (<>
      <button className="mut mb-4 flex items-center gap-1 text-sm" onClick={() => setView(null)}><ChevronLeft className="h-4 w-4" />Clientes</button>
      <Title t={view.name} s={[view.email, view.phone].filter(Boolean).join(" · ") || "Sem contato cadastrado"} />
      <div className="grid gap-4 sm:grid-cols-3"><Kpi l="Total gasto" v={brl(total)} I={Wallet} /><Kpi l="Atendimentos" v={String(hist.filter((a: any) => a.status === "concluido").length)} I={Check} /><Kpi l="Último atendimento" v={last(view.id) ? new Date(last(view.id).starts_at).toLocaleDateString("pt-BR") : "—"} I={Clock} /></div>
      {view.notes && <div className="card mt-4 p-4 text-sm"><p className="mut text-xs">Observações</p>{view.notes}</div>}
      <h2 className="mb-3 mt-6 text-xl">Histórico</h2>
      {hist.length ? <div className="space-y-2">{hist.map((a: any) => <div key={a.id} className="card flex items-center justify-between gap-2 p-4 text-sm"><div><p className="font-semibold">{name(d.services, a.service_id)}</p><p className="mut">{new Date(a.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p></div><div className="flex items-center gap-2"><span>{brl(a.price)}</span><span className={`pill ${ST[a.status][1]}`}>{ST[a.status][0]}</span></div></div>)}</div> : <Empty t="Nenhum atendimento ainda." />}
    </>);
  }
  return (<>
    <Title t="Clientes" s={`${d.clients.length} cadastrados`}><button className="btn gold" onClick={() => setEdit({ name: "" })}><Plus className="h-4 w-4" />Adicionar cliente</button></Title>
    <input className="mb-4" placeholder="Pesquisar por nome ou e-mail…" value={q} onChange={(e) => setQ(e.target.value)} />
    {list.length ? <div className="grid gap-3 md:grid-cols-2">{list.map((c: any) => (
      <div key={c.id} className="card hov flex items-center gap-3 p-4">
        <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setView(c)}>
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--line)] font-semibold gtxt">{c.name[0]?.toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate font-semibold">{c.name}</p><p className="mut truncate text-xs">{c.email || "Sem e-mail"} · Último: {last(c.id) ? new Date(last(c.id).starts_at).toLocaleDateString("pt-BR") : "—"}</p></div>
        </button>
        <button className="mut hover:text-[var(--fg)]" title="Editar" onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></button>
        <button className="mut hover:text-red-400" title="Excluir" onClick={() => del(c)}><Trash2 className="h-4 w-4" /></button>
      </div>))}</div> : <Empty t={q ? "Nenhum cliente encontrado." : "Nenhum cliente ainda. Adicione o primeiro."} />}
    {edit && <Dialog open onOpenChange={(o) => !o && setEdit(null)}><DialogContent className="bf !min-h-0 border-[var(--line)] bg-[var(--s1)]">
      <DialogHeader><DialogTitle className="serif">{edit.id ? "Editar cliente" : "Novo cliente"}</DialogTitle></DialogHeader>
      <form onSubmit={save} className="space-y-3">
        <div><label>Nome</label><input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
        <div><label>E-mail</label><input type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></div>
        <div><label>Observações</label><textarea rows={3} value={edit.notes ?? ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></div>
        <button className="btn gold w-full">Salvar</button>
      </form></DialogContent></Dialog>}
  </>);
}

function Services({ d, reload }: any) {
  const [edit, setEdit] = useState<any>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const row = { name: edit.name, description: edit.description || null, duration_min: Number(edit.duration_min) || 30, price: Number(String(edit.price).replace(",", ".")) || 0 };
    const { error } = edit.id ? await db.from("bf_services").update(row).eq("id", edit.id) : await db.from("bf_services").insert(row);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success("Serviço salvo."); setEdit(null); void reload();
  }
  async function del(s: any) { if (!confirm(`Excluir ${s.name}?`)) return; await db.from("bf_services").delete().eq("id", s.id); toast.success("Serviço excluído."); void reload(); }
  return (<>
    <Title t="Serviços" s="Preços e duração dos seus atendimentos"><button className="btn gold" onClick={() => setEdit({ name: "", duration_min: 30, price: "" })}><Plus className="h-4 w-4" />Novo serviço</button></Title>
    {d.services.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.services.map((s: any) => (
      <div key={s.id} className="card hov p-5">
        <div className="flex items-start justify-between gap-2"><h3 className="text-lg">{s.name}</h3><div className="flex gap-2"><button className="mut" title="Editar" onClick={() => setEdit(s)}><Pencil className="h-4 w-4" /></button><button className="mut hover:text-red-400" title="Excluir" onClick={() => del(s)}><Trash2 className="h-4 w-4" /></button></div></div>
        {s.description && <p className="mut mt-1 text-sm">{s.description}</p>}
        <div className="mt-4 flex items-end justify-between"><span className="serif gtxt text-2xl">{brl(s.price)}</span><span className="mut flex items-center gap-1 text-xs"><Clock className="h-3 w-3" />{s.duration_min} min</span></div>
      </div>))}</div> : <Empty t="Cadastre seu primeiro serviço." />}
    {edit && <Dialog open onOpenChange={(o) => !o && setEdit(null)}><DialogContent className="bf !min-h-0 border-[var(--line)] bg-[var(--s1)]">
      <DialogHeader><DialogTitle className="serif">{edit.id ? "Editar serviço" : "Novo serviço"}</DialogTitle></DialogHeader>
      <form onSubmit={save} className="space-y-3">
        <div><label>Nome</label><input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
        <div><label>Descrição</label><input value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3"><div><label>Duração (min)</label><input type="number" min={5} value={edit.duration_min} onChange={(e) => setEdit({ ...edit, duration_min: e.target.value })} /></div><div><label>Preço (R$)</label><input required inputMode="decimal" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></div></div>
        <button className="btn gold w-full">Salvar</button>
      </form></DialogContent></Dialog>}
  </>);
}

function Finance({ d }: any) {
  const pending = d.appts.filter((a: any) => !a.paid && a.status !== "cancelado").reduce((s: number, a: any) => s + Number(a.price), 0);
  const series = Array.from({ length: 14 }, (_, i) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - 13 + i); return { dia: x.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), valor: d.appts.filter((a: any) => a.status === "concluido" && sameDay(new Date(a.starts_at), x)).reduce((s: number, a: any) => s + Number(a.price), 0) }; });
  return (<>
    <Title t="Financeiro" s="Atendimentos concluídos entram aqui automaticamente" />
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Kpi l="Hoje" v={brl(sumDone(d.appts, startOf("day")))} I={Wallet} /><Kpi l="Semana" v={brl(sumDone(d.appts, startOf("week")))} I={Wallet} />
      <Kpi l="Mês" v={brl(sumDone(d.appts, startOf("month")))} I={Wallet} /><Kpi l="Pendentes" v={brl(pending)} I={Clock} />
    </div>
    <div className="card mt-6 p-5"><h2 className="mb-4 text-xl">Faturamento — últimos 14 dias</h2>
      <div className="h-64"><ResponsiveContainer><AreaChart data={series}><defs><linearGradient id="bfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c9a45c" stopOpacity={0.5} /><stop offset="100%" stopColor="#c9a45c" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="#26262b" vertical={false} /><XAxis dataKey="dia" stroke="#71717a" fontSize={11} tickLine={false} /><YAxis stroke="#71717a" fontSize={11} tickLine={false} width={50} />
        <Tooltip contentStyle={{ background: "#121214", border: "1px solid #26262b", borderRadius: 12 }} formatter={(v: any) => brl(v)} /><Area type="monotone" dataKey="valor" stroke="#e6c88a" strokeWidth={2} fill="url(#bfg)" /></AreaChart></ResponsiveContainer></div>
    </div>
  </>);
}

function Subscription({ d, reload }: any) {
  const [busy, setBusy] = useState(false);
  const checkout = useServerFn(bfCheckout); const cancel = useServerFn(bfCancel);
  const active = d.sub?.status === "ativa" && new Date(d.sub.next_billing) > new Date();
  async function pay() { setBusy(true); try { const { url } = await checkout(); location.href = url; } catch (e: any) { toast.error(e.message); setBusy(false); } }
  async function stop() { if (!confirm("Cancelar sua assinatura PRO?")) return; await cancel(); toast.success("Assinatura cancelada. O acesso segue até o fim do período pago."); void reload(); }
  const PST: Record<string, string> = { aprovado: "bf-st-d", pendente: "bf-st-c", recusado: "bf-st-x", cancelado: "bf-st-x" };
  return (<>
    <Title t="Minha assinatura" />
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card space-y-3 p-6 text-sm">
        {[["Plano atual", "PRO"], ["Valor", "R$ 29,90/mês"], ["Status", d.sub?.status === "cancelada" ? "Cancelada" : active ? "Ativa" : "Inativa"], ["Data da assinatura", d.sub?.started_at ? new Date(d.sub.started_at).toLocaleDateString("pt-BR") : "—"], ["Próxima cobrança", d.sub?.next_billing && d.sub.status === "ativa" ? new Date(d.sub.next_billing).toLocaleDateString("pt-BR") : "—"]].map(([a, b]) => <div key={a} className="flex justify-between border-b border-[var(--line)] pb-3"><span className="mut">{a}</span><span className="font-semibold">{b}</span></div>)}
        {active && d.sub.status === "ativa" && <button className="btn ghost w-full" onClick={stop}>Cancelar assinatura</button>}
      </div>
      <Plan onSubscribe={pay} busy={busy} active={active} />
    </div>
    <h2 className="mb-3 mt-8 text-xl">Histórico de pagamentos</h2>
    {d.pays.length ? <div className="space-y-2">{d.pays.map((p: any) => <div key={p.id} className="card flex items-center justify-between p-4 text-sm"><span>{new Date(p.created_at).toLocaleDateString("pt-BR")}</span><span>{brl(p.amount)}</span><span className={`pill capitalize ${PST[p.status] ?? "bf-st-a"}`}>{p.status}</span></div>)}</div> : <Empty t="Nenhum pagamento ainda." />}
  </>);
}

function Config({ d, reload, session }: any) {
  const [f, setF] = useState({ ...d.shop });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await db.from("bf_barbershops").update({ name: f.name, owner_name: f.owner_name, address: f.address, phone: f.phone, open_days: f.open_days, open_time: f.open_time, close_time: f.close_time }).eq("user_id", session.user.id);
    error ? toast.error("Não foi possível salvar.") : toast.success("Configurações salvas."); void reload();
  }
  return (<>
    <Title t="Configurações" />
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
      <div className="card space-y-3 p-6"><h2 className="text-lg">Perfil</h2>
        <div><label>Nome</label><input value={f.owner_name ?? ""} onChange={set("owner_name")} /></div>
        <div><label>E-mail</label><input disabled value={session.user.email} /></div>
      </div>
      <div className="card space-y-3 p-6"><h2 className="text-lg">Barbearia</h2>
        <div><label>Nome da barbearia</label><input value={f.name ?? ""} onChange={set("name")} /></div>
        <div><label>Endereço (número, bairro, cidade)</label><input value={f.address ?? ""} onChange={set("address")} /></div>
        <div><label>Contato / WhatsApp</label><input value={f.phone ?? ""} onChange={set("phone")} /></div>
      </div>
      <div className="card space-y-3 p-6 lg:col-span-2"><h2 className="text-lg">Horários</h2>
        <div className="grid gap-3 sm:grid-cols-3"><div><label>Dias de funcionamento</label><input value={f.open_days ?? ""} onChange={set("open_days")} /></div><div><label>Abertura</label><input type="time" value={f.open_time ?? ""} onChange={set("open_time")} /></div><div><label>Fechamento</label><input type="time" value={f.close_time ?? ""} onChange={set("close_time")} /></div></div>
      </div>
      <div className="lg:col-span-2"><button className="btn gold">Salvar configurações</button></div>
    </form>
  </>);
}
