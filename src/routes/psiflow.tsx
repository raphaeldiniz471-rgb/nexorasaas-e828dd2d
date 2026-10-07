import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { LayoutDashboard, Users, CalendarDays, FileText, LogOut, Plus, ChevronLeft, ChevronRight, Brain, Lock } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Patient = Database["public"]["Tables"]["pf_patients"]["Row"];
type Appt = Database["public"]["Tables"]["pf_appointments"]["Row"];
type Rec = Database["public"]["Tables"]["pf_records"]["Row"];

export const Route = createFileRoute("/psiflow")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "PsiFlow — o sistema operacional da sua clínica" },
      { name: "description", content: "Pacientes, agenda, prontuário eletrônico e financeiro para psicólogos em um só lugar, com proteção de dados." },
      { property: "og:title", content: "PsiFlow" },
      { property: "og:description", content: "A plataforma completa para psicólogos gerenciarem clínica, pacientes e atendimentos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const STATUS: Record<string, [string, string]> = {
  confirmada: ["Confirmada", "bg-emerald-500"], aguardando: ["Aguardando", "bg-amber-400"],
  realizada: ["Realizada", "bg-blue-500"], cancelada: ["Cancelada", "bg-red-500"], falta: ["Falta", "bg-zinc-800"],
};
const log = (action: string, target?: string) => { void supabase.from("pf_access_logs").insert({ action, target }); };

function Auth() {
  const [up, setUp] = useState(false);
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = up ? await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${location.origin}/psiflow` } }) : await supabase.auth.signInWithPassword({ email, password: pw });
    setBusy(false);
    if (error) toast.error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  }
  return (
    <div className="pf flex min-h-screen items-center justify-center p-5">
      <form onSubmit={go} className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-7 shadow-sm">
        <div className="text-center"><Brain className="mx-auto mb-2 h-8 w-8 text-primary" /><h1 className="text-xl font-semibold tracking-tight">PsiFlow</h1><p className="text-sm text-muted-foreground">O sistema operacional da sua clínica</p></div>
        <div className="space-y-2"><Label htmlFor="e">E-mail</Label><Input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="p">Senha</Label><Input id="p" type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Button className="w-full" disabled={busy}>{up ? "Criar conta" : "Entrar"}</Button>
        <button type="button" className="w-full text-sm text-primary" onClick={() => setUp(!up)}>{up ? "Já tenho conta" : "Criar conta"}</button>
      </form>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <div className="pf min-h-screen" />;
  if (!session) return <Auth />;
  return <Shell email={session.user.email ?? ""} />;
}

type Tab = "dash" | "pac" | "agenda" | "pront";
function Shell({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>("dash");
  const [pts, setPts] = useState<Patient[]>([]); const [aps, setAps] = useState<Appt[]>([]); const [recs, setRecs] = useState<Rec[]>([]);
  const [openPatient, setOpenPatient] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const [p, a, r] = await Promise.all([
      supabase.from("pf_patients").select("*").order("name"),
      supabase.from("pf_appointments").select("*").order("starts_at"),
      supabase.from("pf_records").select("*").order("updated_at", { ascending: false }),
    ]);
    setPts(p.data ?? []); setAps(a.data ?? []); setRecs(r.data ?? []);
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  const nav: [Tab, string, typeof Users][] = [["dash", "Dashboard", LayoutDashboard], ["pac", "Pacientes", Users], ["agenda", "Agenda", CalendarDays], ["pront", "Prontuários", FileText]];
  const go = (t: Tab) => { setTab(t); setOpenPatient(null); };
  return (
    <div className="pf flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card p-4 md:flex">
        <div className="mb-8 flex items-center gap-2 px-2"><Brain className="h-5 w-5 text-primary" /><span className="font-semibold tracking-tight">PsiFlow</span></div>
        <nav className="space-y-1">{nav.map(([k, t, I]) => <button key={k} onClick={() => go(k)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${tab === k ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}><I className="h-4 w-4" />{t}</button>)}</nav>
        <div className="mt-auto space-y-2 border-t pt-4 text-xs text-muted-foreground"><p className="truncate px-2">{email}</p><button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 px-2 hover:text-foreground"><LogOut className="h-3.5 w-3.5" />Sair</button></div>
      </aside>
      <main className="flex-1 overflow-x-hidden p-4 pb-24 md:p-8">
        {openPatient ? <PatientView id={openPatient} pts={pts} aps={aps} recs={recs} back={() => setOpenPatient(null)} reload={reload} /> :
          tab === "dash" ? <Dashboard pts={pts} aps={aps} recs={recs} go={go} /> :
          tab === "pac" ? <Patients pts={pts} reload={reload} open={setOpenPatient} /> :
          tab === "agenda" ? <Agenda pts={pts} aps={aps} reload={reload} /> :
          <Records pts={pts} recs={recs} reload={reload} />}
      </main>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t bg-card md:hidden">{nav.map(([k, t, I]) => <button key={k} onClick={() => go(k)} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${tab === k ? "text-primary" : "text-muted-foreground"}`}><I className="h-5 w-5" />{t}</button>)}</nav>
    </div>
  );
}

const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`rounded-xl border bg-card p-5 ${className}`}>{children}</div>;
const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => <Card><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</Card>;
const H = ({ t, s, children }: { t: string; s?: string; children?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">{t}</h1>{s && <p className="text-sm text-muted-foreground">{s}</p>}</div>{children}</div>;

function Dashboard({ pts, aps, recs, go }: { pts: Patient[]; aps: Appt[]; recs: Rec[]; go: (t: Tab) => void }) {
  const now = new Date(); const m = now.getMonth(), y = now.getFullYear();
  const inMonth = (d: string) => { const x = new Date(d); return x.getMonth() === m && x.getFullYear() === y; };
  const done = aps.filter((a) => a.status === "realizada");
  const fat = done.filter((a) => a.paid && inMonth(a.starts_at)).reduce((s, a) => s + +a.price, 0);
  const pend = done.filter((a) => !a.paid).reduce((s, a) => s + +a.price, 0);
  const closed = aps.filter((a) => ["realizada", "falta"].includes(a.status));
  const taxa = closed.length ? Math.round((done.length / closed.length) * 100) : 0;
  const novos = pts.filter((p) => inMonth(p.created_at)).length;
  const prox = aps.filter((a) => new Date(a.starts_at) >= now && a.status !== "cancelada").slice(0, 5);
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(y, m - 5 + i, 1); return { l: d.toLocaleDateString("pt-BR", { month: "short" }), v: done.filter((a) => a.paid && new Date(a.starts_at).getMonth() === d.getMonth() && new Date(a.starts_at).getFullYear() === d.getFullYear()).reduce((s, a) => s + +a.price, 0) }; });
  const max = Math.max(1, ...months.map((x) => x.v));
  const name = (id: string) => pts.find((p) => p.id === id)?.name ?? "—";
  return (
    <>
      <H t="Visão geral" s={now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}>
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => go("pac")}><Plus className="h-4 w-4" />Paciente</Button><Button size="sm" variant="outline" onClick={() => go("agenda")}><Plus className="h-4 w-4" />Consulta</Button><Button size="sm" onClick={() => go("pront")}><Plus className="h-4 w-4" />Prontuário</Button></div>
      </H>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pacientes ativos" value={String(pts.filter((p) => p.active).length)} hint={`${novos} novos este mês`} />
        <Stat label="Faturamento do mês" value={brl(fat)} />
        <Stat label="Valores pendentes" value={brl(pend)} />
        <Stat label="Taxa de comparecimento" value={closed.length ? `${taxa}%` : "—"} hint={`${done.length} sessões realizadas`} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><p className="mb-4 text-sm font-medium">Evolução do faturamento</p>
          <div className="flex h-40 items-end gap-3">{months.map((x) => <div key={x.l} className="flex flex-1 flex-col items-center gap-2"><div className="w-full rounded-md bg-primary/85 transition-all" style={{ height: `${(x.v / max) * 100}%`, minHeight: 2 }} title={brl(x.v)} /><span className="text-xs capitalize text-muted-foreground">{x.l}</span></div>)}</div>
        </Card>
        <Card><p className="mb-3 text-sm font-medium">Próximas consultas</p>
          {prox.length ? <ul className="space-y-3">{prox.map((a) => <li key={a.id} className="flex items-center gap-3 text-sm"><span className={`h-2 w-2 rounded-full ${STATUS[a.status]?.[1]}`} /><span className="flex-1 truncate">{name(a.patient_id)}</span><span className="text-xs text-muted-foreground">{new Date(a.starts_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhuma consulta agendada.</p>}
        </Card>
      </div>
      <Card className="mt-4"><p className="mb-3 text-sm font-medium">Prontuários atualizados recentemente</p>
        {recs.length ? <ul className="divide-y">{recs.slice(0, 5).map((r) => <li key={r.id} className="flex justify-between py-2 text-sm"><span>{name(r.patient_id)} — {r.theme || "Sessão"}</span><span className="text-xs text-muted-foreground">{new Date(r.updated_at).toLocaleDateString("pt-BR")}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum registro ainda.</p>}
      </Card>
    </>
  );
}

const emptyP = { name: "", birth_date: "", cpf: "", email: "", phone: "", whatsapp: "", address: "", emergency_contact: "", admin_notes: "", start_date: "", session_price: "" };
function PatientForm({ initial, onSaved }: { initial?: Patient; onSaved: () => void }) {
  const [f, setF] = useState(() => initial ? Object.fromEntries(Object.keys(emptyP).map((k) => [k, String((initial as Record<string, unknown>)[k] ?? "")])) as typeof emptyP : emptyP);
  const s = (k: keyof typeof emptyP) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.cpf && f.cpf.replace(/\D/g, "").length !== 11) return toast.error("CPF deve ter 11 dígitos.");
    const row = { ...f, birth_date: f.birth_date || null, start_date: f.start_date || null, session_price: +f.session_price.replace(",", ".") || 0 };
    const { error } = initial ? await supabase.from("pf_patients").update(row).eq("id", initial.id) : await supabase.from("pf_patients").insert(row);
    if (error) return toast.error("Não foi possível salvar.");
    toast.success("Paciente salvo."); onSaved();
  }
  const F = ({ k, l, t = "text" }: { k: keyof typeof emptyP; l: string; t?: string }) => <div className="space-y-1.5"><Label htmlFor={k}>{l}</Label><Input id={k} type={t} value={f[k]} onChange={s(k)} required={k === "name"} /></div>;
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      {F({ k: "name", l: "Nome completo" })}{F({ k: "birth_date", l: "Data de nascimento", t: "date" })}{F({ k: "cpf", l: "CPF" })}{F({ k: "email", l: "E-mail", t: "email" })}
      {F({ k: "phone", l: "Telefone" })}{F({ k: "whatsapp", l: "WhatsApp" })}{F({ k: "address", l: "Endereço" })}{F({ k: "emergency_contact", l: "Contato de emergência" })}
      {F({ k: "start_date", l: "Início do acompanhamento", t: "date" })}{F({ k: "session_price", l: "Valor da sessão (R$)" })}
      <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="adm">Informações administrativas</Label><Textarea id="adm" value={f.admin_notes} onChange={s("admin_notes")} /></div>
      <Button className="sm:col-span-2">Salvar paciente</Button>
    </form>
  );
}

function Patients({ pts, reload, open }: { pts: Patient[]; reload: () => void; open: (id: string) => void }) {
  const [adding, setAdding] = useState(false); const [q, setQ] = useState("");
  const list = pts.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <H t="Pacientes" s={`${pts.length} cadastrados`}><Button size="sm" onClick={() => setAdding(!adding)}><Plus className="h-4 w-4" />Novo paciente</Button></H>
      {adding && <Card className="mb-4"><PatientForm onSaved={() => { setAdding(false); reload(); }} /></Card>}
      <Input placeholder="Buscar paciente..." value={q} onChange={(e) => setQ(e.target.value)} className="mb-3 max-w-sm" />
      <Card className="p-0">{list.length ? <ul className="divide-y">{list.map((p) => <li key={p.id}><button onClick={() => { open(p.id); log("abrir_paciente", p.id); }} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground">{p.name[0]?.toUpperCase()}</span><span className="flex-1"><span className="block text-sm font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{p.whatsapp || p.phone || p.email || "Sem contato"}</span></span>{!p.active && <span className="text-xs text-muted-foreground">Inativo</span>}</button></li>)}</ul> : <p className="p-5 text-sm text-muted-foreground">Nenhum paciente encontrado.</p>}</Card>
    </>
  );
}

function PatientView({ id, pts, aps, recs, back, reload }: { id: string; pts: Patient[]; aps: Appt[]; recs: Rec[]; back: () => void; reload: () => void }) {
  const p = pts.find((x) => x.id === id); const [sub, setSub] = useState<"dados" | "sessoes" | "pront" | "fin">("pront");
  if (!p) return null;
  const mine = aps.filter((a) => a.patient_id === id); const myRecs = recs.filter((r) => r.patient_id === id);
  const moods = [...myRecs].reverse().filter((r) => r.mood != null);
  return (
    <>
      <button onClick={back} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="h-4 w-4" />Pacientes</button>
      <H t={p.name} s={`Em acompanhamento desde ${p.start_date ? new Date(p.start_date + "T12:00").toLocaleDateString("pt-BR") : "—"}`}>
        <Button size="sm" variant="outline" onClick={async () => { await supabase.from("pf_patients").update({ active: !p.active }).eq("id", id); reload(); }}>{p.active ? "Marcar inativo" : "Reativar"}</Button>
      </H>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b">{([["pront", "Prontuário"], ["sessoes", "Sessões"], ["fin", "Financeiro"], ["dados", "Cadastro"]] as const).map(([k, t]) => <button key={k} onClick={() => setSub(k)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${sub === k ? "border-primary font-medium" : "border-transparent text-muted-foreground"}`}>{t}</button>)}</div>
      {sub === "dados" && <Card><PatientForm initial={p} onSaved={reload} /></Card>}
      {sub === "pront" && <>
        {moods.length > 1 && <Card className="mb-4"><p className="mb-3 text-sm font-medium">Evolução do humor (0–10)</p><div className="flex h-24 items-end gap-2">{moods.map((r, i) => <div key={r.id} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded bg-primary/80" style={{ height: `${(r.mood ?? 0) * 10}%` }} /><span className="text-[10px] text-muted-foreground">S{i + 1}</span></div>)}</div></Card>}
        <RecordEditor pts={pts} patientId={id} onSaved={reload} />
        <div className="mt-4 space-y-3">{myRecs.map((r, i) => <RecordCard key={r.id} r={r} n={myRecs.length - i} />)}</div>
      </>}
      {sub === "sessoes" && <Card className="p-0">{mine.length ? <ul className="divide-y">{mine.map((a) => <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className={`h-2 w-2 rounded-full ${STATUS[a.status]?.[1]}`} /><span className="flex-1">{new Date(a.starts_at).toLocaleString("pt-BR")}</span><span className="text-muted-foreground">{STATUS[a.status]?.[0]} · {a.modality}</span></li>)}</ul> : <p className="p-5 text-sm text-muted-foreground">Sem sessões.</p>}</Card>}
      {sub === "fin" && <Card className="p-0">{mine.filter((a) => a.status === "realizada").map((a) => <div key={a.id} className="flex items-center justify-between border-b px-5 py-3 text-sm last:border-0"><span>{new Date(a.starts_at).toLocaleDateString("pt-BR")} — {brl(+a.price)}</span><button onClick={async () => { await supabase.from("pf_appointments").update({ paid: !a.paid }).eq("id", a.id); reload(); }} className={`rounded-full px-3 py-1 text-xs ${a.paid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{a.paid ? "Pago" : "Pendente"}</button></div>)}{!mine.some((a) => a.status === "realizada") && <p className="p-5 text-sm text-muted-foreground">Nenhuma sessão realizada.</p>}</Card>}
    </>
  );
}

function RecordCard({ r, n }: { r: Rec; n: number }) {
  const [show, setShow] = useState(false);
  return (
    <Card>
      <div className="mb-2 flex justify-between text-sm"><span className="font-medium">Sessão #{n} — {r.theme || "Sem tema"}</span><span className="text-xs text-muted-foreground">{new Date(r.session_date + "T12:00").toLocaleDateString("pt-BR")} · {r.modality}</span></div>
      {r.observations && <p className="text-sm"><b className="font-medium">Observações:</b> {r.observations}</p>}
      {r.evolution && <p className="text-sm"><b className="font-medium">Evolução:</b> {r.evolution}</p>}
      {r.next_plan && <p className="text-sm"><b className="font-medium">Próxima sessão:</b> {r.next_plan}</p>}
      {r.private_notes && <button onClick={() => { setShow(!show); if (!show) log("ver_nota_privada", r.id); }} className="mt-2 flex items-center gap-1 text-xs text-primary"><Lock className="h-3 w-3" />{show ? r.private_notes : "Mostrar anotações privadas"}</button>}
    </Card>
  );
}

function RecordEditor({ pts, patientId, onSaved }: { pts: Patient[]; patientId?: string; onSaved: () => void }) {
  const key = `pf-draft-${patientId ?? "new"}`;
  const blank = { patient_id: patientId ?? "", session_date: new Date().toISOString().slice(0, 10), modality: "presencial", theme: "", observations: "", evolution: "", next_plan: "", private_notes: "", mood: "" };
  const [f, setF] = useState(blank);
  useEffect(() => { const d = localStorage.getItem(key); if (d) try { setF({ ...blank, ...JSON.parse(d) }); } catch { /* ignore */ } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => localStorage.setItem(key, JSON.stringify(f)), 600); return () => clearTimeout(t); }, [f, key]);
  const s = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.patient_id) return toast.error("Escolha o paciente.");
    const mood = f.mood === "" ? null : Math.max(0, Math.min(10, +f.mood));
    const { error } = await supabase.from("pf_records").insert({ ...f, mood });
    if (error) return toast.error("Não foi possível salvar.");
    localStorage.removeItem(key); setF(blank); toast.success("Registro salvo no prontuário."); onSaved();
  }
  return (
    <Card><form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <p className="text-sm font-medium sm:col-span-2">Nova sessão <span className="text-xs font-normal text-muted-foreground">— rascunho salvo automaticamente</span></p>
      {!patientId && <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="pp">Paciente</Label><select id="pp" value={f.patient_id} onChange={s("patient_id")} className="h-9 w-full rounded-md border bg-background px-3 text-sm"><option value="">Selecione…</option>{pts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
      <div className="space-y-1.5"><Label htmlFor="sd">Data</Label><Input id="sd" type="date" value={f.session_date} onChange={s("session_date")} /></div>
      <div className="space-y-1.5"><Label htmlFor="md">Modalidade</Label><select id="md" value={f.modality} onChange={s("modality")} className="h-9 w-full rounded-md border bg-background px-3 text-sm"><option value="presencial">Presencial</option><option value="online">Online</option></select></div>
      <div className="space-y-1.5"><Label htmlFor="th">Queixa / tema trabalhado</Label><Input id="th" value={f.theme} onChange={s("theme")} /></div>
      <div className="space-y-1.5"><Label htmlFor="mo">Humor (0–10, opcional)</Label><Input id="mo" type="number" min={0} max={10} value={f.mood} onChange={s("mood")} /></div>
      <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="ob">Observações clínicas</Label><Textarea id="ob" value={f.observations} onChange={s("observations")} /></div>
      <div className="space-y-1.5"><Label htmlFor="ev">Evolução</Label><Textarea id="ev" value={f.evolution} onChange={s("evolution")} /></div>
      <div className="space-y-1.5"><Label htmlFor="np">Plano para próxima sessão</Label><Textarea id="np" value={f.next_plan} onChange={s("next_plan")} /></div>
      <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="pv" className="flex items-center gap-1"><Lock className="h-3 w-3" />Anotações privadas</Label><Textarea id="pv" value={f.private_notes} onChange={s("private_notes")} /></div>
      <Button className="sm:col-span-2">Salvar no prontuário</Button>
    </form></Card>
  );
}

function Records({ pts, recs, reload }: { pts: Patient[]; recs: Rec[]; reload: () => void }) {
  const name = (id: string) => pts.find((p) => p.id === id)?.name ?? "—";
  return (
    <>
      <H t="Prontuários" s="Cada alteração fica guardada no histórico e só você tem acesso." />
      {pts.length ? <RecordEditor pts={pts} onSaved={reload} /> : <Card><p className="text-sm text-muted-foreground">Cadastre um paciente primeiro.</p></Card>}
      <div className="mt-4 space-y-3">{recs.map((r) => <div key={r.id}><p className="mb-1 text-xs text-muted-foreground">{name(r.patient_id)}</p><RecordCard r={r} n={recs.filter((x) => x.patient_id === r.patient_id && x.created_at <= r.created_at).length} /></div>)}</div>
    </>
  );
}

function Agenda({ pts, aps, reload }: { pts: Patient[]; aps: Appt[]; reload: () => void }) {
  const [view, setView] = useState<"dia" | "semana" | "mes">("semana");
  const [ref, setRef] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
  const [form, setForm] = useState({ patient_id: "", date: "", time: "09:00", modality: "presencial", repeat: "0", price: "" });
  const days = useMemo(() => {
    const start = new Date(ref);
    if (view === "semana") start.setDate(start.getDate() - start.getDay());
    if (view === "mes") start.setDate(1);
    const n = view === "dia" ? 1 : view === "semana" ? 7 : new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [ref, view]);
  const shift = (dir: number) => { const d = new Date(ref); if (view === "dia") d.setDate(d.getDate() + dir); else if (view === "semana") d.setDate(d.getDate() + 7 * dir); else d.setMonth(d.getMonth() + dir); setRef(d); };
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const name = (id: string) => pts.find((p) => p.id === id)?.name ?? "—";
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.patient_id || !form.date) return toast.error("Escolha paciente e data.");
    const base = new Date(`${form.date}T${form.time}`);
    const pr = +form.price.replace(",", ".") || +(pts.find((p) => p.id === form.patient_id)?.session_price ?? 0);
    const rows = Array.from({ length: 1 + +form.repeat }, (_, i) => { const d = new Date(base); d.setDate(d.getDate() + 7 * i); return { patient_id: form.patient_id, starts_at: d.toISOString(), modality: form.modality, price: pr }; });
    const clash = rows.find((r) => aps.some((a) => a.status !== "cancelada" && Math.abs(new Date(a.starts_at).getTime() - new Date(r.starts_at).getTime()) < 50 * 60000));
    if (clash) return toast.error(`Conflito de horário em ${new Date(clash.starts_at).toLocaleString("pt-BR")}.`);
    const { error } = await supabase.from("pf_appointments").insert(rows);
    if (error) return toast.error("Não foi possível agendar.");
    toast.success(rows.length > 1 ? `${rows.length} consultas agendadas.` : "Consulta agendada."); reload();
  }
  async function setStatus(a: Appt, status: string) { await supabase.from("pf_appointments").update({ status }).eq("id", a.id); reload(); }
  async function reschedule(a: Appt) {
    const v = prompt("Nova data e hora (AAAA-MM-DD HH:MM)", new Date(a.starts_at).toISOString().slice(0, 16).replace("T", " "));
    if (!v) return; const d = new Date(v.replace(" ", "T")); if (isNaN(+d)) return toast.error("Data inválida.");
    await supabase.from("pf_appointments").update({ starts_at: d.toISOString(), status: "aguardando" }).eq("id", a.id); reload();
  }
  const title = view === "mes" ? ref.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : view === "dia" ? ref.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : `${days[0].toLocaleDateString("pt-BR")} – ${days[6].toLocaleDateString("pt-BR")}`;
  return (
    <>
      <H t="Agenda" s={title}>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border p-0.5">{(["dia", "semana", "mes"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`rounded-md px-3 py-1 text-xs capitalize ${view === v ? "bg-accent font-medium" : "text-muted-foreground"}`}>{v === "mes" ? "mês" : v}</button>)}</div>
          <Button size="icon" variant="outline" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></Button><Button size="icon" variant="outline" onClick={() => shift(1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </H>
      <Card className="mb-4"><form onSubmit={create} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <select aria-label="Paciente" value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="h-9 rounded-md border bg-background px-3 text-sm lg:col-span-2"><option value="">Paciente…</option>{pts.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Input aria-label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <Input aria-label="Hora" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
        <select aria-label="Modalidade" value={form.modality} onChange={(e) => setForm({ ...form, modality: e.target.value })} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="presencial">Presencial</option><option value="online">Online</option></select>
        <select aria-label="Repetir" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="0">Não repetir</option><option value="3">Semanal · 4x</option><option value="7">Semanal · 8x</option><option value="11">Semanal · 12x</option></select>
        <Button className="sm:col-span-3 lg:col-span-6"><Plus className="h-4 w-4" />Agendar consulta</Button>
      </form></Card>
      <div className={`grid gap-2 ${view === "dia" ? "" : view === "semana" ? "md:grid-cols-7" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7"}`}>
        {days.map((d) => { const list = aps.filter((a) => same(new Date(a.starts_at), d)); return (
          <div key={d.toISOString()} className={`min-h-24 rounded-xl border bg-card p-2 ${same(d, new Date()) ? "ring-1 ring-primary" : ""}`}>
            <p className="mb-2 text-xs font-medium capitalize text-muted-foreground">{d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric" })}</p>
            <div className="space-y-1.5">{list.map((a) => (
              <div key={a.id} className="rounded-lg border p-2 text-xs">
                <div className="flex items-center gap-1.5"><span className={`h-2 w-2 shrink-0 rounded-full ${STATUS[a.status]?.[1]}`} /><b className="truncate font-medium">{new Date(a.starts_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} {name(a.patient_id)}</b></div>
                <select aria-label="Status" value={a.status} onChange={(e) => setStatus(a, e.target.value)} className="mt-1 w-full rounded border bg-background px-1 py-0.5">{Object.entries(STATUS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
                <button onClick={() => reschedule(a)} className="mt-1 text-primary">Reagendar</button>
              </div>))}</div>
          </div>); })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">{Object.values(STATUS).map(([t, c]) => <span key={t} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${c}`} />{t}</span>)}</div>
    </>
  );
}
