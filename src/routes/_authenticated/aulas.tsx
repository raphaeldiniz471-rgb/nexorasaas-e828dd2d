import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { BookOpen, CalendarDays, CheckCircle2, Flame, GraduationCap, Loader2, PlayCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { aulasActivity, aulasCompleteReview, aulasCreatePlan, aulasOpenLesson, aulasOverview, aulasPlanStatus, aulasToday } from "@/lib/education/education.functions";

export const Route = createFileRoute("/_authenticated/aulas")({
  head: () => ({
    meta: [
      { title: "Aulas — Nexora" },
      { name: "description", content: "Seus planos de estudo, aulas de hoje, revisões, exercícios e evolução em um só lugar." },
      { property: "og:title", content: "Aulas — Nexora" },
      { property: "og:description", content: "Ambiente de aulas conectado ao Assistente da Nexora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AulasPage,
});

type Tab = "hoje" | "planos" | "aulas" | "atividades" | "revisoes" | "evolucao" | "historico";
const TABS: [Tab, string][] = [["hoje", "Hoje"], ["planos", "Planos"], ["aulas", "Aulas"], ["atividades", "Exercícios e simulados"], ["revisoes", "Revisões"], ["evolucao", "Evolução"], ["historico", "Histórico"]];
const EV: Record<string, string> = { study_plan_created: "Plano criado", lesson_started: "Aula iniciada", lesson_resumed: "Aula retomada", lesson_paused: "Aula pausada", lesson_restarted: "Aula reiniciada", answers_graded: "Respostas corrigidas", review_created: "Revisão criada", learning_difficulty_detected: "Dificuldade detectada", performance_updated: "Desempenho atualizado", video_started: "Vídeo iniciado", video_completed: "Vídeo assistido", lesson_converted: "Aula convertida" };

function AulasPage() {
  const [tab, setTab] = useState<Tab>("hoje");
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const todayFn = useServerFn(aulasToday), ovFn = useServerFn(aulasOverview), planFn = useServerFn(aulasCreatePlan);
  const openFn = useServerFn(aulasOpenLesson), actFn = useServerFn(aulasActivity), statusFn = useServerFn(aulasPlanStatus), revFn = useServerFn(aulasCompleteReview);
  const today = useQuery({ queryKey: ["aulas", "today"], queryFn: () => todayFn() });
  const ov = useQuery({ queryKey: ["aulas", "overview"], queryFn: () => ovFn() });

  // Tempo real: qualquer mudança nas tabelas educacionais do usuário atualiza a tela.
  useEffect(() => {
    let ch: ReturnType<typeof supabase.channel> | null = null;
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id; if (!uid) return;
      ch = supabase.channel(`aulas-${uid}`);
      for (const t of ["edu_lessons", "edu_journeys", "edu_plan_items", "edu_reviews", "edu_attempts"]) ch.on("postgres_changes" as never, { event: "*", schema: "public", table: t, filter: `user_id=eq.${uid}` } as never, () => qc.invalidateQueries({ queryKey: ["aulas"] }));
      ch.subscribe();
    });
    return () => { if (ch) supabase.removeChannel(ch); };
  }, [qc]);

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  const openLesson = (journeyId: string, nodeId?: string) => run(async () => { const r: any = await openFn({ data: { journeyId, nodeId } }); navigate({ to: "/estudos/$id", params: { id: journeyId }, search: { lesson: r.lessonId } }); });
  const activity = (journeyId: string, kind: "exercise" | "simulation" | "review", nodeId?: string) => run(async () => { const r: any = await actFn({ data: { journeyId, kind, nodeId } }); navigate({ to: "/estudos/$id", params: { id: journeyId }, search: { attempt: r.attemptId } }); });

  const t = today.data, o = ov.data;
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 pb-24">
      <div className="flex items-center gap-2"><GraduationCap className="h-6 w-6 text-primary" /><h1 className="text-2xl font-semibold">Aulas</h1></div>
      <p className="text-sm text-muted-foreground">Peça ao <Link to="/assistente" className="text-primary underline">Assistente</Link> ou crie um plano aqui. Tudo fica salvo e sincronizado.</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (goal.trim().length < 3) return; run(async () => { const r: any = await planFn({ data: { message: goal } }); setGoal(""); toast.success("Plano criado."); navigate({ to: "/estudos/$id", params: { id: r.journeyId } }); }); }}>
        <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ex.: Quero estudar matemática em 30 dias, 1 hora por dia" />
        <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Criar plano"}</Button>
      </form>
      <div className="flex gap-1 overflow-x-auto pb-1">{TABS.map(([k, l]) => <Button key={k} size="sm" variant={tab === k ? "default" : "outline"} onClick={() => setTab(k)} className="shrink-0">{l}</Button>)}</div>

      {(today.isLoading || ov.isLoading) && <Loader2 className="h-5 w-5 animate-spin" />}
      {(today.error || ov.error) && <div className="text-sm">Não foi possível carregar. <Button variant="link" onClick={() => { today.refetch(); ov.refetch(); }}>Tentar de novo</Button></div>}

      {tab === "hoje" && t && (
        <div className="space-y-3">
          {!t.journeys.length && <Empty text="Você ainda não tem planos. Diga ao Assistente, por exemplo, “quero estudar para o ENEM”." />}
          {t.lessons.map((l: any) => <Card key={l.id}><Row icon={<PlayCircle className="h-4 w-4" />} title="Continuar aula" sub={`${Math.round(Number(l.progress_pct))}% concluída`}><Button size="sm" onClick={() => navigate({ to: "/estudos/$id", params: { id: l.journey_id }, search: { lesson: l.id } })}>Continuar</Button></Row><Progress value={Number(l.progress_pct)} /></Card>)}
          {t.tasks.map((i: any) => <Card key={i.id}><Row icon={<CalendarDays className="h-4 w-4" />} title={i.title} sub={`${i.minutes} min${i.overdue ? " · atrasada" : ""}`}>
            {i.kind === "review" ? <Button size="sm" variant="outline" disabled={busy} onClick={() => activity(i.journey_id, "review", i.node_id)}>Revisar</Button> : <Button size="sm" disabled={busy} onClick={() => openLesson(i.journey_id, i.node_id ?? undefined)}>Estudar</Button>}
          </Row></Card>)}
          {t.reviews.map((r: any) => <Card key={r.id}><Row icon={<RotateCcw className="h-4 w-4" />} title={r.title} sub={r.reason}><Button size="sm" variant="outline" disabled={busy} onClick={() => run(async () => { await revFn({ data: { reviewId: r.id } }); qc.invalidateQueries({ queryKey: ["aulas"] }); })}>Feito</Button></Row></Card>)}
          {!!t.journeys.length && !t.tasks.length && !t.lessons.length && !t.reviews.length && <Empty text="Nada pendente para hoje. Abra um plano para avançar." />}
        </div>
      )}

      {tab === "planos" && o && (
        <div className="space-y-2">{o.journeys.length ? o.journeys.map((j: any) => (
          <Card key={j.id}>
            <Row icon={<BookOpen className="h-4 w-4" />} title={j.goal} sub={`${j.plan_status}${j.end_date ? ` · até ${j.end_date.split("-").reverse().join("/")}` : ""}${j.minutes_per_day ? ` · ${j.minutes_per_day} min/dia` : ""}`}>
              <Link to="/estudos/$id" params={{ id: j.id }} className="text-sm text-primary">Abrir</Link>
            </Row>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => openLesson(j.id)}>Próxima aula</Button>
              {j.plan_status === "ativo" ? <Button size="sm" variant="ghost" onClick={() => run(async () => { await statusFn({ data: { journeyId: j.id, status: "pausado" } }); ov.refetch(); today.refetch(); })}>Pausar</Button>
                : <Button size="sm" variant="ghost" onClick={() => run(async () => { await statusFn({ data: { journeyId: j.id, status: "ativo" } }); ov.refetch(); today.refetch(); })}>Retomar</Button>}
              <Button size="sm" variant="ghost" onClick={() => run(async () => { await statusFn({ data: { journeyId: j.id, status: "arquivado" } }); ov.refetch(); })}>Arquivar</Button>
            </div>
          </Card>)) : <Empty text="Nenhum plano ainda." />}</div>
      )}

      {tab === "aulas" && o && <div className="space-y-2">{o.lessons.length ? o.lessons.map((l: any) => (
        <Card key={l.id}><Row icon={l.status === "COMPLETED" ? <CheckCircle2 className="h-4 w-4 text-primary" /> : <PlayCircle className="h-4 w-4" />} title={l.title} sub={l.status === "COMPLETED" ? "Concluída" : `${Math.round(Number(l.progress_pct))}% · ${Math.round(Number(l.active_seconds) / 60)} min estudados`}>
          <Button size="sm" variant="outline" onClick={() => navigate({ to: "/estudos/$id", params: { id: l.journey_id }, search: { lesson: l.id } })}>{l.status === "COMPLETED" ? "Rever" : "Continuar"}</Button>
        </Row></Card>)) : <Empty text="Nenhuma aula ainda." />}</div>}

      {tab === "atividades" && o && <div className="space-y-2">
        {o.journeys.filter((j: any) => j.plan_status === "ativo").slice(0, 1).map((j: any) => <div key={j.id} className="grid grid-cols-2 gap-2"><Button disabled={busy} onClick={() => activity(j.id, "exercise")}>Novos exercícios</Button><Button variant="outline" disabled={busy} onClick={() => activity(j.id, "simulation")}>Novo simulado</Button></div>)}
        {o.attempts.length ? o.attempts.map((a: any) => <Card key={a.id}><Row icon={<CheckCircle2 className="h-4 w-4" />} title={a.title ?? "Atividade"} sub={a.status === "EVALUATED" ? `Nota ${Math.round(Number(a.percent ?? 0))}%` : "Em andamento"}><span /></Row></Card>) : <Empty text="Nenhuma atividade ainda." />}
      </div>}

      {tab === "revisoes" && o && <div className="space-y-2">
        {o.difficulties.map((d: any) => <Card key={d.id}><Row icon={<Flame className="h-4 w-4 text-destructive" />} title={`Dificuldade: ${d.topic}`} sub={`Aproveitamento ${Math.round((1 - Number(d.severity)) * 100)}%`}><Button size="sm" variant="outline" disabled={busy} onClick={() => activity(d.journey_id, "review", d.node_id)}>Reforçar</Button></Row></Card>)}
        {o.reviews.length ? o.reviews.map((r: any) => <Card key={r.id}><Row icon={<RotateCcw className="h-4 w-4" />} title={r.title} sub={`${r.status === "done" ? "Concluída" : `Para ${String(r.due_date).split("-").reverse().join("/")}`} · ${r.reason ?? ""}`}><span /></Row>{r.summary && <p className="text-xs text-muted-foreground">{r.summary}</p>}</Card>) : <Empty text="Sem revisões. Elas aparecem quando algum assunto precisa de reforço." />}
      </div>}

      {tab === "evolucao" && o && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Minutos estudados" v={o.stats.minutes} /><Stat label="Aulas concluídas" v={o.stats.lessonsDone} />
        <Stat label="Questões respondidas" v={o.stats.answered} /><Stat label="Acertos" v={`${o.stats.answered ? Math.round((o.stats.correct / o.stats.answered) * 100) : 0}%`} />
        <Stat label="Parcialmente corretas" v={o.stats.partial} /><Stat label="Vídeos assistidos" v={o.stats.videosDone} />
        <Stat label="Dias seguidos" v={o.stats.streak} /><Stat label="Dificuldades abertas" v={o.difficulties.length} />
      </div>}

      {tab === "historico" && o && <div className="space-y-1">{o.history.length ? o.history.map((e: any, i: number) => <div key={i} className="flex justify-between border-b py-2 text-sm"><span>{EV[e.type] ?? e.type.replace(/[._]/g, " ")}</span><span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("pt-BR")}</span></div>) : <Empty text="Sem histórico ainda." />}</div>}
    </div>
  );
}

const Card = ({ children }: { children: React.ReactNode }) => <div className="space-y-2 rounded-xl border bg-card p-4">{children}</div>;
const Row = ({ icon, title, sub, children }: { icon: React.ReactNode; title: string; sub?: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2">{icon}<div className="min-w-0"><div className="truncate text-sm font-medium">{title}</div>{sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}</div></div>{children}</div>
);
const Stat = ({ label, v }: { label: string; v: string | number }) => <div className="rounded-xl border bg-card p-3"><div className="text-xl font-semibold">{v}</div><div className="text-xs text-muted-foreground">{label}</div></div>;
const Empty = ({ text }: { text: string }) => <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{text}</div>;
