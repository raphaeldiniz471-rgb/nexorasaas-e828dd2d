import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Award, Flame, ShieldCheck, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CourseCover } from "@/components/course-cover";
import { concursosCentral, concursosSelect } from "@/lib/education/concursos.functions";

const fmtTime = (m: number) => `${Math.floor(m / 60)}h ${m % 60}min`;

export function CentralEstudos() {
  const fn = useServerFn(concursosCentral), selFn = useServerFn(concursosSelect);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["concursos", "central"], queryFn: () => fn() });
  if (q.isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (q.error || !q.data) return null;
  const d: any = q.data;
  const open = async (slug: string) => { await selFn({ data: { slug } }).catch(() => null); qc.invalidateQueries({ queryKey: ["concursos"] }); navigate({ to: "/concursos/$slug", params: { slug } }); };
  const s = d.stats;

  return <div className="space-y-8">
    <header className="space-y-1"><p className="text-sm text-muted-foreground">{d.name ? `Olá, ${d.name}` : "Olá"}</p><h1 className="text-3xl font-semibold tracking-tight">Central de Estudos</h1><p className="text-muted-foreground">Prepare-se de forma inteligente para o seu próximo concurso.</p></header>

    <section className="grid gap-4 rounded-2xl border bg-card p-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Seu concurso</p>
        <p className="text-2xl font-semibold">{d.selected?.title ?? "Nenhum selecionado"}</p>
        {d.selected && <><div className="flex justify-between text-sm"><span>Progresso</span><strong>{d.progress}%</strong></div><Progress value={d.progress} /></>}
        <div className="rounded-xl bg-primary/10 p-4"><p className="text-xs font-medium uppercase text-primary">Recomendação da Nexora</p><p className="mt-1 text-sm">{d.recommendation.text}</p>
          {d.selected && <Button size="sm" className="mt-3" onClick={() => open(d.selected.slug)}>Continuar estudando<ArrowRight className="h-4 w-4" /></Button>}</div>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[["Questões", s.total.toLocaleString("pt-BR")], ["Acerto", s.accuracy != null ? `${s.accuracy}%` : "—"], ["Sequência", `${d.game.streak} dias`], ["Tempo em questões", fmtTime(s.studiedMinutes)], ["Nível", `${d.game.level}`], ["XP", d.game.xp.toLocaleString("pt-BR")]].map(([l, v]) => <div key={l} className="rounded-xl border p-3"><dt className="text-xs text-muted-foreground">{l}</dt><dd className="text-xl font-semibold">{v}</dd></div>)}
      </dl>
    </section>

    {(s.subjects.length > 0 || d.attention.length > 0) && <div className="grid gap-4 lg:grid-cols-2">
      {s.subjects.length > 0 && <section className="rounded-2xl border bg-card p-5"><h2 className="font-semibold">Seu desempenho</h2><ul className="mt-3 space-y-3">{s.subjects.map((x: any) => <li key={x.key}><div className="flex justify-between text-sm"><span>{x.name}</span><strong>{x.accuracy}%</strong></div><Progress value={x.accuracy} className="mt-1" /></li>)}</ul></section>}
      {d.attention.length > 0 && <section className="rounded-2xl border bg-card p-5"><h2 className="font-semibold">Pontos de atenção</h2><ul className="mt-3 divide-y text-sm">{d.attention.map((t: any) => <li key={t.key} className="flex justify-between py-2"><span>{t.topic} <span className="text-xs text-muted-foreground">· {t.subjectName}</span></span><strong>{t.accuracy}%</strong></li>)}</ul></section>}
    </div>}

    {d.game.achievements.length > 0 && <div className="flex flex-wrap items-center gap-2 text-sm"><Award className="h-4 w-4 text-primary" />{d.game.achievements.map((a: string) => <Badge key={a} variant="secondary">{a}</Badge>)}{d.game.best > 1 && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Flame className="h-3.5 w-3.5" />Melhor sequência: {d.game.best} dias</span>}</div>}

    {d.categories.map((c: any) => <section key={c.id} className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">{c.slug === "seguranca-publica" ? <ShieldCheck className="h-5 w-5 text-primary" /> : <Briefcase className="h-5 w-5 text-primary" />}{c.name}</h2>
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {d.courses.filter((x: any) => x.category_id === c.id).map((x: any) => <article key={x.slug} className="flex w-72 max-w-full shrink-0 snap-start flex-col overflow-hidden rounded-xl border bg-card p-4 sm:w-auto">
          <CourseCover name={x.title} coverUrl={x.cover_url} className="mb-3 rounded-lg" fallback={<div className="mb-3 grid aspect-video place-items-center rounded-lg bg-gradient-to-br from-primary/25 to-muted text-center"><span className="px-3 text-lg font-semibold">{x.title}</span></div>} />
          <p className="text-xs text-muted-foreground">{x.cargo}</p>
          <p className="mt-1 line-clamp-2 text-sm">{x.description}</p>
          <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{x.subjectNames.join(" · ")}</p>
          <p className="mt-2 text-xs text-muted-foreground">{x.lessons} aulas · {x.questions} questões</p>
          <Button size="sm" className="mt-auto w-full pt-0" style={{ marginTop: 12 }} variant={d.selected?.slug === x.slug ? "default" : "outline"} onClick={() => open(x.slug)}>Continuar estudando</Button>
        </article>)}
      </div>
    </section>)}
  </div>;
}
