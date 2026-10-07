import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Home, BookOpen, Compass, Heart, Route as RouteIcon, Settings, LogOut, Moon, Sun, Search, Star, Trash2, MessageCircle, Award, Play, ChevronLeft, Loader2, Check, Menu, X } from "lucide-react";
import hero from "@/assets/pd-hero.jpg";
import icon from "@/assets/pd-icon.png";
import { CATEGORIES, TOPICS, TRACKS, LEVELS, GOALS, SECTIONS, type Lesson } from "@/lib/professordigital/catalog";
import { pdGenerateLesson, pdAskTeacher } from "@/lib/professordigital/pd.functions";

export const Route = createFileRoute("/professordigital")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Professor Digital — aprenda marketing digital com um professor que se adapta a você" },
      { name: "description", content: "Escolha o assunto, seu nível e objetivo e receba uma aula completa de marketing digital, prática e explicada passo a passo." },
      { property: "og:title", content: "Professor Digital" },
      { property: "og:description", content: "Aulas personalizadas de marketing digital: vendas, tráfego, e-commerce, conteúdo e IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

type Row = { id: string; topic: string; category: string; level: string; goal: string | null; track: string | null; content: Lesson; progress: number; status: string; favorite: boolean; quiz_score: number | null; exercise_done: boolean; minutes: number; created_at: string; updated_at: string };
type View = { v: "dash" } | { v: "temas" } | { v: "setup"; topic: string; category: string; track?: string } | { v: "aula"; id: string } | { v: "minhas" } | { v: "fav" } | { v: "trilhas" } | { v: "config" } | { v: "cert"; track: string };

const Brand = ({ s = "h-7 w-7" }: { s?: string }) => (
  <span className="flex items-center gap-2 font-semibold tracking-tight"><img src={icon} alt="" width={28} height={28} className={s} />Professor<span className="text-primary">Digital</span></span>
);

function useTheme() {
  const [light, setLight] = useState(false);
  useEffect(() => { setLight(localStorage.getItem("pd-theme") === "light"); }, []);
  return { light, toggle: () => { const n = !light; setLight(n); localStorage.setItem("pd-theme", n ? "light" : "dark"); } };
}

function App() {
  const theme = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const cls = `pd min-h-screen ${theme.light ? "pd-light" : ""}`;
  if (!ready) return <div className={`${cls} flex items-center justify-center`}><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!session) return <div className={cls}>{showAuth ? <Auth back={() => setShowAuth(false)} /> : <Landing start={() => setShowAuth(true)} />}</div>;
  return <div className={cls}><Shell session={session} theme={theme} /></div>;
}

/* ---------------- Apresentação ---------------- */
function Landing({ start }: { start: () => void }) {
  return (
    <div>
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3"><Brand /><div className="flex gap-2"><Button variant="ghost" onClick={start}>Entrar</Button><Button onClick={start}>Começar a aprender</Button></div></div>
      </header>
      <section className="relative overflow-hidden">
        <img src={hero} alt="" width={1600} height={912} className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/10" />
        <div className="relative mx-auto max-w-6xl px-5 py-24 md:py-36">
          <div className="pd-rise max-w-xl">
            <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-primary">Plataforma de ensino de marketing digital</p>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">Aprenda Marketing Digital com um professor que se adapta a você.</h1>
            <p className="mt-5 text-lg text-muted-foreground">Escolha o que você quer aprender e receba uma aula completa, prática e explicada passo a passo.</p>
            <Button size="lg" className="mt-8" onClick={start}>Começar a aprender</Button>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">O que você pode aprender</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => (
            <div key={c.name} className="rounded-2xl border bg-card p-6 transition hover:-translate-y-0.5">
              <div className="text-2xl">{c.icon}</div><h3 className="mt-3 font-semibold">{c.name}</h3>
              <div className="mt-3 flex flex-wrap gap-1.5">{c.items.map((i) => <span key={i} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{i}</span>)}</div>
            </div>
          ))}
        </div>
      </section>
      <section className="border-y bg-card/40">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
          <div><h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Como funciona</h2><p className="mt-3 text-muted-foreground">Você diz o assunto, seu nível e seu objetivo. O professor monta a aula do jeito certo para você.</p></div>
          <ol className="space-y-4">{["Escolha um tema ou escreva o que quer aprender", "Diga seu nível e seu objetivo", "Estude a aula com conceitos, passo a passo e exemplos", "Faça o exercício e o quiz", "Tire dúvidas com o professor e siga para a próxima aula"].map((t, i) => (
            <li key={t} className="flex gap-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm text-primary">{i + 1}</span><span className="pt-1">{t}</span></li>
          ))}</ol>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Trilhas de aprendizado</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">{TRACKS.map((t) => (
          <div key={t.id} className="rounded-2xl border bg-card p-6"><div className="flex items-center gap-2 font-semibold"><span className="text-xl">{t.icon}</span>{t.name}</div><p className="mt-2 text-sm text-muted-foreground">{t.lessons.length} aulas · certificado ao concluir</p></div>
        ))}</div>
      </section>
      <section className="mx-auto max-w-3xl px-5 pb-20">
        <h2 className="text-2xl font-semibold tracking-tight">Perguntas frequentes</h2>
        {[["Preciso saber algo antes?", "Não. Você escolhe o nível Iniciante e o professor explica cada termo antes de usar."],
          ["Posso aprender qualquer assunto?", "Qualquer assunto de marketing digital. Basta escrever o que você quer aprender."],
          ["Vou ganhar dinheiro garantido?", "Não. As aulas ensinam o caminho, mas resultados dependem de execução, mercado e contexto."]].map(([q, a]) => (
          <details key={q} className="mt-3 rounded-xl border bg-card p-4"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm text-muted-foreground">{a}</p></details>
        ))}
        <div className="mt-12 text-center"><Button size="lg" onClick={start}>Começar a aprender</Button></div>
      </section>
      <footer className="border-t py-8 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Professor Digital</footer>
    </div>
  );
}

function Auth({ back }: { back: () => void }) {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [name, setName] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    let error: any = null;
    if (mode === "forgot") {
      ({ error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` }));
      if (!error) toast.success("Enviamos um link para redefinir a senha.");
    } else if (mode === "up") {
      ({ error } = await supabase.auth.signUp({ email, password: pw, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/professordigital` } }));
      if (!error) toast.success("Conta criada!");
    } else ({ error } = await supabase.auth.signInWithPassword({ email, password: pw }));
    setBusy(false);
    if (error) toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  }
  async function google() {
    const r: any = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${location.origin}/professordigital` });
    if (r?.error) toast.error("Não foi possível entrar com Google.");
  }
  return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <form onSubmit={go} className="pd-rise w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6">
        <button type="button" onClick={back} className="flex items-center gap-1 text-xs text-muted-foreground"><ChevronLeft className="h-3 w-3" />Voltar</button>
        <div className="flex flex-col items-center gap-1"><Brand s="h-10 w-10" /><p className="text-sm text-muted-foreground">{mode === "up" ? "Crie sua conta" : mode === "forgot" ? "Recuperar senha" : "Entre na sua conta"}</p></div>
        {mode === "up" && <div className="space-y-2"><Label htmlFor="n">Nome</Label><Input id="n" required value={name} onChange={(e) => setName(e.target.value)} /></div>}
        <div className="space-y-2"><Label htmlFor="e">E-mail</Label><Input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {mode !== "forgot" && <div className="space-y-2"><Label htmlFor="p">Senha</Label><Input id="p" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} /></div>}
        <Button className="w-full" disabled={busy}>{mode === "up" ? "Criar conta" : mode === "forgot" ? "Enviar link" : "Entrar"}</Button>
        {mode !== "forgot" && <Button type="button" variant="outline" className="w-full" onClick={google}>Entrar com Google</Button>}
        <div className="flex justify-between text-sm">
          <button type="button" className="text-primary" onClick={() => setMode(mode === "up" ? "in" : "up")}>{mode === "up" ? "Já tenho conta" : "Criar conta"}</button>
          {mode === "in" && <button type="button" className="text-muted-foreground" onClick={() => setMode("forgot")}>Esqueci a senha</button>}
          {mode === "forgot" && <button type="button" className="text-muted-foreground" onClick={() => setMode("in")}>Voltar ao login</button>}
        </div>
      </form>
    </div>
  );
}

/* ---------------- Área do aluno ---------------- */
function Shell({ session, theme }: { session: Session; theme: { light: boolean; toggle: () => void } }) {
  const [view, setView] = useState<View>({ v: "dash" });
  const [rows, setRows] = useState<Row[]>([]);
  const [certs, setCerts] = useState<any[]>([]);
  const [nav, setNav] = useState(false);
  const name = (session.user.user_metadata?.full_name as string) || session.user.email?.split("@")[0] || "aluno";
  async function load() {
    const [{ data }, { data: c }] = await Promise.all([
      supabase.from("pd_lessons").select("*").order("updated_at", { ascending: false }).limit(500),
      supabase.from("pd_certificates").select("*"),
    ]);
    setRows((data as any) ?? []); setCerts(c ?? []);
  }
  useEffect(() => { load(); }, []);
  async function patch(id: string, p: Partial<Row>) {
    setRows((r) => r.map((x) => (x.id === id ? { ...x, ...p } : x)));
    await supabase.from("pd_lessons").update({ ...(p as any), updated_at: new Date().toISOString() }).eq("id", id);
  }
  async function remove(id: string) { setRows((r) => r.filter((x) => x.id !== id)); await supabase.from("pd_lessons").delete().eq("id", id); toast.success("Aula excluída."); }
  const go = (v: View) => { setView(v); setNav(false); window.scrollTo(0, 0); };
  const items: [View["v"], string, any][] = [["dash", "Início", Home], ["temas", "Aprender", Compass], ["minhas", "Minhas aulas", BookOpen], ["trilhas", "Trilhas", RouteIcon], ["fav", "Favoritos", Heart], ["config", "Configurações", Settings]];
  const ctx = { rows, patch, remove, go, load, certs, name };
  return (
    <div className="flex min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-30 w-64 border-r bg-card p-4 transition-transform md:static md:translate-x-0 ${nav ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-6 flex items-center justify-between"><Brand /><button className="md:hidden" onClick={() => setNav(false)} aria-label="Fechar menu"><X className="h-5 w-5" /></button></div>
        <nav className="space-y-1">{items.map(([v, t, I]) => (
          <button key={v} onClick={() => go({ v } as View)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${view.v === v ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary"}`}><I className="h-4 w-4" />{t}</button>
        ))}</nav>
        <div className="absolute bottom-4 left-4 right-4 space-y-1">
          <button onClick={theme.toggle} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary">{theme.light ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}{theme.light ? "Modo escuro" : "Modo claro"}</button>
          <button onClick={() => supabase.auth.signOut()} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-secondary"><LogOut className="h-4 w-4" />Sair</button>
        </div>
      </aside>
      {nav && <div className="fixed inset-0 z-20 bg-background/60 md:hidden" onClick={() => setNav(false)} />}
      <main className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-background/80 px-4 py-3 backdrop-blur md:hidden"><button onClick={() => setNav(true)} aria-label="Abrir menu"><Menu className="h-5 w-5" /></button><Brand s="h-6 w-6" /></div>
        <div key={JSON.stringify(view)} className="pd-rise mx-auto max-w-5xl p-5 md:p-8">
          {view.v === "dash" && <Dash {...ctx} />}
          {view.v === "temas" && <Temas go={go} />}
          {view.v === "setup" && <Setup view={view} {...ctx} />}
          {view.v === "aula" && <Aula id={view.id} {...ctx} />}
          {view.v === "minhas" && <Minhas {...ctx} />}
          {view.v === "fav" && <Minhas {...ctx} favOnly />}
          {view.v === "trilhas" && <Trilhas {...ctx} />}
          {view.v === "cert" && <Cert track={view.track} {...ctx} />}
          {view.v === "config" && <Config session={session} />}
        </div>
      </main>
    </div>
  );
}
type Ctx = { rows: Row[]; patch: (id: string, p: Partial<Row>) => void; remove: (id: string) => void; go: (v: View) => void; load: () => Promise<void>; certs: any[]; name: string };

const Stat = ({ k, v }: { k: string; v: string | number }) => <div className="rounded-2xl border bg-card p-4"><div className="text-xs text-muted-foreground">{k}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div></div>;
const Bar = ({ p }: { p: number }) => <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${p}%` }} /></div>;

function streak(rows: Row[]) {
  const days = new Set(rows.map((r) => r.updated_at.slice(0, 10)));
  let n = 0; const d = new Date();
  while (days.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function Dash({ rows, go, name }: Ctx) {
  const done = rows.filter((r) => r.status === "concluida");
  const quizzes = rows.filter((r) => r.quiz_score != null);
  const avg = quizzes.length ? Math.round(quizzes.reduce((s, r) => s + (r.quiz_score ?? 0), 0) / quizzes.length) : 0;
  const tracks = new Set(rows.map((r) => r.track).filter(Boolean)).size;
  const mins = rows.reduce((s, r) => s + Math.round((r.minutes * r.progress) / 100), 0);
  const last = rows[0];
  const prog = rows.length ? Math.round(rows.reduce((s, r) => s + r.progress, 0) / rows.length) : 0;
  return (
    <div className="space-y-8">
      <div><h1 className="text-3xl font-semibold tracking-tight">Olá, {name}!</h1><p className="text-muted-foreground">Continue sua jornada.</p></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat k="Trilhas iniciadas" v={tracks} /><Stat k="Aulas concluídas" v={done.length} /><Stat k="Progresso médio" v={`${prog}%`} /><Stat k="Quiz realizados" v={quizzes.length} />
        <Stat k="Pontuação média" v={`${avg}%`} /><Stat k="Sequência" v={`${streak(rows)} dia(s)`} /><Stat k="Tempo estudado" v={`${mins} min`} /><Stat k="Favoritos" v={rows.filter((r) => r.favorite).length} />
      </div>
      {last ? (
        <div className="rounded-2xl border bg-card p-6">
          <div className="text-xs uppercase tracking-wider text-primary">Continue aprendendo</div>
          <h2 className="mt-2 text-xl font-semibold">{last.topic}</h2>
          <p className="text-sm text-muted-foreground">{last.category} · {last.level} · {last.minutes} min</p>
          <div className="mt-4 flex items-center gap-3"><Bar p={last.progress} /><span className="text-sm tabular-nums">{last.progress}%</span></div>
          <Button className="mt-4" onClick={() => go({ v: "aula", id: last.id })}><Play className="mr-1 h-4 w-4" />Continuar aula</Button>
        </div>
      ) : (
        <div className="rounded-2xl border bg-card p-6"><h2 className="text-xl font-semibold">Sua primeira aula está a um clique</h2><p className="mt-1 text-sm text-muted-foreground">Escolha um tema ou escreva o que você quer aprender.</p><Button className="mt-4" onClick={() => go({ v: "temas" })}>Escolher tema</Button></div>
      )}
    </div>
  );
}

function Temas({ go }: { go: (v: View) => void }) {
  const [q, setQ] = useState("");
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-semibold tracking-tight">O que você quer aprender hoje?</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 2) go({ v: "setup", topic: q.trim(), category: "Personalizada" }); }} className="rounded-2xl border bg-card p-4">
        <Label htmlFor="q">O que você quer aprender?</Label>
        <div className="mt-2 flex gap-2"><Input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: Quero aprender como vender um produto pelo WhatsApp sem aparecer." /><Button>Criar aula</Button></div>
      </form>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{TOPICS.map((t) => (
        <div key={t.name} className="flex flex-col rounded-2xl border bg-card p-5 transition hover:-translate-y-0.5">
          <div className="text-2xl">{t.icon}</div><h3 className="mt-3 font-semibold">{t.name}</h3>
          <p className="mt-1 flex-1 text-sm text-muted-foreground">{t.desc}</p>
          <div className="mt-3 flex gap-2 text-xs text-muted-foreground"><span className="rounded-full bg-secondary px-2 py-0.5">{t.level}</span><span className="rounded-full bg-secondary px-2 py-0.5">{t.min} min</span></div>
          <Button size="sm" className="mt-4" onClick={() => go({ v: "setup", topic: t.name, category: t.cat })}>Aprender</Button>
        </div>
      ))}</div>
    </div>
  );
}

function Setup({ view, go, load }: Ctx & { view: Extract<View, { v: "setup" }> }) {
  const gen = useServerFn(pdGenerateLesson);
  const [level, setLevel] = useState("iniciante"); const [goal, setGoal] = useState(GOALS[0]); const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try { const r = await gen({ data: { topic: view.topic, level, goal, category: view.category, track: view.track } }); await load(); go({ v: "aula", id: r.id }); }
    catch (e: any) { toast.error(e?.message ?? "Erro ao gerar a aula."); setBusy(false); }
  }
  if (busy) return <div className="flex flex-col items-center gap-3 py-24 text-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="font-medium">O professor está preparando sua aula…</p><p className="text-sm text-muted-foreground">Isso leva de 20 a 60 segundos.</p></div>;
  return (
    <div className="max-w-xl space-y-8">
      <div><p className="text-sm text-primary">{view.category}</p><h1 className="text-2xl font-semibold tracking-tight">{view.topic}</h1></div>
      <div><h2 className="mb-3 font-medium">Qual é o seu nível?</h2><div className="grid gap-2 sm:grid-cols-3">{LEVELS.map(([v, t]) => <button key={v} onClick={() => setLevel(v)} className={`rounded-xl border p-3 text-sm transition ${level === v ? "border-primary bg-accent" : "bg-card"}`}>{t}</button>)}</div></div>
      <div><h2 className="mb-3 font-medium">Qual é seu objetivo?</h2><div className="grid gap-2 sm:grid-cols-2">{GOALS.map((g) => <button key={g} onClick={() => setGoal(g)} className={`rounded-xl border p-3 text-left text-sm transition ${goal === g ? "border-primary bg-accent" : "bg-card"}`}>{g}</button>)}</div></div>
      <Button size="lg" onClick={run}>Gerar aula</Button>
    </div>
  );
}

const P = ({ t }: { t: string }) => <div className="space-y-3 leading-relaxed text-foreground/90">{t.split(/\n{2,}|\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>;
const List = ({ items, ordered }: { items: string[]; ordered?: boolean }) => (
  <ol className="space-y-3">{items.map((s, i) => <li key={i} className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs text-primary">{ordered ? i + 1 : "•"}</span><span className="leading-relaxed">{s}</span></li>)}</ol>
);

function Aula({ id, rows, patch, go }: Ctx) {
  const row = rows.find((r) => r.id === id);
  const [sec, setSec] = useState("intro");
  const [menu, setMenu] = useState(false);
  const [chat, setChat] = useState(false);
  useEffect(() => { if (row && row.status === "iniciada" && row.progress < 10) patch(id, { status: "andamento" }); }, [id]);
  if (!row) return <p className="text-muted-foreground">Aula não encontrada.</p>;
  const c = row.content;
  const idx = SECTIONS.findIndex(([k]) => k === sec);
  function goSec(k: string) {
    setSec(k); setMenu(false);
    const i = SECTIONS.findIndex(([x]) => x === k);
    const p = Math.max(row!.progress, Math.round(((i + 1) / SECTIONS.length) * 90));
    if (p > row!.progress) patch(id, { progress: p, status: row!.status === "concluida" ? "concluida" : "andamento" });
    window.scrollTo(0, 0);
  }
  return (
    <div>
      <button onClick={() => go({ v: "minhas" })} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" />Minhas aulas</button>
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div><h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1><p className="mt-1 text-sm text-muted-foreground">Marketing → {row.category} · {LEVELS.find(([v]) => v === row.level)?.[1] ?? row.level} · {row.minutes} minutos</p></div>
          <button onClick={() => patch(id, { favorite: !row.favorite })} aria-label="Favoritar"><Star className={`h-5 w-5 ${row.favorite ? "fill-primary text-primary" : "text-muted-foreground"}`} /></button>
        </div>
        <div className="mt-4 flex items-center gap-3"><Bar p={row.progress} /><span className="text-sm tabular-nums">{row.progress}%</span></div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          {[["Aula iniciada", true], ["Em andamento", row.progress > 5], ["Exercício", row.exercise_done], ["Quiz", row.quiz_score != null], ["Concluída", row.status === "concluida"]].map(([t, ok]) => <span key={t as string} className={`flex items-center gap-1 ${ok ? "text-primary" : ""}`}><Check className="h-3 w-3" />{t as string}</span>)}
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[200px_1fr]">
        <button className="flex items-center gap-2 rounded-lg border p-2 text-sm lg:hidden" onClick={() => setMenu(!menu)}><Menu className="h-4 w-4" />{SECTIONS[idx]?.[1]}</button>
        <nav className={`${menu ? "block" : "hidden"} space-y-1 lg:sticky lg:top-6 lg:block lg:self-start`}>{SECTIONS.map(([k, t]) => (
          <button key={k} onClick={() => goSec(k)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${sec === k ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-secondary"}`}>{t}</button>
        ))}</nav>
        <article className="min-w-0 space-y-6">
          <h2 className="text-xl font-semibold">{SECTIONS[idx]?.[1]}</h2>
          {sec === "intro" && <P t={c.intro} />}
          {sec === "concepts" && c.concepts.map((k) => (
            <div key={k.name} className="rounded-2xl border bg-card p-5">
              <h3 className="text-lg font-semibold">{k.name}</h3>
              <dl className="mt-3 space-y-3 text-sm">{([["O que é?", k.what], ["Para que serve?", k.why], ["Como funciona?", k.how], ["Como utilizar?", k.use], ["Exemplo prático", k.example], ["Erro comum", k.mistake]] as const).map(([a, b]) => b && <div key={a}><dt className="font-medium text-primary">{a}</dt><dd className="mt-0.5 leading-relaxed">{b}</dd></div>)}</dl>
            </div>
          ))}
          {sec === "how_it_works" && <><P t={c.how_it_works} />{c.purpose && <><h3 className="font-semibold">Para que serve</h3><P t={c.purpose} /></>}{c.how_to_use && <><h3 className="font-semibold">Como utilizar</h3><P t={c.how_to_use} /></>}</>}
          {sec === "strategies" && <List items={c.strategies} />}
          {sec === "steps" && <><List items={c.steps} ordered /><h3 className="pt-4 font-semibold">Checklist</h3><Checklist items={c.checklist} lessonId={id} /></>}
          {sec === "examples" && c.examples.map((e, i) => <div key={i} className="rounded-2xl border bg-card p-5 text-sm leading-relaxed">{e}</div>)}
          {sec === "mistakes" && <List items={c.mistakes} />}
          {sec === "exercise" && <><div className="rounded-2xl border bg-card p-5"><P t={c.exercise} /></div><Button variant={row.exercise_done ? "outline" : "default"} onClick={() => patch(id, { exercise_done: !row.exercise_done })}>{row.exercise_done ? "Exercício concluído ✓" : "Marcar exercício como feito"}</Button></>}
          {sec === "videos" && <Videos queries={c.video_queries.length ? c.video_queries : [c.title]} />}
          {sec === "quiz" && <Quiz row={row} patch={patch} />}
          <Notes lessonId={id} section={SECTIONS[idx]?.[1] ?? ""} />
          <div className="flex justify-between border-t pt-4">
            <Button variant="ghost" disabled={idx <= 0} onClick={() => goSec(SECTIONS[idx - 1][0])}>Anterior</Button>
            {idx < SECTIONS.length - 1 ? <Button onClick={() => goSec(SECTIONS[idx + 1][0])}>Próxima parte</Button>
              : <Button onClick={() => { patch(id, { progress: 100, status: "concluida" }); toast.success("Aula concluída!"); }}>Concluir aula</Button>}
          </div>
          {(idx === SECTIONS.length - 1 || row.status === "concluida") && c.related.length > 0 && (
            <div><h3 className="font-semibold">Você também pode aprender:</h3><div className="mt-3 flex flex-wrap gap-2">{c.related.map((r) => <Button key={r} size="sm" variant="outline" onClick={() => go({ v: "setup", topic: r, category: row.category })}>{r}</Button>)}</div></div>
          )}
        </article>
      </div>
      <button onClick={() => setChat(true)} className="fixed bottom-5 right-5 z-20 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg"><MessageCircle className="h-4 w-4" />Perguntar ao professor</button>
      {chat && <Teacher lessonId={id} close={() => setChat(false)} />}
    </div>
  );
}

function Checklist({ items, lessonId }: { items: string[]; lessonId: string }) {
  const k = `pd-check-${lessonId}`;
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(k) || "[]")); } catch { /* */ } }, [k]);
  const t = (i: number) => { const n = done.includes(i) ? done.filter((x) => x !== i) : [...done, i]; setDone(n); localStorage.setItem(k, JSON.stringify(n)); };
  return <div className="space-y-2">{items.map((s, i) => <label key={i} className="flex cursor-pointer gap-3 rounded-lg border bg-card p-3 text-sm"><input type="checkbox" checked={done.includes(i)} onChange={() => t(i)} className="mt-0.5 accent-[var(--primary)]" />{s}</label>)}</div>;
}

function Videos({ queries }: { queries: string[] }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">🎥 Continue aprendendo</h3>
      <p className="text-sm text-muted-foreground">Buscas prontas no YouTube sobre os temas desta aula. Os resultados vêm direto do YouTube.</p>
      <div className="grid gap-3 sm:grid-cols-2">{queries.map((q) => (
        <a key={q} href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5">
          <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-secondary"><Play className="h-5 w-5 text-primary" /></span>
          <span className="min-w-0"><span className="block truncate font-medium">{q}</span><span className="text-xs text-primary">Assistir no YouTube</span></span>
        </a>
      ))}</div>
    </div>
  );
}

function Quiz({ row, patch }: { row: Row; patch: Ctx["patch"] }) {
  const qs = row.content.quiz;
  const [ans, setAns] = useState<Record<number, number>>({});
  const [sent, setSent] = useState(false);
  if (!qs.length) return <p className="text-muted-foreground">Esta aula não tem quiz.</p>;
  const score = Math.round((qs.filter((q, i) => ans[i] === q.answer).length / qs.length) * 100);
  return (
    <div className="space-y-5">
      {row.quiz_score != null && !sent && <p className="text-sm text-muted-foreground">Sua última pontuação: <b className="text-primary">{row.quiz_score}%</b></p>}
      {qs.map((q, i) => (
        <div key={i} className="rounded-2xl border bg-card p-5">
          <p className="font-medium">{i + 1}. {q.q}</p>
          <div className="mt-3 space-y-2">{q.options.map((o, j) => {
            const st = sent ? (j === q.answer ? "border-primary bg-accent" : ans[i] === j ? "border-destructive" : "") : ans[i] === j ? "border-primary" : "";
            return <button key={j} disabled={sent} onClick={() => setAns({ ...ans, [i]: j })} className={`block w-full rounded-lg border p-3 text-left text-sm ${st}`}>{String.fromCharCode(65 + j)}) {o}</button>;
          })}</div>
          {sent && q.explain && <p className="mt-3 text-sm text-muted-foreground">{q.explain}</p>}
        </div>
      ))}
      {!sent ? <Button disabled={Object.keys(ans).length < qs.length} onClick={() => { setSent(true); patch(row.id, { quiz_score: score }); }}>Ver resultado</Button>
        : <div className="flex items-center gap-3"><span className="text-lg font-semibold">Resultado: {score}%</span><Button variant="outline" onClick={() => { setAns({}); setSent(false); }}>Refazer</Button></div>}
    </div>
  );
}

function Notes({ lessonId, section }: { lessonId: string; section: string }) {
  const [notes, setNotes] = useState<any[]>([]); const [t, setT] = useState(""); const [open, setOpen] = useState(false);
  useEffect(() => { supabase.from("pd_notes").select("*").eq("lesson_id", lessonId).order("created_at").then(({ data }) => setNotes(data ?? [])); }, [lessonId]);
  async function add() {
    if (!t.trim()) return;
    const { data: u } = await supabase.auth.getUser();
    const { data, error } = await supabase.from("pd_notes").insert({ lesson_id: lessonId, user_id: u.user!.id, section, body: t.trim() }).select("*").single();
    if (error) return toast.error("Não foi possível salvar.");
    setNotes([...notes, data]); setT(""); toast.success("Anotação salva.");
  }
  async function del(id: string) { setNotes(notes.filter((n) => n.id !== id)); await supabase.from("pd_notes").delete().eq("id", id); }
  return (
    <div className="rounded-2xl border border-dashed p-4">
      <button onClick={() => setOpen(!open)} className="text-sm font-medium text-primary">{open ? "Fechar anotações" : `Adicionar anotação${notes.length ? ` (${notes.length})` : ""}`}</button>
      {open && <div className="mt-3 space-y-3">
        {notes.map((n) => <div key={n.id} className="flex justify-between gap-2 rounded-lg bg-secondary p-3 text-sm"><div><div className="text-xs text-muted-foreground">{n.section}</div>{n.body}</div><button onClick={() => del(n.id)} aria-label="Excluir"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>)}
        <Textarea value={t} onChange={(e) => setT(e.target.value)} placeholder="Escreva sua anotação…" /><Button size="sm" onClick={add}>Salvar anotação</Button>
      </div>}
    </div>
  );
}

function Teacher({ lessonId, close }: { lessonId: string; close: () => void }) {
  const ask = useServerFn(pdAskTeacher);
  const [msgs, setMsgs] = useState<{ role: string; content: string }[]>([]); const [q, setQ] = useState(""); const [busy, setBusy] = useState(false);
  async function send(text: string) {
    if (!text.trim() || busy) return;
    const h = [...msgs, { role: "user", content: text }]; setMsgs(h); setQ(""); setBusy(true);
    try { const r = await ask({ data: { lessonId, question: text, history: msgs } }); setMsgs([...h, { role: "assistant", content: r.answer }]); }
    catch (e: any) { toast.error(e?.message ?? "Erro"); } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-background/50" onClick={close}>
      <div className="flex h-full w-full max-w-md flex-col border-l bg-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b p-4"><span className="flex items-center gap-2 font-semibold"><img src={icon} alt="" width={24} height={24} className="h-6 w-6" />Professor</span><button onClick={close} aria-label="Fechar"><X className="h-5 w-5" /></button></div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.length === 0 && <div className="flex flex-wrap gap-2">{["Não entendi essa parte.", "Me dê um exemplo.", "Explique como se eu fosse iniciante.", "Crie um exercício sobre isso.", "Resuma essa aula."].map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border px-3 py-1.5 text-xs">{s}</button>)}</div>}
          {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground" : "whitespace-pre-line text-sm leading-relaxed"}>{m.content}</div>)}
          {busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="flex gap-2 border-t p-3"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pergunte sobre a aula…" /><Button disabled={busy}>Enviar</Button></form>
      </div>
    </div>
  );
}

function Minhas({ rows, go, patch, remove, favOnly }: Ctx & { favOnly?: boolean }) {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("");
  const list = useMemo(() => rows.filter((r) => (!favOnly || r.favorite) && (!cat || r.category === cat) && r.topic.toLowerCase().includes(q.toLowerCase())), [rows, q, cat, favOnly]);
  const cats = [...new Set(rows.map((r) => r.category))];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">{favOnly ? "Meus favoritos" : "Minhas aulas"}</h1>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Pesquisar" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="">Todas as categorias</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {list.length === 0 ? <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">{favOnly ? "Toque na estrela de uma aula para salvá-la aqui." : "Nenhuma aula ainda."}<div><Button className="mt-4" onClick={() => go({ v: "temas" })}>Aprender algo novo</Button></div></div> :
        <div className="space-y-3">{list.map((r) => (
          <div key={r.id} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
            <button className="min-w-0 flex-1 text-left" onClick={() => go({ v: "aula", id: r.id })}>
              <div className="truncate font-medium">{r.topic}</div><div className="text-xs text-muted-foreground">{r.category} · {r.status === "concluida" ? "Concluída" : "Em andamento"}{r.quiz_score != null ? ` · Quiz ${r.quiz_score}%` : ""}</div>
              <div className="mt-2 max-w-xs"><Bar p={r.progress} /></div>
            </button>
            <button onClick={() => patch(r.id, { favorite: !r.favorite })} aria-label="Favoritar"><Star className={`h-4 w-4 ${r.favorite ? "fill-primary text-primary" : "text-muted-foreground"}`} /></button>
            <button onClick={() => confirm("Excluir esta aula?") && remove(r.id)} aria-label="Excluir"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
          </div>
        ))}</div>}
    </div>
  );
}

function Trilhas({ rows, go, certs }: Ctx) {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Trilhas de aprendizado</h1>
      {TRACKS.map((t) => {
        const mine = rows.filter((r) => r.track === t.id);
        const done = t.lessons.filter((l) => mine.some((r) => r.status === "concluida" && r.content?.title && (r.topic === l || r.goal?.includes("") && r.track === t.id && (r as any)._l === l || r.topic.toLowerCase().includes(l.toLowerCase().slice(0, 12)))));
        const doneCount = Math.min(t.lessons.length, mine.filter((r) => r.status === "concluida").length);
        const pct = Math.round((doneCount / t.lessons.length) * 100);
        const cert = certs.find((c) => c.track === t.id);
        void done;
        return (
          <div key={t.id} className="rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold"><span>{t.icon}</span>{t.name}</h2><span className="text-sm tabular-nums text-muted-foreground">{doneCount}/{t.lessons.length}</span></div>
            <div className="mt-3"><Bar p={pct} /></div>
            <ol className="mt-4 grid gap-2 sm:grid-cols-2">{t.lessons.map((l, i) => {
              const r = mine[mine.length - 1 - i];
              return <li key={l}><button onClick={() => r ? go({ v: "aula", id: r.id }) : go({ v: "setup", topic: l, category: t.name, track: t.id })} className="flex w-full items-center gap-3 rounded-lg border p-3 text-left text-sm hover:bg-secondary"><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${r?.status === "concluida" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{r?.status === "concluida" ? <Check className="h-3 w-3" /> : i + 1}</span>{l}</button></li>;
            })}</ol>
            {pct === 100 && <Button className="mt-4" onClick={() => go({ v: "cert", track: t.id })}><Award className="mr-1 h-4 w-4" />{cert ? "Ver certificado" : "Gerar certificado"}</Button>}
          </div>
        );
      })}
    </div>
  );
}

function Cert({ track, certs, name, load, go }: Ctx & { track: string }) {
  const t = TRACKS.find((x) => x.id === track)!;
  const c = certs.find((x) => x.track === track);
  useEffect(() => {
    if (c) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("pd_certificates").insert({ user_id: u.user!.id, track, student_name: name });
      if (error) toast.error("Não foi possível gerar o certificado."); else load();
    })();
  }, [c]);
  if (!c) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;
  return (
    <div className="space-y-4">
      <button onClick={() => go({ v: "trilhas" })} className="flex items-center gap-1 text-sm text-muted-foreground print:hidden"><ChevronLeft className="h-4 w-4" />Trilhas</button>
      <div className="mx-auto max-w-2xl rounded-3xl border-2 border-primary/40 bg-card p-10 text-center">
        <img src={icon} alt="" width={64} height={64} className="mx-auto h-16 w-16" />
        <p className="mt-4 text-xs uppercase tracking-[0.25em] text-primary">Certificado de conclusão</p>
        <p className="mt-6 text-sm text-muted-foreground">Certificamos que</p>
        <h1 className="mt-2 text-3xl font-semibold">{c.student_name}</h1>
        <p className="mt-4 text-sm text-muted-foreground">concluiu a trilha</p>
        <h2 className="mt-1 text-xl font-semibold">{t.name}</h2>
        <div className="mt-8 flex justify-between text-xs text-muted-foreground"><span>Data: {new Date(c.created_at).toLocaleDateString("pt-BR")}</span><span>Código: {c.code}</span></div>
      </div>
      <div className="text-center print:hidden"><Button variant="outline" onClick={() => print()}>Imprimir / salvar PDF</Button></div>
    </div>
  );
}

function Config({ session }: { session: Session }) {
  const [name, setName] = useState((session.user.user_metadata?.full_name as string) ?? "");
  const [pw, setPw] = useState("");
  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Perfil e configurações</h1>
      <div className="space-y-2 rounded-2xl border bg-card p-5"><Label>E-mail</Label><p className="text-sm text-muted-foreground">{session.user.email}</p>
        <Label htmlFor="nm">Nome (usado no certificado)</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} />
        <Button size="sm" onClick={async () => { const { error } = await supabase.auth.updateUser({ data: { full_name: name } }); error ? toast.error(error.message) : toast.success("Nome atualizado."); }}>Salvar</Button></div>
      <div className="space-y-2 rounded-2xl border bg-card p-5"><Label htmlFor="pw">Nova senha</Label><Input id="pw" type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} />
        <Button size="sm" disabled={pw.length < 6} onClick={async () => { const { error } = await supabase.auth.updateUser({ password: pw }); error ? toast.error(error.message) : (toast.success("Senha alterada."), setPw("")); }}>Alterar senha</Button></div>
    </div>
  );
}
