import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronLeft, Circle, Clock, FileText, Flame, GraduationCap, Image, Layers3, Loader2, Lock, PlayCircle, RotateCcw, Sparkles, Target, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { aulasActivity, aulasCentral, aulasCompleteReview, aulasCourseCover, aulasCreatePlan, aulasItemState, aulasOpenLesson, aulasPlanStatus } from "@/lib/education/education.functions";
import { STATE_LABEL, type ActivityState } from "@/lib/education/central";

type Central = Awaited<ReturnType<typeof aulasCentral>>;
type Full = Extract<Central, { empty: false }>;
type Item = Full["today"][number];
const KIND: Record<string, string> = { lesson: "Aula", exercise: "Exercícios", review: "Revisão", simulation: "Simulado" };
const fmtDay = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

/** Tempo real compartilhado: qualquer mudança educacional do usuário invalida a Central e o Dashboard. */
function useEduRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    let ch: ReturnType<typeof supabase.channel> | null = null;
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id; if (!uid) return;
      ch = supabase.channel(`aulas-${uid}-${Math.random().toString(36).slice(2, 7)}`);
      for (const t of ["edu_lessons", "edu_journeys", "edu_plan_items", "edu_reviews", "edu_attempts", "edu_video_progress", "edu_mastery", "edu_answers", "edu_lesson_feedback"]) ch.on("postgres_changes" as never, { event: "*", schema: "public", table: t, filter: `user_id=eq.${uid}` } as never, () => qc.invalidateQueries({ queryKey: ["aulas"] }));
      ch.subscribe();
    });
    return () => { if (ch) supabase.removeChannel(ch); };
  }, [qc]);
}

export function AulasWorkspace() {
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const centralFn = useServerFn(aulasCentral), planFn = useServerFn(aulasCreatePlan), coverFn = useServerFn(aulasCourseCover);
  const q = useQuery({ queryKey: ["aulas", "central", null], queryFn: () => centralFn({ data: { journeyId: null } }) });
  useEduRealtime();

  const run = async (key: string, fn: () => Promise<unknown>) => { setBusy(key); try { await fn(); qc.invalidateQueries({ queryKey: ["aulas"] }); } catch (e) { toast.error((e as Error).message || "Não foi possível concluir. Tente novamente."); } finally { setBusy(null); } };

  if (q.isLoading) return <Shell><LoadingState /></Shell>;
  if (q.error) return <Shell><div role="alert" className="rounded-xl border border-destructive/40 p-6 text-center text-sm">Não conseguimos carregar seus estudos agora.<div className="mt-3"><Button onClick={() => q.refetch()}>Tentar novamente</Button></div></div></Shell>;
  const d = q.data!;
  if (d.empty) return <Shell><EmptyPlan busy={busy === "plan"} onCreate={(msg) => run("plan", async () => { const r: any = await planFn({ data: { message: msg } }); await coverFn({ data: { journeyId: r.journeyId } }).catch(() => null); await navigate({ to: "/estudos/$id", params: { id: r.journeyId }, search: {} }); })} /></Shell>;

  return <Shell>
    <header><p className="text-sm text-muted-foreground">Sua central de aprendizagem</p><h1 className="text-3xl font-semibold">Meus Cursos</h1></header>
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{d.plans.map((course: any) => {
      const open = () => navigate({ to: "/estudos/$id", params: { id: course.id }, search: course.openLessonId ? { lesson: course.openLessonId } : {} });
      return <article key={course.id} className="overflow-hidden rounded-lg border bg-card">
        <div className="relative aspect-[16/9] overflow-hidden bg-muted">{course.coverUrl ? <img src={course.coverUrl} alt={`Capa do curso ${course.goal}`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><GraduationCap className="h-14 w-14 text-primary/40" /></div>}<Badge className="absolute left-3 top-3">{course.area}</Badge></div>
        <div className="space-y-4 p-5"><div><h2 className="text-xl font-semibold">{course.goal}</h2><p className="mt-1 text-sm text-muted-foreground">{course.prep}</p></div><div><div className="flex justify-between text-sm"><span>Progresso</span><strong>{course.progress}% concluído</strong></div><Progress value={course.progress} className="mt-2" /></div><div className="min-h-16"><p className="text-xs font-medium uppercase text-muted-foreground">Próxima aula ou atividade</p><p className="mt-1 font-medium">{course.nextTitle ?? "Curso concluído"}</p>{course.lastPosition && <p className="mt-1 text-xs text-muted-foreground">Última posição: {course.lastPosition}</p>}</div><Button className="w-full" onClick={open}>{course.openLessonId ? "Continuar aula" : "Continuar curso"}<ArrowRight className="h-4 w-4" /></Button></div>
      </article>;
    })}</div>
    <p className="text-center text-xs text-muted-foreground">Converse com o <Link to="/assistente" className="text-primary underline">Assistente</Link> para criar ou ajustar seus cursos.</p>
  </Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl space-y-5 p-3 pb-24 sm:p-6">
      <div className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" aria-hidden /><span className="text-sm font-semibold">Aulas</span></div>
      {children}
    </div>
  );
}
const SectionTitle = ({ id, title }: { id: string; title: string }) => <h2 id={id} className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>;
const Metric = ({ k, v }: { k: string; v: string }) => <div><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>;
const Empty = ({ text }: { text: string }) => <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">{text}</p>;

function StateIcon({ s }: { s: ActivityState }) {
  if (s === "completed") return <Check className="h-4 w-4 text-primary" aria-hidden />;
  if (s === "in_progress" || s === "recommended") return <ArrowRight className="h-4 w-4 text-primary" aria-hidden />;
  if (s === "overdue") return <Clock className="h-4 w-4 text-destructive" aria-hidden />;
  if (s === "needs_reinforcement") return <TriangleAlert className="h-4 w-4 text-destructive" aria-hidden />;
  if (s === "blocked") return <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />;
  return <Circle className="h-4 w-4 text-muted-foreground" aria-hidden />;
}

function ActivityRow({ i, busy, onStart, onDone }: { i: any; busy: boolean; onStart: () => void; onDone: () => void }) {
  const s = i.state as ActivityState, done = s === "completed";
  return (
    <li className={`flex items-center gap-3 px-3 py-3 ${s === "in_progress" || s === "recommended" ? "bg-primary/5 ring-1 ring-inset ring-primary/30" : ""}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border bg-background"><StateIcon s={s} /></span>
      <div className="min-w-0 flex-1">
        <p className={`break-words text-sm font-medium ${done ? "text-muted-foreground" : ""}`}>{i.title}</p>
        <p className="text-xs text-muted-foreground">{[KIND[i.kind] ?? "Atividade", i.discipline, `${i.minutes} min`].filter(Boolean).join(" · ")}</p>
      </div>
      <Badge variant={done ? "secondary" : s === "blocked" ? "outline" : "default"} className="hidden sm:inline-flex">{STATE_LABEL[s]}</Badge>
      {!done && s !== "blocked" && <>
        <Button size="sm" variant={s === "in_progress" ? "default" : "outline"} disabled={busy} onClick={onStart}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : s === "in_progress" ? "Continuar" : "Começar"}</Button>
        <Button size="sm" variant="ghost" onClick={onDone} aria-label={`Marcar ${i.title} como concluída`}><Check className="h-4 w-4" /></Button>
      </>}
    </li>
  );
}

function CourseScheduleRow({ day, date, i, busy, onStart }: { day: number; date: string; i: any; busy: boolean; onStart: () => void }) {
  const s = i.state as ActivityState;
  return <li className={`grid min-h-20 grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 border-b px-3 py-3 last:border-b-0 sm:grid-cols-[64px_minmax(0,1fr)_90px_110px] ${s === "in_progress" || s === "recommended" ? "bg-primary/5 ring-1 ring-inset ring-primary/30" : ""}`}>
    <div className="text-center"><span className="mx-auto grid h-8 w-8 place-items-center rounded-full border bg-background"><StateIcon s={s} /></span><p className="mt-1 text-[10px] text-muted-foreground">Dia {String(day).padStart(2, "0")}</p></div>
    <div className="min-w-0"><p className="font-medium leading-snug">{i.title}</p><p className="mt-1 text-xs text-muted-foreground">{[KIND[i.kind], i.discipline, fmtDay(date)].filter(Boolean).join(" · ")}</p></div>
    <span className="hidden text-xs text-muted-foreground sm:block"><Clock className="mr-1 inline h-3.5 w-3.5" />{i.minutes} min</span>
    {s === "blocked" ? <Badge variant="outline"><Lock className="h-3 w-3" />Bloqueada</Badge> : s === "completed" ? <Badge variant="secondary"><Check className="h-3 w-3" />Concluída</Badge> : <Button size="sm" variant={s === "in_progress" || s === "recommended" ? "default" : "outline"} disabled={busy} onClick={onStart}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : s === "in_progress" ? "Continuar" : "Começar"}<ArrowRight className="h-4 w-4" /></Button>}
  </li>;
}

function MaterialsView({ title, rows, empty, action }: { title: string; rows: any[]; empty: string; action: React.ReactNode }) {
  return <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">{title}</h2>{action}</div>{rows.length ? <ul className="divide-y rounded-lg border">{rows.map((r) => <li key={r.id} className="flex items-center justify-between p-4"><div><p className="font-medium">{r.title ?? title}</p><p className="text-xs text-muted-foreground">{r.status === "EVALUATED" ? `Nota ${Math.round(Number(r.percent ?? 0))}%` : humanState(r.status)}</p></div><Sparkles className="h-4 w-4 text-primary" /></li>)}</ul> : <Empty text={empty} />}</section>;
}
const humanState = (state?: string) => state === "IN_PROGRESS" ? "Em andamento" : state === "EVALUATED" ? "Concluído" : "Disponível";

function Collapsible({ title, children, defaultOpen }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border p-4">
      <summary className="cursor-pointer list-none text-sm font-semibold uppercase tracking-wider text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-center justify-between">{title}<ChevronLeft className="h-4 w-4 -rotate-90 transition-transform group-open:rotate-90" aria-hidden /></span>
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function TopicList({ title, icon, list, empty, onClick, action }: { title: string; icon: React.ReactNode; list: { nodeId: string; title: string; discipline: string; rate: number; answered: number }[]; empty: string; onClick?: (n: string) => void; action?: string }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1 text-sm font-medium">{icon}{title}</p>
      {list.length ? <ul className="space-y-1">{list.map((t) => (
        <li key={t.nodeId} className="flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate">{t.title} <span className="text-xs text-muted-foreground">· {t.discipline} · {t.rate}% em {t.answered}</span></span>
          {onClick && <Button size="sm" variant="ghost" onClick={() => onClick(t.nodeId)}>{action}</Button>}
        </li>))}</ul> : <p className="text-xs text-muted-foreground">{empty}</p>}
    </div>
  );
}

type MatTab = "aulas" | "exercicios" | "simulados" | "revisoes" | "apostilas";
function Materials({ v, onLesson, onNew, busy }: { v: Full; onLesson: (id: string) => void; onNew: (k: "exercise" | "simulation") => void; busy: boolean }) {
  const [t, setT] = useState<MatTab>("aulas");
  const m = v.materials;
  const tabs: [MatTab, string, number][] = [["aulas", "Aulas", m.lessons.length], ["exercicios", "Exercícios", m.exercises.length], ["simulados", "Simulados", m.simulations.length], ["revisoes", "Revisões e resumos", m.reviews.length], ["apostilas", "Apostilas", m.documents.length]];
  const rows = useMemo(() => {
    if (t === "aulas") return m.lessons.map((l: any) => ({ id: l.id, title: l.title, sub: `${l.discipline ? `${l.discipline} · ` : ""}${l.status === "COMPLETED" ? "Concluída" : `${l.progress}%`}`, go: () => onLesson(l.id) }));
    if (t === "exercicios" || t === "simulados") return (t === "exercicios" ? m.exercises : m.simulations).map((a: any) => ({ id: a.id, title: a.title ?? "Atividade", sub: a.status === "EVALUATED" ? `Nota ${Math.round(Number(a.percent ?? 0))}%` : "Em andamento" }));
    if (t === "revisoes") return m.reviews.map((r: any) => ({ id: r.id, title: r.title, sub: `${r.discipline ? `${r.discipline} · ` : ""}${r.status === "done" ? "Concluída" : `Para ${fmtDay(r.due_date)}`}${r.review_count ? ` · ${r.review_count} revisão(ões)` : ""}` }));
    return m.documents.map((d: any) => ({ id: d.id, title: d.title ?? "Documento", sub: new Date(d.created_at).toLocaleDateString("pt-BR"), href: d.id }));
  }, [t, m, onLesson]);
  return (
    <div className="space-y-2">
      <div role="tablist" className="flex gap-1 overflow-x-auto pb-1">{tabs.map(([k, l, n]) => <Button key={k} role="tab" aria-selected={t === k} size="sm" variant={t === k ? "secondary" : "ghost"} className="shrink-0" onClick={() => setT(k)}>{l}{n ? ` (${n})` : ""}</Button>)}</div>
      {(t === "exercicios" || t === "simulados") && <Button size="sm" variant="outline" disabled={busy} onClick={() => onNew(t === "exercicios" ? "exercise" : "simulation")}>{t === "exercicios" ? "Novos exercícios do plano" : "Novo simulado do plano"}</Button>}
      {rows.length ? <ul className="divide-y">{rows.map((r: any) => (
        <li key={r.id} className="flex items-center justify-between gap-2 py-2">
          <div className="min-w-0"><p className="truncate text-sm">{r.title}</p><p className="truncate text-xs text-muted-foreground">{r.sub}</p></div>
          {r.go ? <Button size="sm" variant="ghost" onClick={r.go}><BookOpen className="h-4 w-4" /> Abrir</Button> : r.href ? <Link to="/documentos/$id" params={{ id: r.href }} className="inline-flex items-center gap-1 text-sm text-primary"><FileText className="h-4 w-4" />Abrir</Link> : null}
        </li>))}</ul> : <p className="py-3 text-center text-sm text-muted-foreground">Nenhum material deste tipo neste plano ainda.</p>}
    </div>
  );
}

function EmptyPlan({ onCreate, busy }: { onCreate: (m: string) => void; busy: boolean }) {
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState("30");
  return (
    <section className="space-y-4 rounded-2xl bg-primary/10 p-6 text-center">
      <h2 className="text-xl font-semibold">Seu plano de estudos começa aqui.</h2>
      <p className="text-sm text-muted-foreground">Defina seu objetivo para a Nexora montar seu primeiro plano, com disciplinas, cronograma, aulas e revisões.</p>
      <form className="mx-auto flex max-w-2xl flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (goal.trim().length >= 3) onCreate(`${goal.trim()} em ${days} dias`); }}>
        <label htmlFor="goal" className="sr-only">Seu objetivo</label>
        <Input id="goal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ex.: Direito Administrativo" />
        <select aria-label="Duração do curso" value={days} onChange={(e) => setDays(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="7">7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option><option value="60">60 dias</option><option value="90">90 dias</option></select>
        <Button type="submit" disabled={busy || goal.trim().length < 3}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar plano de estudos"}</Button>
      </form>
      <p className="text-xs text-muted-foreground">Ou peça ao <Link to="/assistente" className="text-primary underline">Assistente</Link>, por exemplo: “quero estudar para o ENEM”.</p>
    </section>
  );
}

function LoadingState() {
  return <div className="space-y-6" aria-busy="true" aria-label="Carregando seus estudos"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-2 w-full" /><Skeleton className="h-28 w-full rounded-2xl" /><Skeleton className="h-40 w-full rounded-xl" /><Skeleton className="h-24 w-full rounded-xl" /></div>;
}

/** Resumo de estudos para o Dashboard — mesma fonte de dados da aba Aulas. */
export function StudySummaryCard() {
  const centralFn = useServerFn(aulasCentral);
  const q = useQuery({ queryKey: ["aulas", "central", null], queryFn: () => centralFn({ data: { journeyId: null } }), staleTime: 15_000 });
  useEduRealtime();
  if (q.isLoading) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (q.error || !q.data) return null;
  const d = q.data;
  return (
    <section aria-label="Estudos" className="rounded-2xl border bg-card/50 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Estudos</p>
          {d.empty ? <p className="mt-1 text-sm">Você ainda não tem um plano de estudos.</p> : <>
            <p className="mt-1 truncate font-semibold">{d.plan.goal} · {d.plan.progress}%</p>
            <p className="text-xs text-muted-foreground">{Math.round(d.minutes)} min estudados · {d.plan.done} atividades concluídas · acerto {d.performance.accuracy ?? "—"}{d.performance.accuracy != null ? "%" : ""} · sequência {d.streak}</p>
            {d.next && <p className="mt-1 truncate text-sm">Agora: <span className="font-medium">{d.next.title}</span></p>}
          </>}
        </div>
        <Button asChild size="sm"><Link to="/aulas">{d.empty ? "Criar plano de estudos" : "Continuar estudando"}</Link></Button>
      </div>
    </section>
  );
}
