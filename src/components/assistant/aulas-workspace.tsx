import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, BookOpen, Check, ChevronLeft, Circle, Clock, FileText, Flame, GraduationCap, Image, Layers3, Loader2, Lock, PlayCircle, RotateCcw, Target, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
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
  const [planId, setPlanId] = useState<string | null>(null);
  const [disc, setDisc] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const centralFn = useServerFn(aulasCentral), planFn = useServerFn(aulasCreatePlan), openFn = useServerFn(aulasOpenLesson), coverFn = useServerFn(aulasCourseCover);
  const actFn = useServerFn(aulasActivity), statusFn = useServerFn(aulasPlanStatus), revFn = useServerFn(aulasCompleteReview), stateFn = useServerFn(aulasItemState);
  const q = useQuery({ queryKey: ["aulas", "central", planId], queryFn: () => centralFn({ data: { journeyId: planId } }) });
  useEduRealtime();

  const run = async (key: string, fn: () => Promise<unknown>) => { setBusy(key); try { await fn(); qc.invalidateQueries({ queryKey: ["aulas"] }); } catch (e) { toast.error((e as Error).message || "Não foi possível concluir. Tente novamente."); } finally { setBusy(null); } };
  const openLesson = (journeyId: string, nodeId?: string | null, itemId?: string) => run(`l${itemId ?? nodeId}`, async () => {
    if (itemId) await stateFn({ data: { itemId, state: "in_progress" } }).catch(() => null);
    const r: any = await openFn({ data: { journeyId, nodeId: nodeId ?? undefined } });
    navigate({ to: "/estudos/$id", params: { id: journeyId }, search: { lesson: r.lessonId } });
  });
  const activity = (journeyId: string, kind: "exercise" | "simulation" | "review", nodeId?: string | null, itemId?: string) => run(`a${itemId ?? nodeId ?? kind}`, async () => {
    if (itemId) await stateFn({ data: { itemId, state: "in_progress" } }).catch(() => null);
    const r: any = await actFn({ data: { journeyId, kind, nodeId: nodeId ?? undefined } });
    navigate({ to: "/estudos/$id", params: { id: journeyId }, search: { attempt: r.attemptId } });
  });
  const startItem = (jid: string, i: Item) => i.kind === "lesson" ? openLesson(jid, i.node_id, i.id) : activity(jid, i.kind === "simulation" ? "simulation" : i.kind === "review" ? "review" : "exercise", i.node_id, i.id);

  if (q.isLoading) return <Shell><LoadingState /></Shell>;
  if (q.error) return <Shell><div role="alert" className="rounded-xl border border-destructive/40 p-6 text-center text-sm">Não conseguimos carregar seus estudos agora.<div className="mt-3"><Button onClick={() => q.refetch()}>Tentar novamente</Button></div></div></Shell>;
  const d = q.data!;
   if (d.empty) return <Shell><EmptyPlan busy={busy === "plan"} onCreate={(msg) => run("plan", async () => { const r: any = await planFn({ data: { message: msg } }); setPlanId(r.journeyId); await coverFn({ data: { journeyId: r.journeyId } }).catch(() => null); toast.success("Curso criado."); })} /></Shell>;

  const v = d as Full, p = v.plan, jid = p.id;
  const discItems = disc ? v.schedule.map((s) => ({ ...s, items: s.items.filter((i: any) => i.discipline === disc) })).filter((s) => s.items.length) : v.schedule;
  const nextAction = () => {
    const n = v.next; if (!n) return;
    if (n.kind === "review" && n.reviewId) return activity(jid, "review", n.nodeId);
    if (n.kind === "reinforce") return activity(jid, "exercise", n.nodeId);
    if (n.kind === "lesson_resume" && n.lessonId) return navigate({ to: "/estudos/$id", params: { id: jid }, search: { lesson: n.lessonId } });
    if (n.kind === "plan_item") return n.itemKind === "lesson" || !n.itemKind ? openLesson(jid, n.nodeId, n.itemId) : activity(jid, n.itemKind === "simulation" ? "simulation" : n.itemKind === "review" ? "review" : "exercise", n.nodeId, n.itemId);
    return openLesson(jid, n.nodeId);
  };

  return (
    <Shell>
      <section aria-labelledby="courses" className="space-y-3">
        <div className="flex items-center justify-between"><div><p className="text-xs font-medium uppercase tracking-wider text-primary">Sua biblioteca</p><h2 id="courses" className="text-xl font-semibold">Meus cursos</h2></div><Badge variant="outline">{v.plans.length} {v.plans.length === 1 ? "curso" : "cursos"}</Badge></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{v.plans.map((x: any) => (
          <button key={x.id} onClick={() => { setDisc(null); setPlanId(x.id); }} aria-current={x.id === jid} className={`group overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${x.id === jid ? "border-primary bg-primary/5" : "bg-card hover:border-primary/50"}`}>
            <div className="relative aspect-[3/1.45] overflow-hidden bg-muted">{x.coverUrl ? <img src={x.coverUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center bg-primary/10"><GraduationCap className="h-8 w-8 text-primary" /></div>}<Badge className="absolute left-2 top-2">{x.prep}</Badge></div>
            <div className="p-3"><p className="line-clamp-2 font-semibold">{x.goal}</p><p className="mt-1 text-xs text-muted-foreground">{x.days ? `${x.days} dias · ` : ""}{x.done}/{x.total} atividades</p><Progress value={x.progress} className="mt-2 h-1.5" /></div>
          </button>
        ))}</div>
      </section>

      <section aria-labelledby="obj" className="overflow-hidden rounded-lg border bg-card">
        <div className="relative min-h-64 p-5 sm:p-7">
          {p.coverUrl && <><img src={p.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-background via-background/90 to-background/20" /></>}
          <div className="relative max-w-xl space-y-3">
            <Badge variant="outline">{p.prep}</Badge>
            <h2 id="obj" className="text-2xl font-semibold sm:text-3xl">{p.goal}</h2>
            <p className="text-sm text-muted-foreground">{p.description || "Uma jornada organizada em aulas, exercícios, revisões e simulados."}</p>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{p.totalDays ?? "—"} dias</span><span className="inline-flex items-center gap-1"><BookOpen className="h-4 w-4" />{v.materials.lessons.length} aulas</span><span className="inline-flex items-center gap-1"><Layers3 className="h-4 w-4" />{p.done} atividades concluídas</span></div>
            {!p.coverUrl && <Button size="sm" variant="outline" disabled={busy === "cover"} onClick={() => run("cover", async () => { await coverFn({ data: { journeyId: jid } }); toast.success("Capa do curso criada."); })}>{busy === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />} {p.coverStatus === "failed" ? "Tentar gerar capa novamente" : "Gerar capa do curso"}</Button>}
          </div>
        </div>
        <div className="grid gap-4 border-t p-4 sm:grid-cols-[1fr_240px]">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><Metric k="Dias estudados" v={p.totalDays ? `${p.studiedDays}/${p.totalDays}` : String(p.studiedDays)} /><Metric k="Tempo estudado" v={`${Math.round(v.minutes)} min`} /><Metric k="Sequência" v={`${v.streak} dia${v.streak === 1 ? "" : "s"}`} /><Metric k="Desempenho" v={v.performance.accuracy == null ? "—" : `${v.performance.accuracy}%`} /></dl>
          <div><div className="flex justify-between text-sm"><span>Seu progresso</span><strong className="tabular-nums">{p.progress}%</strong></div><Progress value={p.progress} className="mt-2" /><Button className="mt-3 w-full" onClick={nextAction} disabled={!!busy}><PlayCircle className="h-4 w-4" />Continuar estudando</Button></div>
        </div>
      </section>

      <section aria-labelledby="next" className="rounded-lg border-l-4 border-primary bg-primary/10 p-4 sm:p-5">
        <h2 id="next" className="text-xs font-semibold uppercase tracking-wider text-primary">Continuar estudando</h2>
        {v.next ? (
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-lg font-semibold leading-tight">{v.next.title}</p>
              <p className="text-sm text-muted-foreground">{[v.next.subtitle, v.next.minutes ? `${v.next.minutes} min` : null].filter(Boolean).join(" · ")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{v.next.reason}</p>
            </div>
            <Button variant="outline" onClick={nextAction} disabled={!!busy} className="shrink-0">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />} Abrir próxima ação</Button>
          </div>
        ) : <p className="mt-2 text-sm text-muted-foreground">Tudo em dia neste plano. <button className="text-primary underline" onClick={() => openLesson(jid)}>Abrir próxima aula</button></p>}
      </section>

      {/* 3. Hoje */}
      <section aria-labelledby="hoje" className="space-y-2">
        <SectionTitle id="hoje" title="Hoje" />
        {v.today.length || v.todayReviews.length ? (
          <ul className="divide-y rounded-xl border">
            {v.today.map((i: any) => <ActivityRow key={i.id} i={i} busy={busy === `l${i.id}` || busy === `a${i.id}`} onStart={() => startItem(jid, i)} onDone={() => run(`d${i.id}`, () => stateFn({ data: { itemId: i.id, state: "completed" } }))} />)}
            {v.todayReviews.map((r: any) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
                <RotateCcw className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.title}</p><p className="text-xs text-muted-foreground">Revisão · para {fmtDay(r.due_date)}</p></div>
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => activity(jid, "review", r.node_id)}>Revisar</Button>
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run(`r${r.id}`, () => revFn({ data: { reviewId: r.id } }))} aria-label={`Marcar ${r.title} como revisada`}><Check className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        ) : <Empty text="Nada programado para hoje. Use “Continuar estudando” para avançar." />}
      </section>

      {/* 4. Disciplinas */}
      <section aria-labelledby="disc" className="space-y-2">
        <SectionTitle id="disc" title="Disciplinas" />
        {v.disciplines.length ? (
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {v.disciplines.map((s: any) => (
              <li key={s.id}>
                <button onClick={() => setDisc(disc === s.title ? null : s.title)} aria-pressed={disc === s.title} className={`w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${disc === s.title ? "bg-muted" : ""}`}>
                  <div className="flex justify-between text-sm"><span className="truncate font-medium">{s.title}</span><span className="tabular-nums text-muted-foreground">{s.progress}%</span></div>
                  <Progress value={s.progress} className="mt-1 h-1.5" />
                  <p className="mt-1 text-xs text-muted-foreground">{s.topics} assunto{s.topics === 1 ? "" : "s"}{s.accuracy != null ? ` · acerto ${s.accuracy}%` : ""}</p>
                </button>
              </li>
            ))}
          </ul>
        ) : <Empty text={p.suggestedDisciplines.length ? `Disciplinas previstas para este objetivo: ${p.suggestedDisciplines.join(", ")}. Elas aparecem conforme o plano é montado.` : "As disciplinas aparecem assim que o plano for montado."} />}
      </section>

      {/* 5. Plano / cronograma */}
      <section aria-labelledby="plano" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <SectionTitle id="plano" title="Cronograma" />
          <div className="flex gap-1">
            {p.status === "ativo"
              ? <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run("st", () => statusFn({ data: { journeyId: jid, status: "pausado" } }))}>Pausar plano</Button>
              : <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run("st", () => statusFn({ data: { journeyId: jid, status: "ativo" } }))}>Retomar plano</Button>}
            <Link to="/estudos/$id" params={{ id: jid }} className="inline-flex items-center rounded-md px-2 text-sm text-primary hover:underline">Detalhes</Link>
          </div>
        </div>
        {disc && <nav aria-label="Contexto" className="flex items-center gap-1 text-xs text-muted-foreground"><button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setDisc(null)}><ChevronLeft className="h-3 w-3" />{p.goal}</button><span>›</span><span className="font-medium text-foreground">{disc}</span></nav>}
        {discItems.length ? (
          <ol className="space-y-3">
            {discItems.map((s) => (
              <li key={s.day}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dia {s.n} · {fmtDay(s.day)}</p>
                <ul className="divide-y rounded-xl border">{s.items.map((i: any) => <ActivityRow key={i.id} i={i} busy={busy === `l${i.id}` || busy === `a${i.id}`} onStart={() => startItem(jid, i)} onDone={() => run(`d${i.id}`, () => stateFn({ data: { itemId: i.id, state: "completed" } }))} />)}</ul>
              </li>
            ))}
          </ol>
        ) : <Empty text={disc ? "Nenhuma atividade desta disciplina nos próximos dias." : "O cronograma aparece depois do diagnóstico inicial."} />}
      </section>

      {/* 6. Desempenho */}
      <Collapsible title="Desempenho" defaultOpen>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <Metric k="Taxa de acerto" v={v.performance.accuracy == null ? "—" : `${v.performance.accuracy}%`} />
          <Metric k="Questões respondidas" v={String(v.performance.answered)} />
          <Metric k="Atividades concluídas" v={String(v.performance.activitiesDone)} />
          <Metric k="Revisões feitas" v={String(v.performance.reviewsDone)} />
        </dl>
        {v.performance.evolution.length > 1 && (
          <div className="mt-3" aria-label="Evolução das notas">
            <p className="mb-1 text-xs text-muted-foreground">Evolução nas últimas atividades</p>
            <div className="flex h-16 items-end gap-1">{v.performance.evolution.map((e: any, i: number) => <div key={i} title={`${e.date}: ${e.percent}%`} className="flex-1 rounded-t bg-primary/70" style={{ height: `${Math.max(6, e.percent)}%` }} />)}</div>
          </div>
        )}
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <TopicList title="Precisa de reforço" icon={<Flame className="h-4 w-4 text-destructive" aria-hidden />} list={v.performance.weak} empty="Nenhum assunto com dificuldade confirmada." onClick={(n) => activity(jid, "exercise", n)} action="Reforçar" />
          <TopicList title="Pontos fortes" icon={<Target className="h-4 w-4 text-primary" aria-hidden />} list={v.performance.strong} empty="Responda mais questões para identificarmos seus pontos fortes." />
        </div>
        {v.performance.insufficient > 0 && <p className="mt-2 text-xs text-muted-foreground">{v.performance.insufficient} assunto(s) ainda sem dados suficientes para avaliar (mínimo de 4 questões).</p>}
      </Collapsible>

      {/* 7. Materiais */}
      <Collapsible title="Materiais">
        <Materials v={v} onLesson={(l) => navigate({ to: "/estudos/$id", params: { id: jid }, search: { lesson: l } })} onNew={(k) => activity(jid, k)} busy={!!busy} />
      </Collapsible>

      <p className="text-center text-xs text-muted-foreground">Converse com o <Link to="/assistente" className="text-primary underline">Assistente</Link> para criar outro plano ou ajustar este.</p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-7 p-4 pb-24 sm:p-6">
      <div className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" aria-hidden /><h1 className="text-lg font-semibold">Aulas</h1></div>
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
