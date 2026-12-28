import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, BookOpen, Brain, ClipboardList, FileText, Loader2, Target, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuestionPlayer, type PlayerQuestion } from "@/components/concursos/question-player";
import { CourseCover } from "@/components/course-cover";
import { concursosCourse, concursosEdital, concursosPlan, concursosSession, concursosTrail, concursosTutor } from "@/lib/education/concursos.functions";

export const Route = createFileRoute("/_authenticated/concursos/$slug")({
  head: () => ({ meta: [
    { title: "Curso de concurso — Nexora" },
    { name: "description", content: "Disciplinas, questões, simulados, desempenho e plano de estudos do seu concurso." },
    { property: "og:title", content: "Curso de concurso — Nexora" },
    { property: "og:description", content: "Estude, pratique, revise e simule com base no seu desempenho real." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: CoursePage,
});

type Session = { questions: PlayerQuestion[]; simulationId: string | null; title: string };
const LEVEL: Record<string, string> = { forte: "Forte", medio: "Mediano", dificuldade: "Dificuldade", insuficiente: "Poucos dados" };

function CoursePage() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const courseFn = useServerFn(concursosCourse), sessionFn = useServerFn(concursosSession), trailFn = useServerFn(concursosTrail);
  const q = useQuery({ queryKey: ["concursos", "course", slug], queryFn: () => courseFn({ data: { slug } }) });
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dur, setDur] = useState<30 | 60 | 120 | 180>(30);
  const [subject, setSubject] = useState<string | null>(null);

  const start = async (key: string, title: string, p: { mode: "practice" | "errors" | "review" | "simulado" | "paper"; subject?: string | null; topic?: string | null; count: number; difficulty?: number | null; paperId?: string | null }) => {
    setBusy(key);
    try { const r: any = await sessionFn({ data: { courseSlug: slug, ...p } }); setSession({ ...r, title }); window.scrollTo({ top: 0 }); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };

  if (q.isLoading) return <div className="mx-auto max-w-5xl space-y-4 p-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40 w-full" /></div>;
  if (q.error || !q.data) return <div className="p-6 text-center" role="alert">Não foi possível abrir o curso. <Button variant="link" onClick={() => q.refetch()}>Tentar novamente</Button></div>;
  const d: any = q.data;
  const exit = () => { setSession(null); qc.invalidateQueries({ queryKey: ["concursos"] }); };

  if (session) return <div className="nx-suite mx-auto max-w-3xl p-3 pb-24 sm:p-6"><QuestionPlayer {...session} courseSlug={slug} onExit={exit} /></div>;

  const sub = subject ? d.subjects.find((s: any) => s.slug === subject) : null;
  return <div className="nx-suite mx-auto max-w-6xl space-y-6 p-3 pb-24 sm:p-6">
    <Link to="/aulas" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Central de Estudos</Link>
    <header className="nx-suite-course overflow-hidden rounded-lg border bg-card"><CourseCover name={d.course.title} coverUrl={d.course.cover_url} eager /><div className="grid gap-5 p-5 md:grid-cols-[1fr_280px]">
      <div className="space-y-2"><Badge variant="secondary">{d.course.cargo}</Badge><h1 className="text-3xl font-semibold tracking-tight">{d.course.title}</h1><p className="text-sm text-muted-foreground">{d.course.description}</p></div>
      <div className="space-y-3"><div className="flex justify-between text-sm"><span>Progresso geral</span><strong>{d.progress}%</strong></div><Progress value={d.progress} />
        <p className="text-xs text-muted-foreground">{d.stats.total} questões · acerto {d.stats.accuracy ?? "—"}{d.stats.accuracy != null && "%"}</p>
        {!d.journeyId && <div className="mb-2 grid grid-cols-4 gap-1" role="group" aria-label="Duração do curso">{[30, 60, 120, 180].map((n) => <Button key={n} type="button" size="sm" variant={dur === n ? "default" : "outline"} onClick={() => setDur(n as 30 | 60 | 120 | 180)}>{n} dias</Button>)}</div>}
        <Button className="w-full" disabled={busy === "trail"} onClick={async () => { setBusy("trail"); try { const r = await trailFn({ data: { slug, days: dur } }); navigate({ to: "/estudos/$id", params: { id: r.journeyId }, search: {} }); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); } }}>{busy === "trail" ? <Loader2 className="h-4 w-4 animate-spin" /> : d.journeyId ? "Continuar aulas" : "Iniciar trilha de aulas"}</Button></div></div>
    </header>

    <Tabs defaultValue="disciplinas">
      <TabsList className="nx-suite-toolbar flex h-auto w-full flex-wrap justify-start gap-1">
        {[["disciplinas", "Disciplinas"], ["questoes", "Questões"], ["simulados", "Simulados"], ["desempenho", "Desempenho"], ["plano", "Plano"], ["edital", "Edital"], ["professor", "Professor"]].map(([v, l]) => <TabsTrigger key={v} value={v}>{l}</TabsTrigger>)}
      </TabsList>

      <TabsContent value="disciplinas" className="mt-4">
        {!sub ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{d.subjects.map((s: any) => <button key={s.slug} onClick={() => setSubject(s.slug)} className="rounded-xl border bg-card p-4 text-left transition hover:border-primary">
          <div className="flex items-center justify-between"><h3 className="font-semibold">{s.name}</h3>{s.legal && <Badge variant="outline">Legislação</Badge>}</div>
          <p className="mt-1 text-xs text-muted-foreground">{s.modules.length} módulos · {s.modules.reduce((t: number, m: any) => t + m.lessons.length, 0)} aulas</p>
          <Progress className="mt-3" value={s.performance?.accuracy ?? 0} /><p className="mt-1 text-xs">{s.performance ? `${s.performance.accuracy}% · ${LEVEL[s.performance.level]}` : "Ainda não iniciada"}</p>
        </button>)}</div> :
          <div className="space-y-4">
            <Button variant="ghost" size="sm" onClick={() => setSubject(null)}><ArrowLeft className="h-4 w-4" />Disciplinas</Button>
            <h2 className="text-2xl font-semibold">{sub.name}</h2>
            <p className="text-sm text-muted-foreground">Cada aula segue: introdução, conceito, aprofundamento, exemplos, como cai em concurso, pontos de atenção, resumo, questões relacionadas e fixação.</p>
            {sub.modules.map((m: any, mi: number) => <section key={m.title} className="rounded-xl border bg-card">
              <p className="border-b p-4 text-sm font-semibold">Módulo {String(mi + 1).padStart(2, "0")} · {m.title}</p>
              <ul className="divide-y">{m.lessons.map((l: string, li: number) => { const t = sub.topics.find((x: any) => x.topic === l); return <li key={l} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-xs text-muted-foreground">Aula {String(li + 1).padStart(2, "0")}</p><p className="font-medium">{l}</p>{t && <p className="text-xs text-muted-foreground">{t.accuracy}% em {t.total} questões · {LEVEL[t.level]}{t.reviewDue && " · revisão pendente"}</p>}</div>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => start(`t-${l}`, `${sub.name} · ${l}`, { mode: "practice", subject: sub.slug, topic: l, count: 10 })}>{busy === `t-${l}` ? <Loader2 className="h-4 w-4 animate-spin" /> : "Questões"}</Button>
              </li>; })}</ul>
            </section>)}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!!busy} onClick={() => start("fix", `${sub.name} · fixação`, { mode: "practice", subject: sub.slug, count: 10 })}>Fixação</Button>
              <Button variant="outline" disabled={!!busy} onClick={() => start("rev", `${sub.name} · revisão`, { mode: "review", subject: sub.slug, count: 10 })}>Revisão</Button>
              <Button variant="outline" disabled={!!busy} onClick={() => start("mini", `${sub.name} · mini-simulado`, { mode: "simulado", subject: sub.slug, count: 5 })}>Mini-simulado</Button>
            </div>
          </div>}
      </TabsContent>

      <TabsContent value="questoes" className="mt-4 space-y-4">
        {d.errors.length > 0 && <section className="rounded-xl border bg-card p-5"><h3 className="flex items-center gap-2 font-semibold"><Target className="h-4 w-4 text-primary" />Treinar meus erros</h3>
          <p className="mt-1 text-sm text-muted-foreground">Você apresentou dificuldade recentemente em: {d.errors.map((e: any) => e.topic).join(", ")}.</p>
          {d.errors.some((e: any) => e.needsReviewFirst) && <p className="mt-1 text-xs text-muted-foreground">Recomendamos revisar a aula de {d.errors.find((e: any) => e.needsReviewFirst).topic} antes do treino.</p>}
          <Button className="mt-3" disabled={!!busy} onClick={() => start("err", "Treinar meus erros", { mode: "errors", count: 10 })}>Treinar meus erros</Button></section>}
        <PracticeForm subjects={d.subjects} busy={!!busy} onStart={(p) => start("custom", "Prática", { mode: "practice", ...p })} />
        <p className="text-xs text-muted-foreground">Cada questão mostra sua origem: <strong>real</strong> só com banca, concurso, ano, cargo e fonte verificáveis; <strong>adaptada</strong> com a origem indicada; <strong>gerada pela Nexora</strong> para treino.</p>
      </TabsContent>

      <TabsContent value="simulados" className="mt-4 space-y-4">
        <section className="rounded-xl border bg-card p-5"><h3 className="flex items-center gap-2 font-semibold"><Timer className="h-4 w-4 text-primary" />Simulado personalizado</h3>
          <PracticeForm subjects={d.subjects} busy={!!busy} submitLabel="Iniciar simulado" onStart={(p) => start("sim", "Simulado", { mode: "simulado", ...p })} bare /></section>
        <section className="rounded-xl border bg-card p-5"><h3 className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4 text-primary" />Prova anterior</h3>
          {d.papers.length ? <ul className="mt-3 divide-y">{d.papers.map((p: any) => <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{p.banca} · {p.concurso} · {p.ano}{p.duration_min && ` · ${p.duration_min} min`}</span><Button size="sm" onClick={() => start(p.id, p.title, { mode: "paper", paperId: p.id, count: 120 })}>Modo prova real</Button></li>)}</ul>
            : <p className="mt-2 text-sm text-muted-foreground">Nenhuma prova anterior com origem validada disponível para este cargo ainda. Provas só entram aqui após verificação da fonte oficial.</p>}</section>
      </TabsContent>

      <TabsContent value="desempenho" className="mt-4"><Performance d={d} /></TabsContent>
      <TabsContent value="plano" className="mt-4"><PlanForm slug={slug} plan={d.plan} /></TabsContent>
      <TabsContent value="edital" className="mt-4"><Edital subjects={d.subjects} /></TabsContent>
      <TabsContent value="professor" className="mt-4"><Tutor slug={slug} /></TabsContent>
    </Tabs>
  </div>;
}

function PracticeForm({ subjects, onStart, busy, submitLabel = "Começar", bare }: { subjects: any[]; onStart: (p: { subject: string | null; count: number; difficulty: number | null }) => void; busy: boolean; submitLabel?: string; bare?: boolean }) {
  const [s, setS] = useState(""); const [n, setN] = useState("10"); const [df, setDf] = useState("");
  const sel = "h-9 rounded-md border bg-background px-3 text-sm";
  return <form className={`${bare ? "mt-3" : "rounded-xl border bg-card p-5"} flex flex-col gap-2 sm:flex-row sm:items-end`} onSubmit={(e) => { e.preventDefault(); onStart({ subject: s || null, count: Number(n), difficulty: df ? Number(df) : null }); }}>
    {!bare && <h3 className="flex items-center gap-2 font-semibold sm:mr-auto"><ClipboardList className="h-4 w-4 text-primary" />Banco de questões</h3>}
    <select aria-label="Disciplina" className={sel} value={s} onChange={(e) => setS(e.target.value)}><option value="">Todas as disciplinas</option>{subjects.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select>
    <select aria-label="Quantidade" className={sel} value={n} onChange={(e) => setN(e.target.value)}>{[5, 10, 20, 30, 50].map((v) => <option key={v} value={v}>{v} questões</option>)}</select>
    <select aria-label="Dificuldade" className={sel} value={df} onChange={(e) => setDf(e.target.value)}><option value="">Qualquer dificuldade</option><option value="1">Fácil</option><option value="2">Média</option><option value="3">Difícil</option></select>
    <Button type="submit" disabled={busy}>{submitLabel}</Button>
  </form>;
}

function Performance({ d }: { d: any }) {
  if (!d.stats.total) return <p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">Seu desempenho aparece aqui assim que você responder as primeiras questões.</p>;
  const nameOf = (s: string) => d.subjects.find((x: any) => x.slug === s)?.name ?? s;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Respondidas", d.stats.total], ["Acertos", d.stats.correct], ["Erros", d.stats.wrong], ["Tempo médio", `${d.stats.avgSeconds}s`]].map(([l, v]) => <div key={l} className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-semibold">{v}</p></div>)}</div>
    <section className="rounded-xl border bg-card p-5"><h3 className="font-semibold">Por disciplina</h3><ul className="mt-3 space-y-3">{d.stats.subjects.map((s: any) => <li key={s.key}><div className="flex justify-between text-sm"><span>{nameOf(s.key)}</span><strong>{s.accuracy}%</strong></div><Progress value={s.accuracy} className="mt-1" /></li>)}</ul></section>
    <section className="rounded-xl border bg-card p-5"><h3 className="font-semibold">Domínio por assunto</h3><ul className="mt-3 divide-y text-sm">{d.stats.topics.map((t: any) => <li key={t.key} className="flex justify-between gap-2 py-2"><span>{t.topic} <span className="text-xs text-muted-foreground">· {nameOf(t.subject)}</span></span><span>{t.accuracy}% <Badge variant={t.level === "forte" ? "default" : "secondary"} className="ml-1">{LEVEL[t.level]}</Badge>{t.reviewDue && t.level !== "forte" && <Badge variant="outline" className="ml-1">Revisar</Badge>}</span></li>)}</ul></section>
    <section className="rounded-xl border bg-card p-5"><h3 className="font-semibold">Por dificuldade</h3><div className="mt-2 flex gap-4 text-sm">{d.stats.difficulties.map((x: any) => <span key={x.key}>{["", "Fácil", "Média", "Difícil"][Number(x.key)]}: <strong>{x.accuracy}%</strong></span>)}</div></section>
  </div>;
}

function PlanForm({ slug, plan: initial }: { slug: string; plan: any }) {
  const fn = useServerFn(concursosPlan);
  const [plan, setPlan] = useState<any>(initial);
  const [h, setH] = useState(String(initial?.input?.hoursPerDay ?? 2)); const [date, setDate] = useState(initial?.input?.examDate ?? "");
  const [days, setDays] = useState<number[]>(initial?.input?.days ?? [1, 2, 3, 4, 5]); const [busy, setBusy] = useState(false);
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return <div className="space-y-4">
    <form className="space-y-3 rounded-xl border bg-card p-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { setPlan(await fn({ data: { courseSlug: slug, hoursPerDay: Number(h), days, examDate: date || null } })); toast.success("Plano atualizado com seu desempenho atual."); } catch (er) { toast.error((er as Error).message); } finally { setBusy(false); } }}>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Horas por dia<Input type="number" min={0.5} max={12} step={0.5} value={h} onChange={(e) => setH(e.target.value)} className="mt-1" /></label><label className="text-sm">Data da prova (se souber)<Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1" /></label></div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Dias disponíveis">{names.map((n, i) => <Button key={n} type="button" size="sm" variant={days.includes(i) ? "default" : "outline"} onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{n}</Button>)}</div>
      <Button type="submit" disabled={busy || !days.length}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : plan ? "Recalcular plano" : "Montar plano"}</Button>
    </form>
    {plan && <section className="space-y-3 rounded-xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">{plan.weeklyMinutes} min por semana{plan.daysLeft != null && ` · ${plan.daysLeft} dias até a prova`}. Disciplinas com mais erros recebem mais tempo.</p>
      <ul className="divide-y text-sm">{plan.allocation.map((a: any) => <li key={a.slug} className="flex justify-between py-2"><span>{a.name}</span><span>{a.minutesPerWeek} min/sem · <Badge variant={a.priority === "alta" ? "default" : "secondary"}>{a.priority}</Badge></span></li>)}</ul>
      <div className="grid gap-2 sm:grid-cols-3">{plan.week.map((w: any) => <div key={w.day} className="rounded-lg border p-3 text-sm"><p className="font-semibold">{w.day}</p>{w.blocks.map((b: string, i: number) => <p key={i} className="text-muted-foreground">{b}</p>)}</div>)}</div>
    </section>}
  </div>;
}

function Edital({ subjects }: { subjects: any[] }) {
  const fn = useServerFn(concursosEdital);
  const [text, setText] = useState(""); const [r, setR] = useState<any>(null); const [busy, setBusy] = useState(false);
  return <div className="space-y-4">
    <form className="space-y-3 rounded-xl border bg-card p-5" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { setR(await fn({ data: { text } })); } catch (er) { toast.error((er as Error).message); } finally { setBusy(false); } }}>
      <h3 className="flex items-center gap-2 font-semibold"><BookOpen className="h-4 w-4 text-primary" />Estude pelo edital</h3>
      <p className="text-sm text-muted-foreground">Cole o conteúdo programático do edital. A Nexora separa disciplinas e assuntos e liga cada parte às trilhas do curso.</p>
      <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"LÍNGUA PORTUGUESA: Interpretação de texto; Concordância; Crase.\nINFORMÁTICA: Segurança da informação; Internet."} />
      <Button type="submit" disabled={busy || text.trim().length < 20}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Analisar edital"}</Button>
    </form>
    {r && <section className="space-y-3">{r.parts.length === 0 && <p className="text-sm text-muted-foreground">Não identifiquei disciplinas. Use o formato "DISCIPLINA: assunto; assunto".</p>}
      {r.parts.map((p: any, i: number) => <div key={i} className="rounded-xl border bg-card p-4"><div className="flex items-center justify-between gap-2"><p className="font-semibold">{p.heading}</p><Badge variant={p.subject ? "default" : "outline"}>{p.subject ? `Trilha: ${subjects.find((s) => s.slug === p.subject)?.name ?? p.subject}` : "Sem trilha correspondente"}</Badge></div><ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">{p.topics.map((t: string) => <li key={t}>{t}</li>)}</ul></div>)}</section>}
  </div>;
}

function Tutor({ slug }: { slug: string }) {
  const fn = useServerFn(concursosTutor);
  const [log, setLog] = useState<{ q: string; a: string }[]>([]); const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const ask = async (label: string, action: "analisar" | "estudar" | "plano" | "perguntar", question?: string) => { setBusy(true); try { const r = await fn({ data: { courseSlug: slug, action, question: question ?? null } }); setLog((l) => [...l, { q: label, a: r.text }]); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  return <section className="space-y-4 rounded-xl border bg-card p-5">
    <h3 className="flex items-center gap-2 font-semibold"><Brain className="h-4 w-4 text-primary" />Professor Nexora</h3>
    <p className="text-sm text-muted-foreground">Pergunte qualquer assunto do curso: as respostas usam as questões reais, adaptadas, aulas e leis do banco, além do seu histórico. O <Link to="/assistente" className="text-primary underline">Assistente</Link> também consulta esse banco.</p>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const q = text.trim(); if (q.length < 3) return; setText(""); ask(q, "perguntar", q); }}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Ex.: o que é flagrante preparado?" aria-label="Pergunta ao Professor" className="flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
      <Button type="submit" size="sm" disabled={busy || text.trim().length < 3}>Perguntar</Button>
    </form>
    <div className="flex flex-wrap gap-2">{([["Analise meus erros", "analisar"], ["Quais assuntos preciso estudar?", "estudar"], ["Como está meu plano?", "plano"]] as const).map(([l, a]) => <Button key={a} variant="outline" size="sm" disabled={busy} onClick={() => ask(l, a)}>{l}</Button>)}</div>
    <div className="space-y-3">{log.map((m, i) => <div key={i} className="space-y-1 text-sm"><p className="font-medium">{m.q}</p><p className="whitespace-pre-line rounded-lg bg-muted/50 p-3">{m.a}</p></div>)}</div>
  </section>;
}
