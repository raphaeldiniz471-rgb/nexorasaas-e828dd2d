import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, GraduationCap, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { aulasCentral, aulasCourseCover, aulasCreatePlan } from "@/lib/education/education.functions";
import { CentralEstudos } from "@/components/concursos/central-estudos";
import { CourseCover } from "@/components/course-cover";
import { createSharedSubscription } from "@/lib/shared-subscription";

const subscribeEducation = createSharedSubscription<QueryClient>(async (qc) => {
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ch = supabase.channel(`aulas-${uid}-${crypto.randomUUID()}`);
  const invalidate = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      void qc.invalidateQueries({ queryKey: ["aulas"] });
      void qc.invalidateQueries({ queryKey: ["concursos"] });
    }, 300);
  };
  for (const t of ["edu_lessons", "edu_journeys", "edu_plan_items", "edu_reviews", "edu_attempts", "edu_video_progress", "edu_mastery", "edu_answers", "edu_lesson_feedback", "edu_bank_answers", "edu_gamification"]) ch.on("postgres_changes" as never, { event: "*", schema: "public", table: t, filter: `user_id=eq.${uid}` } as never, invalidate);
  ch.subscribe();
  return () => { clearTimeout(timer); void supabase.removeChannel(ch); };
});

/** Tempo real compartilhado: qualquer mudança educacional do usuário invalida a Central e o Dashboard. */
function useEduRealtime() {
  const qc = useQueryClient();
  useEffect(() => subscribeEducation(qc), [qc]);
}

export function AulasWorkspace() {
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const centralFn = useServerFn(aulasCentral), planFn = useServerFn(aulasCreatePlan), coverFn = useServerFn(aulasCourseCover);
  const q = useQuery({ queryKey: ["aulas", "central", null], queryFn: () => centralFn({ data: { journeyId: null } }) });
  useEduRealtime();

  const run = async (key: string, fn: () => Promise<unknown>) => { setBusy(key); try { await fn(); qc.invalidateQueries({ queryKey: ["aulas"] }); } catch (e) { toast.error((e as Error).message || "Não foi possível concluir. Tente novamente."); } finally { setBusy(null); } };

  if (q.isLoading) return <Shell><CentralEstudos /><LoadingState /></Shell>;
  if (q.error) return <Shell><CentralEstudos /><div role="alert" className="rounded-xl border border-destructive/40 p-6 text-center text-sm">Não conseguimos carregar seus estudos agora.<div className="mt-3"><Button onClick={() => q.refetch()}>Tentar novamente</Button></div></div></Shell>;
  const d = q.data;
  if (!d) return <Shell><LoadingState /></Shell>;
  if (d.empty) return <Shell><CentralEstudos /><EmptyPlan busy={busy === "plan"} onCreate={(msg) => run("plan", async () => { const r: any = await planFn({ data: { message: msg } }); await coverFn({ data: { journeyId: r.journeyId } }).catch(() => null); await navigate({ to: "/estudos/$id", params: { id: r.journeyId }, search: {} }); })} /></Shell>;

  return <Shell>
    <CentralEstudos />
    <header><h2 className="text-2xl font-semibold">Minhas trilhas de aulas</h2></header>
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{d.plans.map((course: any) => {
      // Entrar pelo cartão sempre abre a visão geral do curso. A última posição
      // continua preservada e pode ser retomada pelo botão interno "Continuar".
      const open = () => navigate({ to: "/estudos/$id", params: { id: course.id }, search: {} });
      return <article key={course.id} className="overflow-hidden rounded-lg border bg-card">
        <div className="relative"><CourseCover name={course.goal} coverUrl={course.cover_url ?? course.coverUrl} fallback={<div className="grid aspect-video place-items-center bg-muted"><GraduationCap className="h-14 w-14 text-primary/40" /></div>} /><Badge className="absolute left-3 top-3">{course.area}</Badge></div>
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
