import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Dumbbell, Salad, Home, Crown, Camera, LogOut, Settings } from "lucide-react";
import { buildDiet, buildWorkout, bmi, type NtProfile } from "@/lib/nexoratreinar/plan";
import { ntCreateCheckout, ntConfirmPayment, ntEvaluatePhoto } from "@/lib/nexoratreinar/treinar.functions";

export const Route = createFileRoute("/nexoratreinar")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nexora Treinar — treino e dieta personalizados" },
      { name: "description", content: "Responda algumas perguntas e receba treino e dieta para hipertrofia ou emagrecimento, com avaliação por foto." },
      { property: "og:title", content: "Nexora Treinar" },
      { property: "og:description", content: "Treino e dieta feitos para você, com IA que avalia sua evolução por foto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

const Brand = () => <span className="text-lg font-bold tracking-tight">Nexora<span className="text-primary">Treinar</span></span>;

function Auth() {
  const [up, setUp] = useState(false);
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = up ? await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${location.origin}/nexoratreinar` } }) : await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  }
  return (
    <div className="nf flex min-h-screen items-center justify-center p-5">
      <form onSubmit={go} className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6">
        <div className="text-center"><Dumbbell className="mx-auto mb-2 h-8 w-8 text-primary" /><Brand /><p className="text-sm text-muted-foreground">{up ? "Crie sua conta" : "Entre na sua conta"}</p></div>
        <div className="space-y-2"><Label htmlFor="e">E-mail</Label><Input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="p">Senha</Label><Input id="p" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Button className="w-full" disabled={busy}>{up ? "Criar conta" : "Entrar"}</Button>
        <button type="button" className="w-full text-sm text-primary" onClick={() => setUp(!up)}>{up ? "Já tenho conta" : "Criar conta"}</button>
      </form>
    </div>
  );
}

function Choice<T extends string>({ label, value, set, opts }: { label: string; value: T; set: (v: T) => void; opts: [T, string][] }) {
  return (
    <div className="space-y-2"><Label>{label}</Label>
      <div className="flex flex-wrap gap-2">{opts.map(([v, t]) => <button type="button" key={v} onClick={() => set(v)} className={`rounded-lg border px-3 py-2 text-sm ${value === v ? "border-primary bg-primary/15 text-primary" : "text-muted-foreground"}`}>{t}</button>)}</div>
    </div>
  );
}

function Onboarding({ uid, initial, onDone }: { uid: string; initial?: NtProfile | null; onDone: () => void }) {
  const [f, setF] = useState({ height_cm: String(initial?.height_cm ?? ""), weight_kg: String(initial?.weight_kg ?? ""), age: String(initial?.age ?? ""), sex: initial?.sex ?? "m", trains: initial?.trains ? "s" : "n", days_per_week: String(initial?.days_per_week ?? 3), intensity: initial?.intensity ?? "moderada", level: initial?.level ?? "iniciante", goal: initial?.goal ?? "hipertrofia" });
  const s = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const h = +f.height_cm, w = +f.weight_kg, a = +f.age;
    if (!(h >= 120 && h <= 230) || !(w >= 30 && w <= 300) || !(a >= 12 && a <= 100)) return toast.error("Confira altura (cm), peso (kg) e idade.");
    const row = { user_id: uid, height_cm: h, weight_kg: w, age: a, sex: f.sex, trains: f.trains === "s", days_per_week: +f.days_per_week, intensity: f.intensity, level: f.level, goal: f.goal };
    const { error } = initial ? await supabase.from("nt_profiles").update(row).eq("user_id", uid) : await supabase.from("nt_profiles").insert(row);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success("Seu treino e dieta estão prontos!"); onDone();
  }
  return (
    <form onSubmit={save} className="mx-auto max-w-lg space-y-5 rounded-2xl border bg-card p-5">
      <h1 className="text-xl font-bold">{initial ? "Atualizar meus dados" : "Vamos montar seu plano"}</h1>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-2"><Label htmlFor="h">Altura (cm)</Label><Input id="h" inputMode="numeric" required value={f.height_cm} onChange={(e) => s("height_cm")(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="w">Peso (kg)</Label><Input id="w" inputMode="decimal" required value={f.weight_kg} onChange={(e) => s("weight_kg")(e.target.value.replace(",", "."))} /></div>
        <div className="space-y-2"><Label htmlFor="a">Idade</Label><Input id="a" inputMode="numeric" required value={f.age} onChange={(e) => s("age")(e.target.value)} /></div>
      </div>
      <Choice label="Sexo" value={f.sex} set={s("sex")} opts={[["m", "Masculino"], ["f", "Feminino"]]} />
      <Choice label="Você já treina?" value={f.trains} set={s("trains")} opts={[["s", "Sim"], ["n", "Não"]]} />
      <Choice label="Treinos por semana" value={f.days_per_week} set={s("days_per_week")} opts={[["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6+"]]} />
      <Choice label="Intensidade" value={f.intensity} set={s("intensity")} opts={[["leve", "Leve"], ["moderada", "Moderada"], ["alta", "Alta"]]} />
      <Choice label="Nível" value={f.level} set={s("level")} opts={[["iniciante", "Iniciante"], ["intermediario", "Intermediário"], ["avancado", "Avançado"]]} />
      <Choice label="Objetivo" value={f.goal} set={s("goal")} opts={[["hipertrofia", "Hipertrofia"], ["emagrecer", "Emagrecer"]]} />
      <Button className="w-full">{initial ? "Salvar e refazer plano" : "Gerar meu treino e dieta"}</Button>
    </form>
  );
}

type Tab = "hoje" | "treino" | "dieta" | "ia" | "planos" | "dados";

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [prof, setProf] = useState<NtProfile | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("hoje");
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = async () => {
    const { data } = await supabase.from("nt_profiles").select("*").maybeSingle();
    setProf(data ? ({ ...data, height_cm: +data.height_cm, weight_kg: +data.weight_kg } as NtProfile) : null);
  };
  const confirm = useServerFn(ntConfirmPayment);
  useEffect(() => {
    if (!session) return;
    const q = new URLSearchParams(location.search);
    const pid = q.get("payment_id") ?? q.get("collection_id");
    (async () => {
      if (pid && q.get("pago")) {
        const r = await confirm({ data: { paymentId: pid } }).catch(() => ({ ok: false }));
        toast[r.ok ? "success" : "message"](r.ok ? "Pagamento aprovado! IA liberada." : "Pagamento ainda não aprovado. Assim que o Mercado Pago confirmar, o plano é liberado.");
        history.replaceState(null, "", "/nexoratreinar");
        if (r.ok) setTab("ia");
      }
      await load();
    })();
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return <div className="nf min-h-screen" />;
  if (!session) return <Auth />;
  if (prof === undefined) return <div className="nf min-h-screen p-6 text-muted-foreground">Carregando…</div>;
  if (prof === null) return <div className="nf min-h-screen p-4"><div className="mb-4 flex justify-center"><Brand /></div><Onboarding uid={session.user.id} onDone={load} /></div>;

  const NAV: [Tab, string, typeof Home][] = [["hoje", "Início", Home], ["treino", "Treino", Dumbbell], ["dieta", "Dieta", Salad], ["ia", "IA Foto", Camera], ["planos", "Planos", Crown]];
  return (
    <div className="nf min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur">
        <Brand />
        <nav className="hidden gap-1 md:flex">{NAV.map(([k, t]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm ${tab === k ? "bg-accent text-primary" : "text-muted-foreground"}`}>{t}</button>)}</nav>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setTab("dados")} aria-label="Meus dados"><Settings className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} aria-label="Sair"><LogOut className="h-4 w-4" /></Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        {tab === "hoje" && <Today p={prof} go={setTab} />}
        {tab === "treino" && <Workout p={prof} />}
        {tab === "dieta" && <Diet p={prof} />}
        {tab === "ia" && <Ai p={prof} go={setTab} />}
        {tab === "planos" && <Plans p={prof} />}
        {tab === "dados" && <Onboarding uid={session.user.id} initial={prof} onDone={() => { void load(); setTab("hoje"); }} />}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t bg-background md:hidden">
        {NAV.map(([k, t, I]) => <button key={k} onClick={() => setTab(k)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${tab === k ? "text-primary" : "text-muted-foreground"}`}><I className="h-5 w-5" />{t}</button>)}
      </nav>
    </div>
  );
}

const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <section className={`rounded-2xl border bg-card p-4 ${className}`}>{children}</section>;

function Today({ p, go }: { p: NtProfile; go: (t: Tab) => void }) {
  const w = useMemo(() => buildWorkout(p), [p]); const d = useMemo(() => buildDiet(p), [p]);
  const day = w[(new Date().getDay() + 6) % w.length];
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Objetivo: {p.goal === "hipertrofia" ? "Hipertrofia" : "Emagrecer"}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Meta diária", `${d.kcal} kcal`], ["Proteína", `${d.protein} g`], ["IMC", String(bmi(p))], ["Água", `${d.water} L`]].map(([a, b]) => <Card key={a}><p className="text-xs text-muted-foreground">{a}</p><p className="text-lg font-bold text-primary">{b}</p></Card>)}
      </div>
      <Card><p className="text-xs text-muted-foreground">Treino sugerido de hoje</p><h2 className="font-semibold">{day.title}</h2><p className="text-sm text-muted-foreground">{day.exercises.length} exercícios</p><Button size="sm" className="mt-3" onClick={() => go("treino")}>Ver treino</Button></Card>
      {!p.premium && <Card className="border-primary/50"><h2 className="font-semibold">IA que acompanha sua evolução</h2><p className="text-sm text-muted-foreground">Mande uma foto e receba avaliação e ajustes no treino e dieta.</p><Button size="sm" className="mt-3" onClick={() => go("planos")}>Conhecer o plano</Button></Card>}
    </div>
  );
}

function Workout({ p }: { p: NtProfile }) {
  const w = useMemo(() => buildWorkout(p), [p]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Seu treino · {w.length} divisões</h1>
      {w.map((d) => (
        <Card key={d.title}>
          <h2 className="mb-2 font-semibold text-primary">{d.title}</h2>
          <ul className="divide-y divide-border">{d.exercises.map((e) => <li key={e.name} className="flex justify-between gap-3 py-2 text-sm"><span>{e.name}</span><span className="shrink-0 text-muted-foreground">{e.sets}× {e.reps} · {e.rest}</span></li>)}</ul>
        </Card>
      ))}
      <p className="text-xs text-muted-foreground">Aqueça 5–10 min antes. Em caso de dor ou condição de saúde, procure um profissional.</p>
    </div>
  );
}

function Diet({ p }: { p: NtProfile }) {
  const d = useMemo(() => buildDiet(p), [p]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Sua dieta · {d.kcal} kcal/dia</h1>
      <div className="grid grid-cols-3 gap-3">{[["Proteína", d.protein], ["Carboidrato", d.carbs], ["Gordura", d.fat]].map(([a, b]) => <Card key={a}><p className="text-xs text-muted-foreground">{a}</p><p className="text-lg font-bold text-primary">{b} g</p></Card>)}</div>
      {d.meals.map((m) => <Card key={m.name}><div className="flex justify-between"><h2 className="font-semibold">{m.name}</h2><span className="text-sm text-muted-foreground">{m.time}</span></div><ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">{m.items.map((i) => <li key={i}>{i}</li>)}</ul></Card>)}
      <p className="text-xs text-muted-foreground">Estimativa automática (Mifflin-St Jeor). Para restrições ou doenças, consulte um nutricionista.</p>
    </div>
  );
}

function Plans({ p }: { p: NtProfile }) {
  const checkout = useServerFn(ntCreateCheckout); const [busy, setBusy] = useState(false);
  async function buy() { setBusy(true); try { const r = await checkout(); location.href = r.url; } catch (e) { toast.error((e as Error).message); setBusy(false); } }
  return (
    <Card className="mx-auto max-w-md border-primary/60 text-center">
      <Crown className="mx-auto h-8 w-8 text-primary" />
      <h1 className="mt-2 text-xl font-bold">Plano Vitalício IA</h1>
      <p className="my-3 text-4xl font-bold text-primary">R$ 50<span className="text-base text-muted-foreground"> pagamento único</span></p>
      <ul className="mb-5 space-y-2 text-left text-sm">{["IA que gerencia sua vida física", "Avaliação do corpo por foto", "Ajustes de treino e dieta a cada avaliação", "Histórico da sua evolução", "Acesso para sempre, sem mensalidade"].map((b) => <li key={b}>✓ {b}</li>)}</ul>
      {p.premium ? <p className="font-semibold text-primary">Você já tem o plano ativo.</p> : <Button className="w-full" disabled={busy} onClick={buy}>{busy ? "Abrindo Mercado Pago…" : "Assinar por R$ 50"}</Button>}
      <p className="mt-3 text-xs text-muted-foreground">Pagamento seguro pelo Mercado Pago (PIX, cartão ou boleto).</p>
    </Card>
  );
}

function Ai({ p, go }: { p: NtProfile; go: (t: Tab) => void }) {
  const evaluate = useServerFn(ntEvaluatePhoto);
  const [hist, setHist] = useState<{ id: string; feedback: string; created_at: string; weight_kg: number | null }[]>([]);
  const [busy, setBusy] = useState(false); const [weight, setWeight] = useState(String(p.weight_kg));
  const load = async () => { const { data } = await supabase.from("nt_evaluations").select("id,feedback,created_at,weight_kg").order("created_at", { ascending: false }); setHist((data ?? []) as any); };
  useEffect(() => { if (p.premium) void load(); }, [p.premium]);
  if (!p.premium) return <Card className="text-center"><Camera className="mx-auto h-8 w-8 text-primary" /><h1 className="mt-2 font-bold">Avaliação por foto com IA</h1><p className="text-sm text-muted-foreground">Disponível no plano vitalício de R$ 50.</p><Button className="mt-3" onClick={() => go("planos")}>Ver plano</Button></Card>;
  async function onFile(file?: File) {
    if (!file) return; if (file.size > 5_000_000) return toast.error("Foto maior que 5 MB.");
    setBusy(true);
    const dataUrl = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(file); });
    try { await evaluate({ data: { dataUrl, weight: +weight || undefined } }); toast.success("Avaliação pronta!"); await load(); } catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      <Card>
        <h1 className="font-bold">Nova avaliação</h1>
        <p className="text-sm text-muted-foreground">Foto de corpo inteiro, boa luz, roupa de treino. A foto não fica guardada.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="space-y-1"><Label htmlFor="pw">Peso atual (kg)</Label><Input id="pw" className="w-28" value={weight} onChange={(e) => setWeight(e.target.value.replace(",", "."))} /></div>
          <Button asChild disabled={busy}><label className="cursor-pointer">{busy ? "Avaliando…" : "Enviar foto"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} disabled={busy} /></label></Button>
        </div>
      </Card>
      {hist.map((h) => <Card key={h.id}><p className="mb-2 text-xs text-muted-foreground">{new Date(h.created_at).toLocaleDateString("pt-BR")}{h.weight_kg ? ` · ${h.weight_kg} kg` : ""}</p><div className="whitespace-pre-wrap text-sm">{h.feedback}</div></Card>)}
    </div>
  );
}
