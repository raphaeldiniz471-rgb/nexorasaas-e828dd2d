import { humanizeState } from "@/lib/assistant/humanize";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, BrainCircuit, Check, CheckCircle2, Circle, ClipboardCheck, Clock, Dumbbell, FileText, GraduationCap, Loader2, Lock, Map, Menu, Pause, PlayCircle, Presentation, RotateCcw, Star, Target, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  eduActivity, eduAnswer, eduAttempt, eduCompleteLesson, eduDashboard, eduDiagnose, eduLesson, eduOpenLesson, eduRetake, eduSetDomain, eduSubmit, eduWorkbook,
  aulasProgress, aulasSession, aulasVideos, aulasVideoEvent, aulasConvert, aulasLessonFeedback, aulasPrepareNext,
} from "@/lib/education/education.functions";
import { z } from "zod";
import { CourseMaterials, CourseVideos } from "@/components/estudos/course-resources";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { CourseCover } from "@/components/course-cover";

export const Route = createFileRoute("/_authenticated/estudos/$id")({
  head: () => ({
    meta: [
      { title: "Minha jornada de estudos — Nexora" },
      { name: "description", content: "Plano, aulas, domínio por assunto, notas e simulados atualizados em tempo real." },
      { property: "og:title", content: "Minha jornada de estudos — Nexora" },
      { property: "og:description", content: "Professor particular adaptativo da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => z.object({ lesson: z.string().uuid().optional(), attempt: z.string().uuid().optional(), feedback: z.string().optional() }).parse(s),
  component: JourneyPage,
});

type View = { kind: "dash" } | { kind: "attempt"; id: string } | { kind: "lesson"; id: string };
const KIND: Record<string, string> = { diagnostic: "Diagnóstico", practice: "Verificação", exercise: "Exercícios", review: "Revisão", simulation: "Simulado", work: "Trabalho" };

function JourneyPage() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const [view, setView] = useState<View>(search.lesson ? { kind: "lesson", id: search.lesson } : search.attempt ? { kind: "attempt", id: search.attempt } : { kind: "dash" });
  const qc = useQueryClient();
  const dash = useServerFn(eduDashboard);
  const q = useQuery({ queryKey: ["edu", id], queryFn: () => dash({ data: { journeyId: id } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["edu", id] });
  const back = () => { setView({ kind: "dash" }); refresh(); };

  if (q.isLoading) return <div className="p-6"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (q.error || !q.data) return <div className="p-6 text-sm">Não foi possível carregar. <Button variant="link" onClick={() => q.refetch()}>Tentar de novo</Button></div>;
  const d = q.data;

  return (
    <div className={`nx-suite mx-auto space-y-5 p-3 pb-20 sm:p-6 ${view.kind === "attempt" ? "max-w-3xl" : view.kind === "dash" ? "w-full max-w-none" : "max-w-[1500px]"}`}>
      {view.kind !== "dash" && <div className="flex items-center gap-2">
        <Button size="icon" variant="ghost" onClick={back} aria-label="Voltar ao curso"><ArrowLeft className="h-5 w-5" /></Button>
        <h1 className="text-xl font-semibold">{d.journey.goal}</h1>
      </div>}
      {view.kind === "attempt" && <AttemptView attemptId={view.id} onDone={back} />}
      {view.kind === "lesson" && <LessonView lessonId={view.id} onDone={back} onExercise={(a) => setView({ kind: "attempt", id: a })} journeyId={id} />}
      {view.kind === "dash" && <Dashboard d={d} go={setView} />}
    </div>
  );
}

function Dashboard({ d, go }: { d: any; go: (v: View) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [activeArea, setActiveArea] = useState("curso");
  const [courseMenuOpen, setCourseMenuOpen] = useState(false);
  const openLesson = useServerFn(eduOpenLesson);
  const activity = useServerFn(eduActivity);
  const retake = useServerFn(eduRetake);
  const workbook = useServerFn(eduWorkbook);
  const setDomain = useServerFn(eduSetDomain);
  const prepareNext = useServerFn(aulasPrepareNext);
  useEffect(() => { prepareNext({ data: { journeyId: d.journey.id } }).catch(() => null); }, [d.journey.id, prepareNext]);
  const na = d.journey.next_action ?? {};
  const topics = d.nodes.filter((n: any) => n.kind === "topic");
  const m = (id: string) => d.mastery.find((x: any) => x.node_id === id);
  const evaluated = d.attempts.filter((a: any) => a.status === "EVALUATED");
  const answered = evaluated.reduce((s: number, a: any) => s + Number(a.max_score ?? 0), 0);
  const avg = evaluated.length ? evaluated.reduce((s: number, a: any) => s + Number(a.percent ?? 0), 0) / evaluated.length : 0;
  const overall = topics.length ? topics.reduce((s: number, t: any) => s + Number(m(t.id)?.mastery ?? 0), 0) / topics.length : 0;
  const due = d.mastery.filter((x: any) => x.attempts > 0 && x.next_review_at && new Date(x.next_review_at) <= new Date());
  const openAttempt = d.attempts.find((a: any) => a.status === "IN_PROGRESS" && d.assessments.find((s: any) => s.id === a.assessment_id)?.kind !== "practice");
  const openL = d.lessons.find((l: any) => l.status === "LESSON_IN_PROGRESS");

  async function run(key: string, fn: () => Promise<View>) {
    setBusy(key);
    try { go(await fn()); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  const nextLabel: Record<string, string> = { lesson: "Começar aula", review: "Fazer revisão", exercise: "Fazer exercícios", simulation: "Fazer simulado", completed: "Jornada concluída" };
  const doNext = () => run("next", async () => {
    if (openAttempt) return { kind: "attempt", id: openAttempt.id };
    if (openL) return { kind: "lesson", id: openL.id };
    if (na.action === "lesson") return { kind: "lesson", id: (await openLesson({ data: { journeyId: d.journey.id, nodeId: na.node_id } })).lessonId };
    const kind = na.action === "simulation" ? "simulation" : na.action === "review" ? "review" : "exercise";
    return { kind: "attempt", id: (await activity({ data: { journeyId: d.journey.id, kind, nodeId: na.node_id } })).attemptId };
  });

  const nodeById = new globalThis.Map(d.nodes.map((n: any) => [n.id, n]));
  const subjectOf = (nodeId?: string | null) => { let node: any = nodeId ? nodeById.get(nodeId) : null; while (node?.parent_id && node.kind !== "subject") node = nodeById.get(node.parent_id); return node?.title ?? "Conteúdo geral"; };
  const courseAttempts = d.attempts.map((attempt: any) => ({ ...attempt, assessment: d.assessments.find((a: any) => a.id === attempt.assessment_id) })).filter((attempt: any) => attempt.assessment);
  const lessonFor = (nodeId?: string | null) => d.lessons.find((lesson: any) => lesson.node_id === nodeId && lesson.status !== "COMPLETED") ?? d.lessons.find((lesson: any) => lesson.node_id === nodeId);
  // A aba Aulas representa o currículo completo, não apenas o recorte do cronograma.
  // Assim, toda aula do curso continua visível mesmo quando o plano diário é recalculado.
  const courseLessons = topics.map((topic: any) => {
    const scheduled = d.plan.find((item: any) => item.kind === "lesson" && item.node_id === topic.id);
    const persisted = lessonFor(topic.id);
    return {
      id: scheduled?.id ?? `lesson-${topic.id}`,
      node_id: topic.id,
      kind: "lesson",
      title: topic.title,
      minutes: scheduled?.minutes ?? 40,
      status: scheduled?.status,
      state: persisted?.status === "COMPLETED" ? "completed" : scheduled?.state,
    };
  });
  const modules = d.nodes.filter((n: any) => n.kind === "subject").map((subject: any) => ({
    subject,
    items: courseLessons.filter((item: any) => d.nodes.find((node: any) => node.id === item.node_id)?.parent_id === subject.id),
  }));
  const ungroupedLessons = courseLessons.filter((item: any) => !modules.some((module: any) => module.items.some((candidate: any) => candidate.node_id === item.node_id)));
  if (ungroupedLessons.length) modules.push({ subject: { id: "general", title: "Conteúdo geral" }, items: ungroupedLessons });
  const startPlanItem = (item: any) => run(item.id, async () => {
    if (item.kind === "lesson") {
      const existing = lessonFor(item.node_id);
      return { kind: "lesson", id: existing?.id ?? (await openLesson({ data: { journeyId: d.journey.id, nodeId: item.node_id } })).lessonId };
    }
    const kind = item.kind === "simulation" ? "simulation" : item.kind === "review" ? "review" : "exercise";
    return { kind: "attempt", id: (await activity({ data: { journeyId: d.journey.id, kind, nodeId: item.node_id } })).attemptId };
  });
  const stateLabel = (item: any) => item.status === "done" || item.state === "completed" ? "Concluída" : item.state === "blocked" ? "Bloqueada" : lessonFor(item.node_id)?.status === "LESSON_IN_PROGRESS" ? "Em andamento" : "Disponível";

  const navigation = [
    ["curso", "Curso", GraduationCap], ["aulas", "Aulas", BookOpen], ["exercicios", "Exercícios", Dumbbell],
    ["simulados", "Simulados", ClipboardCheck], ["progresso", "Meu Progresso", BarChart3], ["dominio", "Mapa de Domínio", Map], ["assistente", "IA Assistente", BrainCircuit],
  ] as const;
  const activeAreaLabel = navigation.find(([value]) => value === activeArea)?.[1] ?? "Curso";
  const simulations = d.assessments.filter((assessment: any) => assessment.kind === "simulation");
  const simDays: number[] = d.simulation?.days?.length ? d.simulation.days : [10, 20, 30];
  const simulationAttempt = (assessmentId: string) => d.attempts.find((attempt: any) => attempt.assessment_id === assessmentId);

  return (
    <Tabs value={activeArea} onValueChange={(value) => { setActiveArea(value); setCourseMenuOpen(false); }} orientation="vertical" className="min-w-0">
      {courseMenuOpen && <div className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm" aria-hidden="true" onClick={() => setCourseMenuOpen(false)} />}
      <aside aria-label="Menu do curso" aria-hidden={!courseMenuOpen} className={`nx-suite-rail fixed inset-y-0 left-0 z-50 flex w-[min(19rem,88vw)] min-w-0 flex-col overflow-hidden border-r shadow-xl transition-transform duration-200 motion-reduce:transition-none ${courseMenuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b p-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase text-muted-foreground">Ambiente do curso</p>
            <p className="mt-1 truncate font-semibold">{d.journey.goal}</p>
          </div>
          <Button type="button" size="icon" variant="ghost" onClick={() => setCourseMenuOpen(false)} aria-label="Recolher menu do curso"><X className="h-5 w-5" /></Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
          <TabsList aria-label="Áreas deste curso" className="flex h-auto w-full flex-col items-stretch justify-start gap-1 rounded-none bg-transparent p-2">{navigation.map(([value, label, Icon]) => <TabsTrigger key={value} value={value} title={label} aria-label={label} className="h-11 w-full min-w-0 justify-start gap-3 rounded-md border-l-2 border-l-transparent px-3 text-muted-foreground shadow-none data-[state=active]:border-l-primary data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Icon className="h-5 w-5 shrink-0" /><span className="truncate">{label}</span></TabsTrigger>)}</TabsList>
        </div>
        <div className="border-t p-2"><Button asChild variant="ghost" size="sm" className="h-11 w-full justify-start px-3"><Link to="/assistente" title="Voltar ao Assistente" aria-label="Voltar ao Assistente"><ArrowLeft className="h-5 w-5 shrink-0" /><span>Voltar ao Assistente</span></Link></Button></div>
      </aside>
      <div className="w-full min-w-0 space-y-5">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <Button type="button" size="icon" variant="outline" onClick={() => setCourseMenuOpen(true)} aria-label="Abrir menu do curso" aria-expanded={courseMenuOpen}><Menu className="h-5 w-5" /></Button>
        <div className="min-w-0"><nav className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground"><Link to="/aulas" className="shrink-0">Meus Cursos</Link><span>›</span><span className="truncate text-foreground">{d.journey.goal}</span></nav><p className="mt-1 text-xs font-medium text-muted-foreground">{activeAreaLabel}</p></div>
      </div>
      <section className="relative overflow-hidden rounded-lg border bg-card"><CourseCover name={d.journey.goal} coverUrl={d.journey.cover_url ?? d.journey.coverUrl} eager /><div className="relative grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_260px] lg:items-end"><div className="absolute inset-y-0 left-0 w-1 bg-primary" /><div className="min-w-0"><Badge variant="outline">Curso em andamento</Badge><h2 className="mt-3 text-2xl font-semibold sm:text-3xl">{d.journey.goal}</h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Plano adaptativo com aulas, prática, revisões e {simDays.length} marcos de avaliação.</p></div><div><div className="flex justify-between text-sm"><span>Domínio do curso</span><strong>{Math.round(overall)}%</strong></div><Progress value={overall} className="mt-2" /><p className="mt-2 text-xs text-muted-foreground">{d.journey.study_minutes ?? 0} minutos estudados</p></div></div></section>

      <TabsContent value="curso" className="mt-0 space-y-4"><section className="rounded-lg border border-primary/40 bg-primary/5 p-4"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Target className="h-4 w-4" />Próxima atividade</div><p className="mt-2 font-medium">{openAttempt ? "Continuar exercício em andamento" : openL ? "Continuar aula em andamento" : na.title ? `${nextLabel[na.action]}: ${na.title}` : nextLabel[na.action] ?? "Curso concluído"}</p>{na.reason && <p className="text-xs text-muted-foreground">{na.reason}</p>}{na.action !== "completed" && <Button className="mt-3" disabled={!!busy} onClick={doNext}>{busy === "next" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continuar"}</Button>}</section><section className="rounded-lg border bg-card p-4"><h2 className="font-medium">Sequência recomendada</h2><div className="mt-3 divide-y">{d.plan.filter((item: any) => item.status !== "done").slice(0, 8).map((item: any) => <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span>{item.title}</span><span className="shrink-0 text-xs text-muted-foreground">{new Date(item.day + "T12:00").toLocaleDateString("pt-BR")}</span></div>)}{!d.plan.length && <p className="py-4 text-sm text-muted-foreground">O cronograma aparece após o diagnóstico.</p>}</div></section><CourseVideos journeyId={d.journey.id} /><CourseMaterials journeyId={d.journey.id} /></TabsContent>

      <TabsContent value="aulas" className="space-y-5"><div className="flex items-end justify-between gap-4"><div><h2 className="text-xl font-semibold">Todas as aulas</h2><p className="text-sm text-muted-foreground">Conteúdo completo do curso, organizado por módulo.</p></div><Badge variant="outline">{courseLessons.length} aulas</Badge></div>{modules.map((module: any, moduleIndex: number) => <section key={module.subject.id} className="overflow-hidden rounded-lg border bg-card"><header className="flex items-end justify-between gap-3 border-b p-4"><div><p className="text-xs font-medium uppercase text-muted-foreground">Módulo {moduleIndex + 1}</p><h3 className="font-semibold">{module.subject.title}</h3></div><span className="text-xs text-muted-foreground">{module.items.length} aulas</span></header>{module.items.length ? <ol className="divide-y">{module.items.map((item: any, lessonIndex: number) => { const state = stateLabel(item); return <li key={item.id} className="flex items-center gap-3 p-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border">{state === "Concluída" ? <Check className="h-4 w-4 text-primary" /> : state === "Bloqueada" ? <Lock className="h-4 w-4 text-muted-foreground" /> : state === "Em andamento" ? <ArrowRight className="h-4 w-4 text-primary" /> : lessonIndex + 1}</span><div className="min-w-0 flex-1"><p className="font-medium">{item.title}</p><p className="text-xs text-muted-foreground">Aula {lessonIndex + 1} · {state} · {item.minutes} min</p></div>{state !== "Bloqueada" && <Button size="sm" variant={state === "Em andamento" ? "default" : "outline"} disabled={!!busy} onClick={() => startPlanItem(item)}>{busy === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "Em andamento" ? "Continuar" : "Abrir"}</Button>}</li>; })}</ol> : <p className="p-4 text-sm text-muted-foreground">Nenhuma aula neste módulo.</p>}</section>)}</TabsContent>

      <TabsContent value="exercicios" className="mt-0 space-y-4"><div className="flex flex-wrap gap-2"><Button disabled={!!busy} onClick={() => run("exercise", async () => ({ kind: "attempt", id: (await activity({ data: { journeyId: d.journey.id, kind: "exercise", nodeId: na.node_id } })).attemptId }))}>Novos exercícios</Button><Button variant="outline" disabled={!!busy || !due.length} onClick={() => run("rev", async () => ({ kind: "attempt", id: (await activity({ data: { journeyId: d.journey.id, kind: "review", nodeId: due[0].node_id } })).attemptId }))}>Revisões ({due.length})</Button></div>{courseAttempts.filter((attempt: any) => attempt.assessment.kind !== "simulation").length ? <ul className="divide-y rounded-lg border bg-card">{courseAttempts.filter((attempt: any) => attempt.assessment.kind !== "simulation").map((attempt: any) => <li key={attempt.id} className="flex items-center justify-between gap-3 p-4"><div><p className="font-medium">{attempt.assessment.title}</p><p className="text-xs text-muted-foreground">{KIND[attempt.assessment.kind] ?? "Exercício"} · {subjectOf(attempt.assessment.node_id)} · {attempt.status === "EVALUATED" ? `${Math.round(Number(attempt.percent))}%` : humanizeState(attempt.status)}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => go({ kind: "attempt", id: attempt.id })}>{attempt.status === "EVALUATED" ? "Ver resultado" : "Continuar"}</Button>{attempt.status === "EVALUATED" && attempt.assessment.kind !== "diagnostic" && <Button size="sm" variant="ghost" onClick={() => run(attempt.assessment.id, async () => ({ kind: "attempt", id: (await retake({ data: { assessmentId: attempt.assessment.id } })).attemptId }))}><RotateCcw className="h-4 w-4" />Refazer</Button>}</div></li>)}</ul> : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum exercício realizado neste curso ainda.</p>}</TabsContent>

      <TabsContent value="simulados" className="mt-0 space-y-4"><div className="rounded-lg border bg-card p-4"><h2 className="font-semibold">{simDays.length} marcos de avaliação</h2><p className="mt-1 text-sm text-muted-foreground">Os simulados são liberados nos dias {simDays.join(", ")}. Cada resultado recalibra dificuldade, reforços e revisões.</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{simDays.map((day, index) => { const assessment = simulations.find((item: any) => item.simulation_slot === index + 1); const attempt = assessment ? simulationAttempt(assessment.id) : null; const unlocked = d.simulation.unlocked >= index + 1; return <div key={day} className="rounded-md border p-3"><div className="flex items-center justify-between"><Badge variant={assessment ? "default" : "outline"}>Dia {day}</Badge>{!unlocked && <Lock className="h-4 w-4 text-muted-foreground" />}</div><p className="mt-3 text-sm font-medium">Simulado {index + 1}</p><p className="text-xs text-muted-foreground">{attempt?.status === "EVALUATED" ? `${Math.round(Number(attempt.percent))}% de aproveitamento` : assessment ? "Em andamento" : unlocked ? "Disponível" : "Bloqueado até o marco"}</p>{attempt && <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => go({ kind: "attempt", id: attempt.id })}>{attempt.status === "EVALUATED" ? "Ver resultado" : "Continuar"}</Button>}</div>; })}</div>{d.simulation.nextSlot && <Button className="mt-4" disabled={!!busy} onClick={() => run("sim", async () => ({ kind: "attempt", id: (await activity({ data: { journeyId: d.journey.id, kind: "simulation" } })).attemptId }))}>Iniciar simulado disponível</Button>}{!d.simulation.nextSlot && d.simulation.nextUnlockDay && <p className="mt-4 text-sm text-muted-foreground">Próxima liberação: dia {d.simulation.nextUnlockDay} do curso.</p>}</div></TabsContent>

      <TabsContent value="progresso" className="mt-0 space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Domínio geral", `${Math.round(overall)}%`], ["Média", `${Math.round(avg)}%`], ["Questões", answered], ["Minutos", d.journey.study_minutes ?? 0]].map(([label, value]) => <div key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}</div><section className="rounded-lg border bg-card p-4"><h2 className="font-medium">Evolução por matéria</h2><div className="mt-4 space-y-4">{d.nodes.filter((n: any) => n.kind === "subject").map((subject: any) => { const children = topics.filter((topic: any) => subjectOf(topic.id) === subject.title); const mastery = children.length ? children.reduce((sum: number, topic: any) => sum + Number(m(topic.id)?.mastery ?? 0), 0) / children.length : 0; return <div key={subject.id}><div className="flex justify-between text-sm"><span>{subject.title}</span><span>{Math.round(mastery)}%</span></div><Progress value={mastery} className="mt-1" /></div>; })}</div></section></TabsContent>

      <TabsContent value="dominio" className="mt-0 space-y-4"><div><h2 className="text-xl font-semibold">Mapa de Domínio</h2><p className="text-sm text-muted-foreground">Combine seu desempenho real com uma autoavaliação rápida. A Nexora recalcula o plano sem misturar disciplinas.</p></div><div className="grid gap-3 sm:grid-cols-2">{topics.map((topic: any) => { const mastery = m(topic.id); const value = Number(mastery?.mastery ?? 0); return <article key={topic.id} className="rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-medium">{topic.title}</p><p className="text-xs text-muted-foreground">{subjectOf(topic.id)}</p></div><strong className="text-lg">{Math.round(value)}%</strong></div><Progress value={value} className="my-3" /><div className="flex flex-wrap gap-1"><Button size="sm" variant={mastery?.self_difficulty === 1 ? "default" : "outline"} onClick={async () => { await setDomain({ data: { journeyId: d.journey.id, nodeId: topic.id, confidence: "strong" } }); toast.success("Domínio atualizado."); }}>Domino</Button><Button size="sm" variant={mastery?.self_difficulty === 2 ? "default" : "outline"} onClick={async () => { await setDomain({ data: { journeyId: d.journey.id, nodeId: topic.id, confidence: "learning" } }); toast.success("Domínio atualizado."); }}>Aprendendo</Button><Button size="sm" variant={mastery?.self_difficulty === 3 ? "default" : "outline"} onClick={async () => { await setDomain({ data: { journeyId: d.journey.id, nodeId: topic.id, confidence: "difficulty" } }); toast.success("Reforço priorizado."); }}>Dificuldade</Button></div></article>; })}</div></TabsContent>

      <TabsContent value="assistente" className="mt-0"><section className="h-[min(680px,70vh)] overflow-hidden rounded-lg border bg-card"><AssistantChat sessionId={`course-${d.journey.id}`} journeyId={d.journey.id} courseName={d.journey.goal} suggestions={["Explique minha próxima atividade", "Tenho dificuldade no assunto atual", "Ajuste meu ritmo para 45 minutos por dia", "O que preciso revisar agora?"]} /></section></TabsContent>
      </div>
    </Tabs>
  );
}

function AttemptView({ attemptId, onDone }: { attemptId: string; onDone: () => void }) {
  const get = useServerFn(eduAttempt);
  const answer = useServerFn(eduAnswer);
  const submit = useServerFn(eduSubmit);
  const q = useQuery({ queryKey: ["edu-attempt", attemptId], queryFn: () => get({ data: { attemptId } }) });
  const [local, setLocal] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState(0);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [fb, setFb] = useState<Record<string, { correct: boolean; feedback: string; hint?: string; canRetry?: boolean }>>({});
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin" />;
  const { attempt, assessment, questions, answers, keys } = q.data;
  const done = attempt.status === "EVALUATED";
  const isSim = assessment.kind === "simulation";
  const isDever = !isSim && ["exercise", "review"].includes(assessment.kind);
  const focus = isSim && !done && questions.length > 1;
  const ans = (id: string) => local[id] ?? answers.find((a: any) => a.question_id === id)?.answer ?? "";
  const save = async (qid: string, v: string, check = false) => {
    setLocal((s) => ({ ...s, [qid]: v }));
    try {
      const r: any = await answer({ data: { attemptId, questionId: qid, answer: v, practice: check } });
      if (check && r && "correct" in r) setFb((s) => ({ ...s, [qid]: r }));
    } catch (e) { toast.error((e as Error).message); }
  };
  const bySubject = done && isSim ? Object.entries(questions.reduce((m: Record<string, { ok: number; n: number }>, x: any) => {
    const t = x.topic || "Geral"; const a = answers.find((y: any) => y.question_id === x.id);
    m[t] = m[t] ?? { ok: 0, n: 0 }; m[t].n++; if (a?.is_correct) m[t].ok++; return m;
  }, {})) as [string, { ok: number; n: number }][] : [];
  const shown = focus ? [questions[cur]].filter(Boolean) : questions;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="font-medium">{KIND[assessment.kind] ?? ""} · {assessment.title} — Tentativa {attempt.number}</div>
        {isDever && !done && <p className="mt-1 text-xs text-muted-foreground">Dever sem cronômetro: marque a alternativa e veja na hora se acertou, com a explicação.</p>}
        {done && <div className="mt-2 flex items-center gap-2 text-sm"><Lock className="h-4 w-4" />Nota {Number(attempt.score).toFixed(1)}/{attempt.max_score} ({Number(attempt.percent).toFixed(1)}%) · {attempt.result?.correct} acertos, {attempt.result?.wrong} erros, {attempt.result?.blank} em branco</div>}
        {done && attempt.result?.weaknesses?.length > 0 && <p className="text-xs text-muted-foreground">Pontos fracos: {attempt.result.weaknesses.join(", ")}</p>}
        {done && attempt.result?.strengths?.length > 0 && <p className="text-xs text-muted-foreground">Pontos fortes: {attempt.result.strengths.join(", ")}</p>}
        {bySubject.length > 0 && <div className="mt-3 space-y-1.5">{bySubject.map(([t, s]) => <div key={t} className="text-xs"><div className="flex justify-between"><span>{t}</span><span className="text-muted-foreground">{s.ok}/{s.n} · {Math.round((s.ok / s.n) * 100)}%</span></div><Progress value={(s.ok / s.n) * 100} className="h-1.5" /></div>)}</div>}
      </div>
      {isSim && <ExamSheet title={assessment.title} total={questions.length} startedAt={attempt.started_at} done={done} subjects={[...new Set(questions.map((x: any) => x.topic).filter(Boolean))] as string[]} answered={questions.map((x: any) => !!ans(x.id))} flagged={questions.map((x: any) => !!flags[x.id])} current={focus ? cur : -1} onPick={focus ? setCur : undefined} />}
      {shown.map((qq: any) => {
        const i = questions.indexOf(qq);
        const a = answers.find((x: any) => x.question_id === qq.id);
        const newBlock = isSim && !focus && qq.topic && qq.topic !== questions[i - 1]?.topic;
        const k = keys.find((x: any) => x.question_id === qq.id);
        const f = fb[qq.id];
        const locked = done || (isDever && !!f && !f.canRetry);
        return (
          <div key={qq.id} id={`q-${i + 1}`} className="scroll-mt-40 space-y-2">{newBlock && <h3 className="border-b pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{qq.topic}</h3>}<div className="rounded-xl border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span>Questão {i + 1}{focus ? ` de ${questions.length}` : ""} · {qq.topic}</span>
              {isSim && !done && <button type="button" onClick={() => setFlags((s) => ({ ...s, [qq.id]: !s[qq.id] }))} className={`flex items-center gap-1 rounded-full border px-2 py-0.5 ${flags[qq.id] ? "border-accent bg-accent text-accent-foreground" : ""}`}><Star className="h-3 w-3" />{flags[qq.id] ? "Marcada" : "Revisar depois"}</button>}
            </div>
            <p className="text-sm">{qq.stem}</p>
            {qq.options?.length ? (
              <div className="grid gap-1">
                {qq.options.map((o: string) => (
                  <Button key={o} variant={ans(qq.id) === o ? "default" : "outline"} className="h-auto justify-start whitespace-normal text-left" disabled={locked} onClick={() => save(qq.id, o, isDever)}>{o}</Button>
                ))}
              </div>
            ) : qq.question_type === "essay" ? (
              <Textarea rows={6} disabled={done} defaultValue={ans(qq.id)} onBlur={(e) => save(qq.id, e.target.value)} />
            ) : (
              <Input disabled={locked} defaultValue={ans(qq.id)} onBlur={(e) => save(qq.id, e.target.value, isDever && !!e.target.value.trim())} />
            )}
            {!done && f && <div className={`rounded-lg border p-2 text-xs ${f.correct ? "border-primary text-primary" : "border-destructive text-destructive"}`}><strong>{f.correct ? "✓ Certo. " : "✗ Errado. "}</strong>{f.feedback}{f.hint ? <span className="block text-muted-foreground">Dica: {f.hint}</span> : null}</div>}
            {done && <p className={`text-xs ${a?.is_correct ? "text-primary" : a?.verdict === "parcial" ? "text-foreground" : "text-destructive"}`}>{a?.score4 != null && <strong>Nota {Number(a.score4)}/4 · </strong>}{a?.feedback ?? "Não respondida."}{k && !a?.is_correct && !String(a?.feedback ?? "").includes("resposta esperada") ? ` Gabarito: ${k.correct_answer}.` : ""}</p>}
          </div></div>
        );
      })}
      {focus && <div className="flex gap-2"><Button variant="outline" className="flex-1" disabled={cur === 0} onClick={() => setCur(cur - 1)}><ArrowLeft className="mr-1 h-4 w-4" />Anterior</Button><Button variant="outline" className="flex-1" disabled={cur >= questions.length - 1} onClick={() => setCur(cur + 1)}>Próxima<ArrowRight className="ml-1 h-4 w-4" /></Button></div>}
      {done ? <Button className="w-full" onClick={onDone}>Ver plano atualizado</Button> : (
        <Button className="w-full" disabled={busy} onClick={async () => {
          const pending = questions.filter((x: any) => !ans(x.id)).length;
          if (pending && !confirm(`${pending} questão(ões) em branco. Enviar mesmo assim? Após o envio as respostas ficam bloqueadas.`)) return;
          setBusy(true);
          try { await submit({ data: { attemptId } }); await q.refetch(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
        }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Lock className="mr-2 h-4 w-4" />Enviar e bloquear</>}</Button>
      )}
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { intro: "Abertura", definition: "Conceito", explain: "Conteúdo", analogy: "Explicação", video: "Vídeo", example: "Exemplos", exam_tip: "Como cai", pitfall: "Atenção", summary: "Resumo", check: "Pergunta" };
function ytIdOf(url: string) { const m = url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/); return m ? m[1] : null; }

function LessonView({ lessonId, onDone, onExercise, journeyId }: { lessonId: string; onDone: () => void; onExercise: (a: string) => void; journeyId: string }) {
  const get = useServerFn(eduLesson);
  const answer = useServerFn(eduAnswer);
  const complete = useServerFn(eduCompleteLesson);
  const activity = useServerFn(eduActivity);
  const q = useQuery({ queryKey: ["edu-lesson", lessonId], queryFn: () => get({ data: { lessonId } }) });
  const [step, setStepRaw] = useState(0);
  const progress = useServerFn(aulasProgress);
  const session = useServerFn(aulasSession);
  const vidsFn = useServerFn(aulasVideos);
  const vEvent = useServerFn(aulasVideoEvent);
  const convert = useServerFn(aulasConvert);
  const feedback = useServerFn(aulasLessonFeedback);
  const [paused, setPaused] = useState(false);
  const inited = useRef(false);
  const lastBeat = useRef(Date.now());
  const total = q.data?.lesson?.sections?.items?.length ?? 1;
  useEffect(() => {
    if (!q.data || inited.current) return;
    inited.current = true;
    setStepRaw(Math.min(Number(q.data.lesson.step ?? 0), Math.max(0, total - 1)));
    setVal(q.data.lesson.drafts ?? {});
    session({ data: { lessonId, action: Number(q.data.lesson.step ?? 0) > 0 ? "resume" : "start" } }).catch(() => null);
  }, [q.data, lessonId, total, session]);
  const beat = (st: number, drafts?: Record<string, string>) => {
    const delta = paused || document.hidden ? 0 : Math.min(600, Math.round((Date.now() - lastBeat.current) / 1000));
    lastBeat.current = Date.now();
    return progress({ data: { lessonId, step: st, total, drafts, activeDelta: delta } }).catch(() => null);
  };
  useEffect(() => {
    const iv = setInterval(() => { if (!paused && !document.hidden) beat(step); }, 30000);
    const vis = () => { if (document.hidden) beat(step); else lastBeat.current = Date.now(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  });
  const setStep = (n: number) => { setStepRaw(n); beat(n, val); };
  const vq = useQuery({ queryKey: ["aulas-videos", lessonId], queryFn: () => vidsFn({ data: { lessonId } }), enabled: !!q.data });
  const [fb, setFb] = useState<Record<string, { text: string; hint?: string; ok: boolean; retry: boolean }>>({});
  const [val, setVal] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  async function toOutput(format: "pdf" | "slides" | "test" | "review" | "exercises") {
    setBusy(true);
    try {
      const r: any = await convert({ data: { lessonId, format } });
      if (r.kind === "test") onExercise(r.attemptId);
      else { const id = r.document?.documentId ?? r.document?.id ?? r.document?.jobId; toast.success(format === "slides" ? "Slides em produção." : format === "review" ? "Revisão em produção." : format === "exercises" ? "Lista em produção." : "Apostila em produção."); if (id) window.location.href = `/documentos/${id}`; }
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const t0 = useRef(Date.now());
  useEffect(() => { t0.current = Date.now(); }, [lessonId]);
  if (q.isLoading || !q.data) return <Loader2 className="h-5 w-5 animate-spin" />;
  const { lesson, node, questions, videos, sources } = q.data;
  const items = lesson.sections.items ?? [];
  const attemptId = lesson.sections.attemptId;
  const shown = items.slice(0, step + 1);
  const cur = items[step];
  const blocked = cur?.kind === "check" && cur.question_id && !(fb[cur.question_id]?.ok || fb[cur.question_id]?.retry === false);
  const done = lesson.status === "COMPLETED";
  const stageFor = (index: number) => {
    const section = items[index];
    if (!section) return 0;
    if (section.kind === "check") return 5;
    if (section.kind === "video") return 1;
    if (section.kind === "example" || section.kind === "exam_tip" || section.kind === "pitfall") return 3;
    if (section.kind === "summary") return 4;
    if (index === 0) return 0;
    return 2;
  };
  const currentStage = done ? 6 : stageFor(step);
  const stages = ["Introdução", "Vídeos", "Conteúdo", "Exemplos", "Resumo", "Exercícios", "Feedback"];
  const lessonProgress = done ? 100 : items.length > 1 ? Math.round((step / (items.length - 1)) * 100) : 0;

  async function reply(qid: string, v: string) {
    setVal((s) => ({ ...s, [qid]: v }));
    try {
      const r: any = await answer({ data: { attemptId, questionId: qid, answer: v, practice: true } });
      setFb((s) => ({ ...s, [qid]: { text: r.feedback, hint: r.hint, ok: r.correct, retry: r.canRetry } }));
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-5 border-b pb-5">
        <nav className="flex items-center gap-2 text-xs text-muted-foreground"><button onClick={onDone} className="hover:text-foreground">Meus cursos</button><span>›</span><button onClick={onDone} className="max-w-40 truncate hover:text-foreground">Curso</button><span>›</span><span className="truncate text-foreground">{node.title}</span></nav>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 flex items-center gap-2"><Badge>{node.discipline || "Aula"}</Badge><span className="text-xs text-muted-foreground"><Clock className="mr-1 inline h-3.5 w-3.5" />{Math.max(15, Math.round(Number(lesson.active_seconds ?? 0) / 60) || 30)} min</span></div><h2 className="text-3xl font-semibold">{node.title}</h2><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{node.objective}</p></div><Button variant="outline" onClick={onDone}><ArrowLeft className="h-4 w-4" />Voltar para o curso</Button></div>
        <ol aria-label="Etapas da aula" className="flex overflow-x-auto pb-1 [scrollbar-width:none]">{stages.map((label, index) => <li key={label} className="flex min-w-28 flex-1 items-center"><button onClick={() => index <= currentStage && setStep(Math.min(step, items.findIndex((_item: any, itemIndex: number) => stageFor(itemIndex) >= index) < 0 ? step : items.findIndex((_item: any, itemIndex: number) => stageFor(itemIndex) >= index)))} disabled={index > currentStage} className="flex min-w-0 flex-1 flex-col items-center gap-1 disabled:cursor-not-allowed"><span className={`grid h-8 w-8 place-items-center rounded-full border ${index < currentStage ? "border-primary bg-primary text-primary-foreground" : index === currentStage ? "border-primary text-primary" : "text-muted-foreground"}`}>{index < currentStage ? <Check className="h-4 w-4" /> : index + 1}</span><span className="text-[11px] text-muted-foreground">{label}</span></button>{index < stages.length - 1 && <span className={`mb-5 h-px flex-1 ${index < currentStage ? "bg-primary" : "bg-border"}`} />}</li>)}</ol>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)_260px]">
        <aside className="rounded-lg border bg-card p-3 lg:sticky lg:top-4"><p className="px-2 pb-2 text-xs font-semibold uppercase text-muted-foreground">Nesta aula</p><nav className="space-y-1">{stages.map((label, index) => <button key={label} disabled={index > currentStage} onClick={() => index <= currentStage && setStep(Math.min(step, items.findIndex((_item: any, itemIndex: number) => stageFor(itemIndex) >= index) < 0 ? step : items.findIndex((_item: any, itemIndex: number) => stageFor(itemIndex) >= index)))} className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm ${index === currentStage ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted"}`}><span className="grid h-5 w-5 place-items-center rounded-full border text-[10px]">{index < currentStage ? <Check className="h-3 w-3" /> : index + 1}</span>{label}</button>)}</nav></aside>
        <main className="min-w-0 space-y-4">
      {paused && <div className="rounded-lg border bg-muted p-4 text-sm">Aula pausada. Seu progresso está salvo — volte quando quiser.</div>}
      {!paused && !done && step === 0 && !items.some((x: any) => x.kind === "video") && <section className="space-y-4"><div><p className="text-xs font-semibold uppercase text-primary">Vídeos da aula</p><h3 className="text-xl font-semibold">Prepare-se para o conteúdo</h3><p className="text-sm text-muted-foreground">Uma explicação principal e um aprofundamento selecionados para este assunto.</p></div><div className="grid gap-4 md:grid-cols-2">{vq.isLoading ? <><div className="aspect-video animate-pulse rounded-lg bg-muted"/><div className="aspect-video animate-pulse rounded-lg bg-muted"/></> : (vq.data ?? videos).length ? ((vq.data as any[]) ?? videos).slice(0, 2).map((v: any, index: number) => <article key={v.url} className="overflow-hidden rounded-lg border bg-card"><a href={v.url} target="_blank" rel="noreferrer" onClick={() => v.id && vEvent({ data: { videoId: v.id, lessonId, action: "started" } }).catch(() => null)} className="grid aspect-video place-items-center bg-muted transition-colors hover:bg-primary/10"><span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground"><PlayCircle className="h-7 w-7" /></span></a><div className="p-4"><Badge variant="outline">{v.editorial_role === "aprofundamento" || index === 1 ? "Aprofundamento" : "Explicação principal"}</Badge><p className="mt-2 line-clamp-2 font-medium">{v.title}</p><p className="text-xs text-muted-foreground">{v.channel || "Conteúdo selecionado"}</p>{v.id && <Button size="sm" variant="ghost" className="mt-2" onClick={async () => { await vEvent({ data: { videoId: v.id, lessonId, action: "completed" } }); vq.refetch(); }}>{v.progress?.status === "completed" ? <><Check className="h-4 w-4" />Assistido</> : "Marcar como assistido"}</Button>}</div></article>) : <p className="col-span-full rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Ainda não encontramos dois vídeos confiáveis deste assunto. A aula continua disponível normalmente.</p>}</div></section>}
      {shown.map((s: any, i: number) => {
        const qq = questions.find((x: any) => x.id === s.question_id);
        const f = s.question_id ? fb[s.question_id] : undefined;
        return (
          <div key={i} className={`rounded-lg border bg-card p-4 space-y-2 ${i === step ? "ring-1 ring-primary/40" : "opacity-75"}`}>
            <div className="flex items-center justify-between gap-2"><div className={s.kind === "check" ? "text-sm font-medium" : "text-base font-semibold"}>{s.title}</div><Badge variant={s.kind === "pitfall" ? "destructive" : "outline"}>{KIND_LABEL[s.kind] ?? "Conteúdo"}</Badge></div>
            {s.kind === "video" ? (() => { const vl: any[] = (vq.data as any[]) ?? videos ?? []; const v = vl[s.video_index ?? 0] ?? vl[0]; const yid = v ? ytIdOf(v.url) : null; return v ? <div className="space-y-2"><p className="text-sm text-muted-foreground">{s.text}</p>{yid ? <iframe className="aspect-video w-full rounded-md border" src={`https://www.youtube.com/embed/${yid}`} title={v.title} allow="encrypted-media; picture-in-picture" allowFullScreen onLoad={() => v.id && vEvent({ data: { videoId: v.id, lessonId, action: "started" } }).catch(() => null)} /> : <a className="text-sm text-primary underline" href={v.url} target="_blank" rel="noreferrer">{v.title}</a>}<p className="text-xs text-muted-foreground">{v.title}{v.channel ? ` · ${v.channel}` : ""}</p></div> : <p className="text-sm text-muted-foreground">Vídeo indisponível no momento; siga com o texto.</p>; })()
            : s.kind !== "check" && <div className={s.kind === "definition" ? "rounded-md border-l-4 border-primary bg-primary/5 p-3" : s.kind === "pitfall" ? "rounded-md border-l-4 border-destructive bg-destructive/5 p-3" : s.kind === "exam_tip" ? "rounded-md border-l-4 border-accent bg-accent/10 p-3" : ""}><p className={`whitespace-pre-line leading-relaxed ${s.kind === "definition" ? "text-base font-medium" : "text-[15px]"}`}>{s.text}</p>{s.bullets?.length ? <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">{s.bullets.map((b: string, bi: number) => <li key={bi}>{b}</li>)}</ul> : null}</div>}
            {s.kind === "check" && qq && (
              <>
                <p className="text-sm">{qq.stem}</p>
                {qq.options?.length ? (
                  <div className="grid gap-1">{qq.options.map((o: string) => <Button key={o} size="sm" variant={val[qq.id] === o ? "default" : "outline"} className="h-auto py-2 justify-start whitespace-normal text-left" disabled={!!f && !f.retry} onClick={() => reply(qq.id, o)}>{o}</Button>)}</div>
                ) : (
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = (e.currentTarget.elements.namedItem("a") as HTMLInputElement).value; reply(qq.id, v); }}>
                    <Input name="a" disabled={!!f && !f.retry} /><Button size="sm" type="submit" disabled={!!f && !f.retry}>Responder</Button>
                  </form>
                )}
                {f && <p className={`text-xs ${f.ok ? "text-primary" : "text-destructive"}`}>{f.text}{f.hint ? ` Pista: ${f.hint}` : ""}</p>}
              </>
            )}
          </div>
        );
      })}
      {!done && !paused && step < items.length - 1 && <Button className="w-full" disabled={!!blocked} onClick={() => setStep(step + 1)}>{blocked ? "Responda para continuar" : "Continuar"}</Button>}
      {!done && step >= items.length - 1 && (
        <Button className="w-full" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await complete({ data: { lessonId, minutes: Math.max(1, Math.round((Date.now() - t0.current) / 60000)) } }); toast.success("Aula concluída. Plano atualizado."); await q.refetch(); }
          catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
        }}><CheckCircle2 className="mr-2 h-4 w-4" />Concluir aula</Button>
      )}
      {Object.keys(fb).length > 0 && (
        <div className="rounded-xl border bg-card p-4 text-sm" aria-live="polite">
          <div className="font-medium">Resultado da fixação</div>
          <p className="text-muted-foreground">{Object.values(fb).filter((f) => f.ok).length} acerto(s) · {Object.values(fb).filter((f) => !f.ok).length} erro(s) de {Object.keys(fb).length} questão(ões){Object.values(fb).some((f) => !f.ok) ? " — este assunto volta na sua revisão." : "."}</p>
        </div>
      )}
      {done && !feedbackSaved && <section className="space-y-3 rounded-lg border bg-card p-4"><div><h3 className="font-semibold">Como foi esta aula?</h3><p className="text-sm text-muted-foreground">Sua avaliação ajuda a Nexora a adaptar as próximas explicações.</p></div><div className="flex gap-1" role="radiogroup" aria-label="Nota da aula">{[1,2,3,4,5].map((n) => <Button key={n} type="button" size="icon" variant="ghost" role="radio" aria-checked={rating === n} aria-label={`${n} estrelas`} onClick={() => setRating(n)}><Star className={`h-5 w-5 ${n <= rating ? "fill-primary text-primary" : "text-muted-foreground"}`} /></Button>)}</div><Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comentário opcional" rows={3}/><Button disabled={!rating || busy} onClick={async () => { setBusy(true); try { await feedback({ data: { lessonId, rating, comment } }); setFeedbackSaved(true); toast.success("Avaliação enviada."); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }}>Enviar avaliação</Button></section>}
      {done && feedbackSaved && <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm"><CheckCircle2 className="mr-2 inline h-4 w-4 text-primary" />Avaliação registrada. Sua próxima recomendação já considera esta aula.</div>}
      {done && <p className="text-sm font-medium">Próxima etapa: revisão programada deste assunto e a próxima aula do plano.</p>}
      {done && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={busy} onClick={() => toOutput("pdf")}>Virar apostila PDF</Button>
          <Button variant="outline" disabled={busy} onClick={() => toOutput("slides")}>Virar slides</Button>
          <Button variant="outline" disabled={busy} onClick={() => toOutput("review")}>Material de revisão</Button>
          <Button variant="outline" disabled={busy} onClick={() => toOutput("exercises")}>Lista de exercícios</Button>
          <Button disabled={busy} onClick={async () => { setBusy(true); try { onExercise((await activity({ data: { journeyId, kind: "exercise", nodeId: lesson.node_id } })).attemptId); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }}>Exercícios</Button>
          <Button variant="outline" onClick={onDone}>Voltar ao plano</Button>
        </div>
      )}
      {!!sources.length && <div className="text-xs text-muted-foreground">Fontes: {sources.map((s: any) => s.title).join(" · ")}</div>}
        </main>
        <aside className="space-y-4 lg:sticky lg:top-4"><section className="rounded-lg border bg-card p-4"><div className="flex justify-between text-xs text-muted-foreground"><span>Progresso da aula</span><strong className="text-foreground">{lessonProgress}%</strong></div><Progress value={lessonProgress} className="mt-2" /><p className="mt-2 text-xs text-muted-foreground">Etapa {currentStage + 1} de {stages.length}</p>{!done && <div className="mt-4 grid grid-cols-2 gap-2"><Button size="sm" variant="outline" onClick={async () => { const np = !paused; setPaused(np); if (np) await beat(step, val); lastBeat.current = Date.now(); await session({ data: { lessonId, action: np ? "pause" : "resume" } }).catch(() => null); }}>{paused ? <PlayCircle className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{paused ? "Retomar" : "Pausar"}</Button><Button size="sm" variant="outline" onClick={async () => { await session({ data: { lessonId, action: "restart" } }); setVal({}); setFb({}); setStepRaw(0); }}><RotateCcw className="h-3 w-3" />Recomeçar</Button></div>}</section><CourseMaterials journeyId={lesson.journey_id} compact /></aside>
      </div>
    </div>
  );
}

/** Caderno de prova: cabeçalho oficial, cronômetro regressivo (3,5 min/questão) e cartão-resposta navegável. */
function ExamSheet({ title, total, startedAt, done, subjects, answered, flagged = [], current = -1, onPick }: { title: string; total: number; startedAt?: string; done: boolean; subjects: string[]; answered: boolean[]; flagged?: boolean[]; current?: number; onPick?: (i: number) => void }) {
  const limit = total * 210;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (done) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [done]);
  const start = startedAt ? new Date(startedAt).getTime() : now;
  const left = Math.max(0, limit - Math.floor((now - start) / 1000));
  const low = left <= 600;
  const fmt = `${String(Math.floor(left / 3600)).padStart(2, "0")}:${String(Math.floor((left % 3600) / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  return (
    <div className="space-y-3">
      <section className="rounded-xl border-2 bg-card p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Caderno de questões</p>
        <h2 className="mt-1 text-lg font-bold">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{total} questões · {subjects.length} disciplina(s) · Duração {Math.round(limit / 60)} min</p>
        <ul className="mx-auto mt-3 max-w-md list-disc space-y-0.5 pl-5 text-left text-xs text-muted-foreground"><li>Leia cada enunciado com atenção antes de marcar.</li><li>Há apenas uma resposta correta por questão objetiva.</li><li>O gabarito só é exibido após a entrega.</li></ul>
      </section>
      <div className="sticky top-2 z-10 rounded-xl border bg-card/95 p-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2 text-sm"><span className="flex items-center gap-1 font-medium"><Clock className="h-4 w-4" />{done ? "Prova entregue" : <span className={low ? "text-destructive" : ""}>{fmt}</span>}</span><span className="text-xs text-muted-foreground">{answered.filter(Boolean).length}/{total} respondidas</span></div>
        {!done && low && <p className="mt-1 text-xs text-destructive">{left ? "Menos de 10 minutos restantes." : "Tempo esgotado. Entregue a prova."}</p>}
        <div className="mt-2 grid max-h-40 grid-cols-10 gap-1 overflow-y-auto">{answered.map((ok, i) => <a key={i} href={`#q-${i + 1}`} onClick={onPick ? (e) => { e.preventDefault(); onPick(i); } : undefined} aria-label={`Ir para questão ${i + 1}`} className={`grid h-7 place-items-center rounded text-xs font-medium ${flagged[i] ? "bg-accent text-accent-foreground" : ok ? "bg-primary text-primary-foreground" : "border text-muted-foreground"} ${current === i ? "ring-2 ring-ring ring-offset-1" : ""}`}>{i + 1}</a>)}</div>
        {!done && <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-muted-foreground"><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-primary" />Respondida</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-accent" />Revisar</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border" />Em branco</span></div>}
      </div>
    </div>
  );
}
